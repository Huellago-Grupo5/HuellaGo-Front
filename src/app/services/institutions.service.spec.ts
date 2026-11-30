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
      fechaInicio: '2026-11-30', fechaFin: '2026-12-30' }));
    const request = http.expectOne(`${environment.apiUrl}/instituciones/8/campanas`);
    expect(request.request.method).toBe('POST');
    expect(Object.keys(request.request.body as object).sort()).toEqual(['fechaFin', 'fechaInicio', 'nombre', 'objetivo']);
    request.flush({ id: 4 }); await result;
  });
});
