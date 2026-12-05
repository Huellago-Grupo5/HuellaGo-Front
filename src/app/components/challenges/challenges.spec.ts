import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { OnboardingService } from '../../services/onboarding.service';
import { RetosService } from '../../services/retos.service';
import { Challenges } from './challenges';

describe('Challenges with the backend REST contract', () => {
  const api = {
    listAvailable: vi.fn(), listActive: vi.fn(), listCompleted: vi.fn(), listCollective: vi.fn(), listProgress: vi.fn(), listCollectiveProgress: vi.fn(),
    recordProgress: vi.fn(), complete: vi.fn(),
    errorMessage: vi.fn((_error: unknown, fallback: string) => fallback),
  };
  const onboarding = { getDashboard: vi.fn() };
  let component: Challenges;

  beforeEach(async () => {
    api.listAvailable.mockReset().mockReturnValue(of([]));
    api.listActive.mockReset().mockReturnValue(of([]));
    api.listCompleted.mockReset().mockReturnValue(of([]));
    api.listCollective.mockReset().mockReturnValue(of([]));
    api.listProgress.mockReset().mockReturnValue(of([]));
    api.listCollectiveProgress.mockReset().mockReturnValue(of([]));
    api.recordProgress.mockReset();
    api.complete.mockReset();
    onboarding.getDashboard.mockReset().mockReturnValue(of({ retosCompletados: 3, ecoPuntos: 50 }));
    await TestBed.configureTestingModule({
      declarations: [Challenges],
      providers: [
        { provide: RetosService, useValue: api },
        { provide: OnboardingService, useValue: onboarding },
      ],
    }).overrideComponent(Challenges, { set: { template: '' } }).compileComponents();
    component = TestBed.createComponent(Challenges).componentInstance;
    component.ngOnInit();
  });

  it('loads completed participations from the persisted endpoint and excludes them from available challenges', () => {
    const reto = { id: 4, titulo: 'Separar residuos', descripcion: 'Separar en casa', activo: true,
      categoriaId: null, categoriaNombre: 'Residuos', puntosRecompensa: 25, dificultad: 'Fácil',
      fechaInicio: null, fechaFin: null, metaCantidad: 10, unidadMedida: 'kg' };
    api.listAvailable.mockReturnValue(of([reto]));
    api.listCompleted.mockReturnValue(of([{ id: 22, usuarioId: 2, retoId: 4, estado: 'completado', progreso: 100,
      cantidadAcumulada: 10, fechaAceptacion: '2026-11-01T12:00:00', fechaCompletado: '2026-11-05T12:00:00', reto }]));
    component.loadData();
    expect(api.listCompleted).toHaveBeenCalledTimes(2);
    expect(component.completedRetos[0].reto?.titulo).toBe('Separar residuos');
    expect(component.availableRetos).toEqual([]);
    expect(api.listAvailable).toHaveBeenCalledWith('PERSONALIZADO');
    expect(component.errorMessage).toBe('');
  });

  it('submits a real quantity with the participation ID and an idempotency key', () => {
    const participation = { id: 12, retoId: 5, estado: 'activo', progreso: 20,
      usuarioId: 1, fechaAceptacion: null, fechaCompletado: null, cantidadAcumulada: 2 };
    component.selectedReto = { id: 5, titulo: 'Reto', descripcion: '', activo: true, categoriaId: null,
      categoriaNombre: null, puntosRecompensa: 10, dificultad: null, fechaInicio: null, fechaFin: null, metaCantidad: 10, unidadMedida: 'km' };
    component.participaciones = [participation];
    api.recordProgress.mockReturnValue(of({ ...participation, progreso: 60 }));
    component.updateProgress({ participation, quantity: 4, collective: false });
    expect(api.recordProgress).toHaveBeenCalledWith(12, 4, expect.any(String));
    expect(component.participaciones[0].progreso).toBe(60);
  });

  it('does not treat a failed active query as a successful empty result', () => {
    api.listActive.mockReturnValue(throwError(() => new Error('network')));
    component.loadData();
    expect(component.activeError).toContain('No se pudieron cargar tus retos activos');
    expect(component.summary?.retosCompletados).toBe(3);
  });
});
