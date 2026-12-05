import { ChangeDetectorRef, EnvironmentInjector, runInInjectionContext } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { NEVER, Subject, TimeoutError, of, throwError } from 'rxjs';
import { Recomendacion, GeneracionRecomendaciones } from '../../models/recomendacion.model';
import { RecomendacionesService } from '../../services/recomendaciones.service';
import { Recomendaciones } from './recomendaciones';

describe('Recommendations generation failure handling', () => {
  const priorRecommendation: Recomendacion = {
    usuarioRecomendacionId: 12,
    recomendacionId: 4,
    categoria: 'Transporte',
    titulo: 'Usa la bicicleta',
    descripcion: 'Prueba un trayecto en bicicleta.',
    motivo: null,
    prioridad: 'MEDIA',
    co2Categoria: null,
    estado: 'PENDIENTE',
    fechaGeneracion: null,
  };
  const result: GeneracionRecomendaciones = {
    usuarioId: 7,
    metodo: 'OLLAMA',
    estado: 'PROPUESTA_GUARDADA_USO_UNIVERSITARIO_LOCAL',
    mensaje: 'Se generaron recomendaciones.',
    basePriorizacion: null,
    huellaId: null,
    fechaCalculoHuella: null,
    unidad: null,
    periodo: null,
    datosFaltantes: [],
    advertencias: [],
    recomendaciones: [priorRecommendation],
  };

  const api = {
    pendientes: vi.fn(() => of([priorRecommendation])),
    historial: vi.fn(() => of([])),
    generar: vi.fn(),
    completar: vi.fn(),
    convertirEnReto: vi.fn(),
    errorMessage: vi.fn((_error: unknown, fallback: string) => fallback),
  };
  const router = { navigate: vi.fn().mockResolvedValue(true) };
  let component: Recomendaciones;

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [{ provide: ChangeDetectorRef, useValue: { markForCheck: vi.fn() } }],
    });
    component = runInInjectionContext(TestBed.inject(EnvironmentInjector), () =>
      new Recomendaciones(api as unknown as RecomendacionesService, router as unknown as Router),
    );
    component.recomendaciones = [priorRecommendation];
  });

  it('keeps prior recommendations and restores the button on backend errors', () => {
    const request = new Subject<GeneracionRecomendaciones>();
    api.generar.mockReturnValue(request);
    component.refreshRecommendations();
    component.refreshRecommendations();

    expect(component.refreshing).toBe(true);
    expect(api.generar).toHaveBeenCalledTimes(1);
    request.error(new HttpErrorResponse({ status: 503, error: { estado: 'OLLAMA_NO_DISPONIBLE' } }));

    expect(component.refreshing).toBe(false);
    expect(component.generationUnavailable).toBe(true);
    expect(component.retryAction).toBe('generation');
    expect(component.recomendaciones).toEqual([priorRecommendation]);
  });

  it('shows the same localized availability state for timeout and unexpected failures', () => {
    api.generar.mockReturnValueOnce(of(result));
    component.refreshRecommendations();
    expect(component.generationUnavailable).toBe(false);
    expect(component.notice).toBe(result.mensaje);

    api.generar.mockReturnValue(throwError(() => new TimeoutError()));
    component.refreshRecommendations();
    expect(component.refreshing).toBe(false);
    expect(component.generationUnavailable).toBe(true);

    api.generar.mockReturnValue(throwError(() => new Error('internal detail')));
    component.refreshRecommendations();
    expect(component.generationUnavailable).toBe(true);
    expect(component.recomendaciones).toEqual([priorRecommendation]);
  });

  it('ends the request after the configured maximum wait and allows a retry', async () => {
    vi.useFakeTimers();
    try {
      api.generar.mockReturnValue(NEVER);
      component.refreshRecommendations();
      expect(component.refreshing).toBe(true);

      await vi.advanceTimersByTimeAsync(125001);

      expect(component.refreshing).toBe(false);
      expect(component.generationUnavailable).toBe(true);
      expect(component.retryAction).toBe('generation');
      expect(component.recomendaciones).toEqual([priorRecommendation]);
      api.generar.mockReturnValue(of(result));
      component.retry();
      expect(api.generar).toHaveBeenCalledTimes(2);
      expect(component.generationUnavailable).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});
