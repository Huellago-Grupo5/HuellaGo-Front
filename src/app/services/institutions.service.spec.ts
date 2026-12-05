import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { InstitutionsService } from './institutions.service';

describe('InstitutionsService REST contract', () => {
  let service: InstitutionsService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(InstitutionsService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('maps the institution registration response without inventing a group', async () => {
    const result = firstValueFrom(service.create({ tipo: 'UNIVERSIDAD', nombre: 'Campus', pais: 'PE',
      identificadorFiscal: 'ABC123', correoContacto: 'admin@example.com' }));
    const request = http.expectOne(`${environment.apiUrl}/instituciones`);
    expect(request.request.method).toBe('POST');
    request.flush({ id: 8, tipo: 'UNIVERSIDAD', nombre: 'Campus', rol: 'ADMIN_INSTITUCIONAL' });
    expect(await result).toEqual({ id: 8, tipo: 'UNIVERSIDAD', nombre: 'Campus', rol: 'ADMIN_INSTITUCIONAL', grupo: null });
  });

  it('sends only fields accepted by the campaign creation DTO', async () => {
    const result = firstValueFrom(service.createCampaign(8, { nombre: 'Reciclaje', objetivo: 'Separar residuos',
      fechaInicio: '2026-11-30', fechaFin: '2026-12-30', metaCantidad: 40, unidadMedida: 'kg' }));
    const request = http.expectOne(`${environment.apiUrl}/instituciones/8/campanas`);
    expect(request.request.method).toBe('POST');
    expect(Object.keys(request.request.body as object).sort()).toEqual(['fechaFin', 'fechaInicio', 'metaCantidad', 'nombre', 'objetivo', 'unidadMedida']);
    request.flush({ id: 4 }); await result;
  });

  it('uses the real affiliation, institutional impact, group ranking, and campaign participation endpoints', async () => {
    const mine = firstValueFrom(service.mine());
    const mineRequest = http.expectOne(`${environment.apiUrl}/instituciones/me`);
    expect(mineRequest.request.method).toBe('GET'); mineRequest.flush([]); await mine;
    const impact = firstValueFrom(service.impact(8));
    const impactRequest = http.expectOne(`${environment.apiUrl}/instituciones/8/impacto-colectivo`);
    expect(impactRequest.request.method).toBe('GET'); impactRequest.flush({ estado: 'SIN_DATOS' }); await impact;
    const ranking = firstValueFrom(service.groupRanking(8));
    const rankingRequest = http.expectOne(`${environment.apiUrl}/instituciones/8/ranking-grupos`);
    expect(rankingRequest.request.method).toBe('GET'); rankingRequest.flush({ institucionId: 8, grupos: [], mensaje: 'sin grupos' }); await ranking;
    const join = firstValueFrom(service.joinCampaign(4));
    const joinRequest = http.expectOne(`${environment.apiUrl}/retos/colectivos/4/unirse`);
    expect(joinRequest.request.method).toBe('POST'); expect(joinRequest.request.body).toBeNull(); joinRequest.flush({ id: 9 }); await join;
  });

  it('uses the catalog, code, affiliation and pending university request endpoints', async () => {
    const initialCatalog = firstValueFrom(service.universities());
    const initialRequest = http.expectOne(request => request.url === `${environment.apiUrl}/instituciones/universidades` && request.params.get('q') === '');
    expect(initialRequest.request.method).toBe('GET');
    initialRequest.flush([
      { id: 1, nombre: 'Universidad Peruana de Ciencias Aplicadas', pais: 'PE' },
      { id: 2, nombre: 'Pontificia Universidad Católica del Perú', pais: 'PE' },
      { id: 3, nombre: 'Universidad Nacional Mayor de San Marcos', pais: 'PE' },
      { id: 4, nombre: 'Universidad de Lima', pais: 'PE' },
      { id: 5, nombre: 'Universidad Nacional de Ingeniería', pais: 'PE' },
    ]);
    expect((await initialCatalog).length).toBe(5);

    const universities = firstValueFrom(service.universities('lima'));
    const search = http.expectOne(request => request.url === `${environment.apiUrl}/instituciones/universidades` && request.params.get('q') === 'lima');
    expect(search.request.method).toBe('GET'); search.flush([{ id: 9, nombre: 'Universidad de Lima', pais: 'PE' }]);
    expect(await universities).toEqual([{ id: 9, nombre: 'Universidad de Lima', pais: 'PE' }]);

    const send = firstValueFrom(service.sendUniversityCode(9, 'alumna@aloe.ulima.edu.pe'));
    const sendRequest = http.expectOne(`${environment.apiUrl}/instituciones/universidades/9/codigo`);
    expect(sendRequest.request.method).toBe('POST'); expect(sendRequest.request.body).toEqual({ correo: 'alumna@aloe.ulima.edu.pe' }); sendRequest.flush(null); await send;

    const affiliate = firstValueFrom(service.affiliateUniversity(9, 'alumna@aloe.ulima.edu.pe', '123456'));
    const affiliateRequest = http.expectOne(`${environment.apiUrl}/instituciones/universidades/9/afiliar`);
    expect(affiliateRequest.request.method).toBe('POST'); expect(affiliateRequest.request.body).toEqual({ correo: 'alumna@aloe.ulima.edu.pe', codigo: '123456' }); affiliateRequest.flush({ id: 9 }); await affiliate;

    const created = firstValueFrom(service.requestUniversity({ nombre: 'Universidad nueva', pais: 'PE', sitioWeb: 'https://example.edu.pe' }));
    const request = http.expectOne(`${environment.apiUrl}/instituciones/universidades/solicitudes`);
    expect(request.request.method).toBe('POST'); expect(request.request.body).toEqual({ nombre: 'Universidad nueva', pais: 'PE', sitioWeb: 'https://example.edu.pe' }); request.flush({ id: 3, estado: 'PENDIENTE' });
    expect(await created).toEqual({ id: 3, estado: 'PENDIENTE' });
  });

  it('joins a selected university without sending an email, code or invitation', async () => {
    const joined = firstValueFrom(service.joinUniversity(12));
    const request = http.expectOne(`${environment.apiUrl}/instituciones/universidades/12/unirse`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({});
    request.flush({ id: 12, nombre: 'Universidad', tipo: 'UNIVERSIDAD', rol: 'MIEMBRO',
      estado: 'ACTIVA', fechaAfiliacion: '2026-12-04T10:00:00', siglas: 'UNI' });
    expect((await joined).estado).toBe('ACTIVA');

    const ranking = firstValueFrom(service.universityRanking(12));
    const rankRequest = http.expectOne(`${environment.apiUrl}/instituciones/universidades/12/ranking`);
    expect(rankRequest.request.method).toBe('GET');
    rankRequest.flush({ universidadId: 12, ecoPuntos: 34, posicion: 1, totalUniversidades: 5 });
    expect((await ranking).posicion).toBe(1);
  });

  it('loads the real university ranking, including aggregate counts and EcoPoints', async () => {
    const result = firstValueFrom(service.universityRankings());
    const request = http.expectOne(`${environment.apiUrl}/instituciones/universidades/ranking`);
    expect(request.request.method).toBe('GET');
    request.flush([{ posicion: 1, universidadId: 12, nombre: 'Universidad', siglas: 'UP', estudiantes: 3, ecoPuntos: 420 }]);
    expect(await result).toEqual([{ posicion: 1, universidadId: 12, nombre: 'Universidad', siglas: 'UP', estudiantes: 3, ecoPuntos: 420 }]);
  });
});
