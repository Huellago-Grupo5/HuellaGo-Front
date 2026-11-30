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

  it('reads available, personalized and active challenges from real routes', async () => {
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
  });

  it('sends absolute percentage with PUT for individual and collective participation', async () => {
    const individual = firstValueFrom(service.recordProgress(7, 55));
    const first = http.expectOne(`${environment.apiUrl}/retos-activos/7/progreso`);
    expect(first.request.method).toBe('PUT'); expect(first.request.body).toEqual({ progreso: 55 });
    first.flush({ id: 7, retoId: 3, estado: 'activo', progreso: 55 }); await individual;
    const collective = firstValueFrom(service.recordCollectiveProgress(9, 60));
    const second = http.expectOne(`${environment.apiUrl}/retos/colectivos/participaciones/9/progreso`);
    expect(second.request.method).toBe('PUT'); expect(second.request.body).toEqual({ progreso: 60 });
    second.flush({ id: 9, retoId: 4, estado: 'activo', progreso: 60 }); await collective;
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
