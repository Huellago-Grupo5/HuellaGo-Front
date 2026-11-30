import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { TranslocoService } from '@jsverse/transloco';
import { of, throwError } from 'rxjs';
import { PuntosSostenibles } from '../../models/ambiente.model';
import { AmbienteService } from '../../services/ambiente.service';
import { SustainablePoints } from './sustainable-points';

describe('SustainablePoints', () => {
  let component: SustainablePoints;
  const api = { puntosSostenibles: vi.fn() };
  let activeLang = 'es';
  const translations: Record<string, string> = {
    'ambient.points.generatedTitle.RECICLAJE': 'Punto de reciclaje',
    'ambient.points.generatedTitle.ESTACIONAMIENTO_BICICLETA': 'Estacionamiento de bicicletas',
    'ambient.points.generatedTitle.ALQUILER_BICICLETA': 'Alquiler de bicicletas',
    'ambient.points.countOne': '1 resultado en un radio de {{radius}}.',
    'ambient.points.countMany': '{{count}} resultados en un radio de {{radius}}.',
    'ambient.points.accessValues.customers': 'Solo clientes',
    'ambient.points.accessValues.public': 'Acceso público',
    'ambient.points.accessValues.private': 'Acceso privado',
    'ambient.points.hoursAllDay': '24 horas, todos los días',
    'ambient.points.weekday.Mo': 'Lun',
    'ambient.points.weekday.Fr': 'Vie',
    'ambient.points.materialNames.plastic_bottles': 'Botellas de plástico',
    'ambient.points.materialNames.green_waste': 'Residuos vegetales',
    'ambient.points.materialNames.scrap_metal': 'Chatarra metálica',
    'ambient.points.otherMaterial': 'Otro material informado: {{value}}',
  };
  const i18n = { getActiveLang: () => activeLang, translate: vi.fn((key: string, params?: Record<string, string>) =>
    (translations[key] ?? key).replace(/{{(\w+)}}/g, (_, name: string) => params?.[name] ?? '')) };
  const response: PuntosSostenibles = { latitud: -12, longitud: -77, radioMetros: 500,
    tipo: 'ESTACIONAMIENTO_BICICLETA', fuente: 'Geoapify', atribucion: 'OSM', advertencia: 'Community data',
    puntos: [{ osmId: null, nombre: null, tipo: 'ESTACIONAMIENTO_BICICLETA', latitud: -12.1,
      longitud: -77.1, distanciaMetros: 20, placeId: null, direccion: null, operador: null,
      horario: null, materialesAceptados: null, capacidad: null, techado: null, gratuito: null, acceso: null }] };

  beforeEach(async () => {
    api.puntosSostenibles.mockReset();
    activeLang = 'es';
    await TestBed.configureTestingModule({ imports: [SustainablePoints], providers: [
      { provide: AmbienteService, useValue: api }, { provide: TranslocoService, useValue: i18n },
    ] })
      .overrideComponent(SustainablePoints, { set: { template: '' } }).compileComponents();
    component = TestBed.createComponent(SustainablePoints).componentInstance;
  });

  it('waits for user action and passes category and radius to the backend', () => {
    expect(api.puntosSostenibles).not.toHaveBeenCalled();
    component.tipo = 'ESTACIONAMIENTO_BICICLETA'; component.radioMetros = 500;
    component.latitud = -12; component.longitud = -77;
    api.puntosSostenibles.mockReturnValue(of(response));
    component.searchManual();
    expect(api.puntosSostenibles).toHaveBeenCalledWith(-12, -77, 500, 'ESTACIONAMIENTO_BICICLETA');
    expect(component.data?.puntos[0].nombre).toBeNull();
    expect(component.mapUrl(response.puntos[0])).toContain('openstreetmap.org/?mlat=-12.1&mlon=-77.1');
  });

  it('shows empty results and resets them on filter change', () => {
    api.puntosSostenibles.mockReturnValue(of({ ...response, puntos: [] }));
    component.latitud = -12; component.longitud = -77; component.searchManual();
    expect(component.data?.puntos).toEqual([]);
    component.changeFilters();
    expect(component.data).toBeNull();
    expect(component.state).toBe('initial');
  });

  it('reports a request limit without changing challenge data', () => {
    api.puntosSostenibles.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 429 })));
    component.latitud = -12; component.longitud = -77; component.searchManual();
    expect(component.errorKey).toBe('limitReached');
  });

  it('uses the real name or a descriptive category title with a separate location subtitle', () => {
    const point = { ...response.puntos[0], tipo: 'RECICLAJE' as const };
    expect(component.pointTitle({ ...point, nombre: '  Centro Verde  ', direccion: 'Av. Primavera, Lima, Perú' })).toBe('Centro Verde');
    expect(component.pointTitle(point)).toBe('Punto de reciclaje');
    expect(component.pointSubtitle({ ...point, direccion: 'Av. Primavera 123, Surco, Lima, Perú' })).toBe('Av. Primavera 123');
    expect(component.pointSubtitle({ ...point, direccion: 'San Miguel, Lima, Perú' })).toBe('San Miguel');
    expect(component.pointSubtitle({ ...point, direccion: 'Unnamed Road, Lima, Perú' })).toBe('Lima');
    expect(component.pointSubtitle(point)).toBeNull();
    expect(component.showFullAddress({ ...point, direccion: 'Av. Primavera 123, Surco, Lima, Perú' })).toBe(true);
  });

  it('translates known OSM material keys and keeps unknown values identifiable', () => {
    expect(['plastic_bottles', 'green_waste', 'scrap_metal'].map((value) => component.materialLabel(value)))
      .toEqual(['Botellas de plástico', 'Residuos vegetales', 'Chatarra metálica']);
    expect(component.materialLabel('unmapped_material')).toBe('Otro material informado: unmapped material');
  });

  it('localizes counts and distances without requesting new results on language change', () => {
    expect(component.resultCount(1, 500)).toBe('1 resultado en un radio de 500 m.');
    expect(component.resultCount(18, 5000)).toBe('18 resultados en un radio de 5 km.');
    expect(component.displayDistance(339)).toBe('339 m');
    expect(component.displayDistance(1270)).toBe('1,27 km');
    expect(component.displayInteger(12345)).toBe('12.345');
    activeLang = 'en';
    expect(component.displayDistance(1270)).toBe('1.27 km');
    expect(component.displayInteger(12345)).toBe('12,345');
    expect(api.puntosSostenibles).not.toHaveBeenCalled();
  });

  it('translates known access and simple hours, preserving complex hours', () => {
    expect(['customers', 'public', 'private'].map((value) => component.accessLabel(value)))
      .toEqual(['Solo clientes', 'Acceso público', 'Acceso privado']);
    expect(component.accessLabel('permit')).toBe('permit');
    expect(component.hoursLabel('24/7')).toBe('24 horas, todos los días');
    expect(component.hoursLabel('Mo-Fr 09:00-18:00')).toBe('Lun–Vie · 09:00–18:00');
    expect(component.hoursLabel('Mo-Fr 09:00-18:00; Sa 09:00-13:00'))
      .toBe('Mo-Fr 09:00-18:00; Sa 09:00-13:00');
  });

  it('preserves required attribution and only suppresses a duplicated known warning', () => {
    expect(component.knownAttribution('Powered by Geoapify (https://www.geoapify.com/); © OpenStreetMap contributors, ODbL (https://www.openstreetmap.org/copyright)')).toBe(true);
    expect(component.knownAttribution('Other attribution')).toBe(false);
    expect(component.additionalWarning('Datos comunitarios potencialmente incompletos; capacidad instalada no equivale a disponibilidad en tiempo real.')).toBeNull();
    expect(component.additionalWarning('Another provider notice')).toBe('Another provider notice');
  });
});
