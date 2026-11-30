import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { AmbienteService } from './ambiente.service';

describe('AmbienteService', () => {
  let service: AmbienteService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(AmbienteService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('requests air quality from HuellaGo with coordinates and preserves nullable measurements', async () => {
    const response = { latitud: -12.04, longitud: -77.04, fechaHora: null, indiceCalidadAireUs: null,
      pm25: null, pm10: 12, dioxidoNitrogeno: null, unidadConcentraciones: 'µg/m³',
      fuente: 'Open-Meteo', atribucion: 'Open-Meteo', advertencia: 'Model estimate' };
    const result = firstValueFrom(service.calidadAire(-12.04, -77.04));
    const request = http.expectOne((item) => item.url === `${environment.apiUrl}/ambiente/calidad-aire`);
    expect(request.request.params.get('latitud')).toBe('-12.04');
    expect(request.request.params.get('longitud')).toBe('-77.04');
    request.flush(response);
    expect((await result).pm25).toBeNull();
  });

  it('requests points with the selected type and radius and sorts by distance', async () => {
    const result = firstValueFrom(service.puntosSostenibles(-12, -77, 3000, 'RECICLAJE'));
    const request = http.expectOne((item) => item.url === `${environment.apiUrl}/ambiente/puntos-sostenibles`);
    expect(request.request.params.keys().sort()).toEqual(['latitud', 'longitud', 'radioMetros', 'tipo']);
    expect(request.request.params.get('radioMetros')).toBe('3000');
    expect(request.request.params.get('tipo')).toBe('RECICLAJE');
    request.flush({ latitud: -12, longitud: -77, radioMetros: 3000, tipo: 'RECICLAJE',
      puntos: [{ distanciaMetros: 100 }, { distanciaMetros: 20 }], fuente: 'Geoapify' });
    expect((await result).puntos.map((point) => point.distanciaMetros)).toEqual([20, 100]);
  });

  it('rejects an incomplete response and forwards HTTP errors', async () => {
    const incomplete = firstValueFrom(service.puntosSostenibles(0, 0, 500, 'ALQUILER_BICICLETA'));
    http.expectOne((item) => item.url.endsWith('/puntos-sostenibles')).flush({ puntos: null });
    await expect(incomplete).rejects.toThrow('incomplete');
    const rejected = firstValueFrom(service.calidadAire(0, 0));
    http.expectOne((item) => item.url.endsWith('/calidad-aire')).flush({ mensaje: 'Unavailable' }, { status: 503, statusText: 'Unavailable' });
    await expect(rejected).rejects.toMatchObject({ status: 503 });
  });
});
