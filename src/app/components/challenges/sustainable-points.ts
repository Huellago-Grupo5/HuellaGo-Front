import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnDestroy, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { Subscription, finalize, timeout } from 'rxjs';
import { PuntoSostenible, PuntosSostenibles, TipoPunto } from '../../models/ambiente.model';
import { AmbienteService } from '../../services/ambiente.service';
import { Coordinates, locationError, requestError, validCoordinates } from '../../services/ambiente-ui';
import { ambientDistance, ambientNumber } from '../../services/ambient-display';

const MATERIAL_KEYS = new Set([
  'aluminium', 'batteries', 'beverage_cartons', 'books', 'cans', 'cardboard',
  'clothes', 'cooking_oil', 'electronics', 'engine_oil', 'furniture', 'garden_waste',
  'glass', 'glass_bottles', 'green_waste', 'light_bulbs', 'metal', 'mobile_phones',
  'organic', 'paper', 'plastic', 'plastic_bags', 'plastic_bottles', 'plastic_packaging',
  'scrap_metal', 'shoes', 'textiles', 'tyres', 'waste', 'wood',
]);

const STREET_PATTERN = /\b(?:calle|avenida|av\.?|jir[oó]n|jr\.?|pasaje|psje\.?|alameda|bulevar|boulevard|carretera|camino|v[ií]a|street|road|rua|rue|travessa)\b/i;
const AREA_PATTERN = /\b(?:distrito|zona|barrio|urbanizaci[oó]n|sector|district|neighbou?rhood|bairro)\b/i;
const COUNTRY_PATTERN = /^(?:per[uú]|peru|brasil|brazil|portugal|chile|colombia|ecuador|bolivia|argentina)$/i;
const UNNAMED_PATTERN = /^(?:unnamed road|calle sin nombre)$/i;
const GEO_ATTRIBUTION = 'Powered by Geoapify (https://www.geoapify.com/); © OpenStreetMap contributors, ODbL (https://www.openstreetmap.org/copyright)';
const GEO_WARNING = 'Datos comunitarios potencialmente incompletos; capacidad instalada no equivale a disponibilidad en tiempo real.';
const ACCESS_KEYS = new Set(['customers', 'public', 'private']);
const WEEKDAYS = new Set(['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']);

@Component({
  selector: 'app-sustainable-points',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslocoModule],
  templateUrl: './sustainable-points.html',
  styleUrl: './sustainable-points.css',
})
export class SustainablePoints implements OnDestroy {
  private readonly api = inject(AmbienteService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly i18n = inject(TranslocoService);
  private request?: Subscription;
  private alive = true;
  private coordinates?: Coordinates;
  readonly types: TipoPunto[] = ['RECICLAJE', 'ESTACIONAMIENTO_BICICLETA', 'ALQUILER_BICICLETA'];
  readonly radii = [500, 1000, 2000, 3000, 5000];
  tipo: TipoPunto = 'RECICLAJE';
  radioMetros = 3000;
  latitud: number | null = null;
  longitud: number | null = null;
  state: 'initial' | 'locating' | 'loading' | 'ready' | 'error' = 'initial';
  errorKey = '';
  data: PuntosSostenibles | null = null;

  get busy(): boolean { return this.state === 'locating' || this.state === 'loading'; }

  changeFilters(): void {
    this.request?.unsubscribe();
    this.data = null;
    this.state = 'initial';
    this.errorKey = '';
  }

  searchNearby(): void {
    if (this.busy) return;
    if (this.coordinates) { this.load(this.coordinates); return; }
    if (!navigator.geolocation) { this.fail('unsupported'); return; }
    this.state = 'locating';
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { if (this.alive) this.load({ latitud: coords.latitude, longitud: coords.longitude }); },
      (error) => { if (this.alive) this.fail(locationError(error)); },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    );
  }

  searchManual(): void {
    if (this.busy) return;
    if (this.latitud === null || this.longitud === null || !validCoordinates(this.latitud, this.longitud)) {
      this.fail('invalidCoordinates'); return;
    }
    this.load({ latitud: this.latitud, longitud: this.longitud });
  }

  mapUrl(point: PuntoSostenible): string {
    return `https://www.openstreetmap.org/?mlat=${encodeURIComponent(point.latitud)}&mlon=${encodeURIComponent(point.longitud)}#map=17/${encodeURIComponent(point.latitud)}/${encodeURIComponent(point.longitud)}`;
  }

  displayDistance(metres: number): string { return ambientDistance(metres, this.i18n.getActiveLang()); }

  displayInteger(value: number): string { return ambientNumber(value, this.i18n.getActiveLang(), 0); }

  resultCount(count: number, radius: number): string {
    return this.i18n.translate(count === 1 ? 'ambient.points.countOne' : 'ambient.points.countMany', {
      count: ambientNumber(count, this.i18n.getActiveLang(), 0), radius: this.displayDistance(radius),
    });
  }

  categoryIcon(type: TipoPunto): string {
    if (type === 'RECICLAJE') return '♻';
    return type === 'ESTACIONAMIENTO_BICICLETA' ? 'Ⓟ' : '🚲';
  }

  pointTitle(point: PuntoSostenible): string {
    const officialName = point.nombre?.trim();
    if (officialName) return officialName;
    return this.i18n.translate(`ambient.points.generatedTitle.${point.tipo}`);
  }

  pointSubtitle(point: PuntoSostenible): string | null {
    const parts = point.direccion?.split(',').map((part) => part.trim()).filter(Boolean) ?? [];
    const street = parts.find((part) => STREET_PATTERN.test(part) && !UNNAMED_PATTERN.test(part));
    if (street) return street;
    const area = parts.find((part, index) => !COUNTRY_PATTERN.test(part) && !UNNAMED_PATTERN.test(part)
      && (AREA_PATTERN.test(part) || (parts.length > 1 && index < parts.length - 1)));
    return area ?? point.direccion?.trim() ?? null;
  }

  showFullAddress(point: PuntoSostenible): boolean {
    return !!point.direccion?.trim() && point.direccion.trim() !== this.pointSubtitle(point);
  }

  accessLabel(value: string): string {
    const key = value.trim().toLowerCase();
    return ACCESS_KEYS.has(key) ? this.i18n.translate(`ambient.points.accessValues.${key}`) : value;
  }

  hoursLabel(value: string): string {
    const hours = value.trim();
    if (hours === '24/7') return this.i18n.translate('ambient.points.hoursAllDay');
    const match = /^(Mo|Tu|We|Th|Fr|Sa|Su)(?:-(Mo|Tu|We|Th|Fr|Sa|Su))?\s+(\d{2}:\d{2})-(\d{2}:\d{2})$/.exec(hours);
    if (!match || !WEEKDAYS.has(match[1]) || (match[2] && !WEEKDAYS.has(match[2]))) return value;
    const validTime = (time: string): boolean => Number(time.slice(0, 2)) < 24 && Number(time.slice(3)) < 60;
    if (!validTime(match[3]) || !validTime(match[4])) return value;
    const days = this.i18n.translate(`ambient.points.weekday.${match[1]}`)
      + (match[2] ? `–${this.i18n.translate(`ambient.points.weekday.${match[2]}`)}` : '');
    return `${days} · ${match[3]}–${match[4]}`;
  }

  knownAttribution(value: string | null): boolean { return value?.trim() === GEO_ATTRIBUTION; }

  additionalWarning(value: string | null): string | null {
    return value?.trim() && value.trim() !== GEO_WARNING ? value : null;
  }

  materialLabel(value: string): string {
    const key = value.trim().toLowerCase();
    if (MATERIAL_KEYS.has(key)) return this.i18n.translate(`ambient.points.materialNames.${key}`);
    return this.i18n.translate('ambient.points.otherMaterial', { value: value.trim().replace(/[_:-]+/g, ' ') });
  }

  private load(coordinates: Coordinates): void {
    this.coordinates = coordinates;
    this.state = 'loading'; this.errorKey = ''; this.data = null;
    this.request?.unsubscribe();
    this.request = this.api.puntosSostenibles(coordinates.latitud, coordinates.longitud, this.radioMetros, this.tipo).pipe(
      timeout({ first: 20000 }), finalize(() => this.cdr.markForCheck()),
    ).subscribe({
      next: (data) => { this.data = data; this.state = 'ready'; this.cdr.markForCheck(); },
      error: (error: unknown) => this.fail(requestError(error)),
    });
    this.cdr.markForCheck();
  }

  private fail(key: string): void { this.state = 'error'; this.errorKey = key; this.cdr.markForCheck(); }

  ngOnDestroy(): void { this.alive = false; this.request?.unsubscribe(); }
}
