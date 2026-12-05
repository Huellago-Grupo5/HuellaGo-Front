import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { RetosService } from './retos.service';

describe('RetosService REST contract', () => {
  let service: RetosService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(RetosService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('reads available, personalized, active and completed challenges from real routes', async () => {
    const available = firstValueFrom(service.listAvailable());
    const first = http.expectOne(`${environment.apiUrl}/retos`);
    expect(first.request.method).toBe('GET'); first.flush([]); await available;
    const personal = firstValueFrom(service.listAvailable('PERSONALIZADO'));
    const second = http.expectOne(`${environment.apiUrl}/retos?clasificacion=PERSONALIZADO`);
    expect(second.request.method).toBe('GET'); second.flush([]); await personal;
    const active = firstValueFrom(service.listActive());
    const third = http.expectOne(`${environment.apiUrl}/retos-activos`);
    expect(third.request.method).toBe('GET'); third.flush([{ id: 7, retoId: 3, estado: 'activo', progreso: 25 }]);
    expect((await active)[0].progreso).toBe(25);
    const completed = firstValueFrom(service.listCompleted());
    const fourth = http.expectOne(`${environment.apiUrl}/retos/completados`);
    expect(fourth.request.method).toBe('GET'); fourth.flush([{ id: 8, retoId: 4, estado: 'completado', progreso: 100, reto: { id: 4, titulo: 'Reto persistido' } }]);
    expect((await completed)[0].reto?.titulo).toBe('Reto persistido');
  });

  it('sends idempotent quantities with POST for individual and collective participation and reads their histories', async () => {
    const individual = firstValueFrom(service.recordProgress(7, 5, 'key-individual'));
    const first = http.expectOne(`${environment.apiUrl}/retos-activos/7/avances`);
    expect(first.request.method).toBe('POST'); expect(first.request.body).toEqual({ cantidad: 5, claveSolicitud: 'key-individual' });
    first.flush({ id: 7, retoId: 3, estado: 'activo', progreso: 55 }); await individual;
    const individualHistory = firstValueFrom(service.listProgress(7));
    const second = http.expectOne(`${environment.apiUrl}/retos-activos/7/avances`);
    second.flush([{ id: 2, cantidad: 5, registradoEn: '2026-12-03T10:00:00' }]);
    expect((await individualHistory)[0].cantidad).toBe(5);
    const collective = firstValueFrom(service.recordCollectiveProgress(9, 6, 'key-collective'));
    const third = http.expectOne(`${environment.apiUrl}/retos/colectivos/participaciones/9/avances`);
    expect(third.request.method).toBe('POST'); expect(third.request.body).toEqual({ cantidad: 6, claveSolicitud: 'key-collective' });
    third.flush({ id: 9, retoId: 4, estado: 'activo', progreso: 60 }); await collective;
    const collectiveHistory = firstValueFrom(service.listCollectiveProgress(9));
    const fourth = http.expectOne(`${environment.apiUrl}/retos/colectivos/participaciones/9/avances`);
    fourth.flush([]); expect(await collectiveHistory).toEqual([]);
  });

  it('uses accepted challenge and completion endpoints with participation identifiers', async () => {
    const accepted = firstValueFrom(service.accept(3));
    const first = http.expectOne(`${environment.apiUrl}/retos/3/aceptar`);
    expect(first.request.method).toBe('POST'); first.flush({ id: 7, retoId: 3, estado: 'activo', progreso: 0 }); await accepted;
    const completed = firstValueFrom(service.complete(7));
    const second = http.expectOne(`${environment.apiUrl}/retos-activos/7/completar`);
    expect(second.request.method).toBe('PUT'); second.flush({ id: 7, retoId: 3, estado: 'completado', progreso: 100 });
    expect((await completed).estado).toBe('completado');
  });
});
