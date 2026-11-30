import { TestBed } from '@angular/core/testing';
import { TranslocoService } from '@jsverse/transloco';
import { of, throwError } from 'rxjs';
import { CalidadAire } from '../../models/ambiente.model';
import { AmbienteService } from '../../services/ambiente.service';
import { AirQuality } from './air-quality';

describe('AirQuality', () => {
  const data: CalidadAire = { latitud: -12, longitud: -77, fechaHora: '2026-11-29T12:00Z',
    indiceCalidadAireUs: 42, pm25: null, pm10: 12, dioxidoNitrogeno: 4,
    unidadConcentraciones: 'µg/m³', fuente: 'Open-Meteo', atribucion: 'CAMS', advertencia: 'Model' };
  let component: AirQuality;
  const api = { calidadAire: vi.fn() };
  let activeLang = 'es';
  const i18n = { getActiveLang: () => activeLang, translate: (key: string) => key };

  beforeEach(async () => {
    api.calidadAire.mockReset();
    activeLang = 'es';
    await TestBed.configureTestingModule({ imports: [AirQuality], providers: [
      { provide: AmbienteService, useValue: api }, { provide: TranslocoService, useValue: i18n },
    ] })
      .overrideComponent(AirQuality, { set: { template: '' } }).compileComponents();
    component = TestBed.createComponent(AirQuality).componentInstance;
  });

  it('does not request location or air quality on initialization', () => {
    expect(component.state).toBe('initial');
    expect(api.calidadAire).not.toHaveBeenCalled();
  });

  it('queries only after manual action and retains nullable values', () => {
    api.calidadAire.mockReturnValue(of(data));
    component.latitud = -12; component.longitud = -77;
    component.consultManual();
    expect(api.calidadAire).toHaveBeenCalledWith(-12, -77);
    expect(component.data?.pm25).toBeNull();
    expect(component.category(component.data!.indiceCalidadAireUs)).toBe('good');
    expect(component.state).toBe('ready');
  });

  it('uses the US AQI category boundaries', () => {
    expect([50, 51, 100, 101, 150, 151, 200, 201, 300, 301].map((value) => component.category(value)))
      .toEqual(['good', 'moderate', 'moderate', 'sensitive', 'sensitive', 'unhealthy',
        'unhealthy', 'veryUnhealthy', 'veryUnhealthy', 'hazardous']);
    expect(component.category(null)).toBe('unknown');
  });

  it('handles denied location and provider failure within the card', () => {
    const original = navigator.geolocation;
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: {
      getCurrentPosition: (_success: unknown, error: (value: GeolocationPositionError) => void) => error({ code: 1 } as GeolocationPositionError),
    } });
    try { component.consultLocation(); expect(component.errorKey).toBe('locationDenied'); }
    finally { Object.defineProperty(navigator, 'geolocation', { configurable: true, value: original }); }
    api.calidadAire.mockReturnValue(throwError(() => new Error('provider')));
    component.latitud = -12; component.longitud = -77; component.consultManual();
    expect(component.errorKey).toBe('incompleteResponse');
  });

  it('formats measurements and UTC timestamps for the active language without changing data', () => {
    expect(component.displayNumber(14.1)).toBe('14,1');
    expect(component.displayDate('2026-11-29T20:00:00Z')).toContain('20:00');
    activeLang = 'en';
    expect(component.displayNumber(1234.1)).toBe('1,234.1');
    expect(component.displayDate('2026-11-29T20:00:00Z')).toContain('20:00');
    expect(api.calidadAire).not.toHaveBeenCalled();
  });

  it('recognizes only the known attribution and warning, leaving unknown provider text intact', () => {
    expect(component.knownAttribution('Open-Meteo (https://open-meteo.com/); CAMS ENSEMBLE, Copernicus Atmosphere Monitoring Service (https://atmosphere.copernicus.eu/)')).toBe(true);
    expect(component.knownAttribution('Other attribution')).toBe(false);
    expect(component.displayWarning('Estimación de un modelo atmosférico, no medición directa de una estación local; no representa emisiones de CO2.')).toBe('ambient.air.knownWarning');
    expect(component.displayWarning('Un aviso diferente')).toBe('Un aviso diferente');
  });
});
