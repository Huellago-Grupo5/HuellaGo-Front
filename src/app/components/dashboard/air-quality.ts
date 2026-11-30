import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnDestroy, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { Subscription, finalize, timeout } from 'rxjs';
import { CalidadAire } from '../../models/ambiente.model';
import { AmbienteService } from '../../services/ambiente.service';
import { Coordinates, locationError, requestError, validCoordinates } from '../../services/ambiente-ui';
import { ambientNumber, ambientUtcDate } from '../../services/ambient-display';

const AIR_ATTRIBUTION = 'Open-Meteo (https://open-meteo.com/); CAMS ENSEMBLE, Copernicus Atmosphere Monitoring Service (https://atmosphere.copernicus.eu/)';
const AIR_WARNING = 'Estimación de un modelo atmosférico, no medición directa de una estación local; no representa emisiones de CO2.';

@Component({
  selector: 'app-air-quality',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslocoModule],
  templateUrl: './air-quality.html',
  styleUrl: './air-quality.css',
})
export class AirQuality implements OnDestroy {
  private readonly api = inject(AmbienteService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly i18n = inject(TranslocoService);
  private request?: Subscription;
  private alive = true;
  private coordinates?: Coordinates;
  latitud: number | null = null;
  longitud: number | null = null;
  state: 'initial' | 'locating' | 'loading' | 'ready' | 'error' = 'initial';
  errorKey = '';
  data: CalidadAire | null = null;

  get busy(): boolean { return this.state === 'locating' || this.state === 'loading'; }

  consultLocation(): void {
    if (this.busy) return;
    if (!navigator.geolocation) { this.fail('unsupported'); return; }
    this.state = 'locating';
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { if (this.alive) this.load({ latitud: coords.latitude, longitud: coords.longitude }); },
      (error) => { if (this.alive) this.fail(locationError(error)); },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    );
  }

  consultManual(): void {
    if (this.busy) return;
    if (this.latitud === null || this.longitud === null || !validCoordinates(this.latitud, this.longitud)) {
      this.fail('invalidCoordinates'); return;
    }
    this.load({ latitud: this.latitud, longitud: this.longitud });
  }

  refresh(): void { if (this.coordinates && !this.busy) this.load(this.coordinates); }

  category(aqi: number | null): string {
    if (aqi === null || !Number.isFinite(aqi) || aqi < 0) return 'unknown';
    if (aqi <= 50) return 'good';
    if (aqi <= 100) return 'moderate';
    if (aqi <= 150) return 'sensitive';
    if (aqi <= 200) return 'unhealthy';
    if (aqi <= 300) return 'veryUnhealthy';
    return 'hazardous';
  }

  displayNumber(value: number): string { return ambientNumber(value, this.i18n.getActiveLang()); }

  displayDate(value: string): string { return ambientUtcDate(value, this.i18n.getActiveLang()); }

  knownAttribution(value: string | null): boolean { return value?.trim() === AIR_ATTRIBUTION; }

  displayWarning(value: string | null): string {
    if (!value) return this.i18n.translate('ambient.air.modelNote');
    return value.trim() === AIR_WARNING ? this.i18n.translate('ambient.air.knownWarning') : value;
  }

  private load(coordinates: Coordinates): void {
    this.coordinates = coordinates;
    this.state = 'loading';
    this.errorKey = '';
    this.request?.unsubscribe();
    this.request = this.api.calidadAire(coordinates.latitud, coordinates.longitud).pipe(
      timeout({ first: 20000 }), finalize(() => this.cdr.markForCheck()),
    ).subscribe({
      next: (data) => { this.data = data; this.state = 'ready'; this.cdr.markForCheck(); },
      error: (error: unknown) => { this.fail(requestError(error)); },
    });
    this.cdr.markForCheck();
  }

  private fail(key: string): void {
    this.state = 'error'; this.errorKey = key; this.cdr.markForCheck();
  }

  ngOnDestroy(): void { this.alive = false; this.request?.unsubscribe(); }
}
