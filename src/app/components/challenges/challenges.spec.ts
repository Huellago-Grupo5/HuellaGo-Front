import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { OnboardingService } from '../../services/onboarding.service';
import { RetosService } from '../../services/retos.service';
import { Challenges } from './challenges';

describe('Challenges with the backend REST contract', () => {
  const api = {
    listAvailable: vi.fn(), listActive: vi.fn(), listCollective: vi.fn(),
    recordProgress: vi.fn(), complete: vi.fn(),
    errorMessage: vi.fn((_error: unknown, fallback: string) => fallback),
  };
  const onboarding = { getDashboard: vi.fn() };
  let component: Challenges;

  beforeEach(async () => {
    api.listAvailable.mockReset().mockReturnValue(of([]));
    api.listActive.mockReset().mockReturnValue(of([]));
    api.listCollective.mockReset().mockReturnValue(of([]));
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

  it('shows the real dashboard completion count without requesting a missing history endpoint', () => {
    expect(component.summary?.retosCompletados).toBe(3);
    expect(component.completedRetos).toEqual([]);
    expect(api.listAvailable).toHaveBeenCalledWith('PERSONALIZADO');
    expect(component.errorMessage).toBe('');
  });

  it('uses absolute percentage and participation ID when updating progress', () => {
    const participation = { id: 12, retoId: 5, estado: 'activo', progreso: 20,
      usuarioId: 1, fechaAceptacion: null, fechaCompletado: null };
    component.participaciones = [participation];
    api.recordProgress.mockReturnValue(of({ ...participation, progreso: 60 }));
    component.updateProgress({ participation, progress: 60, collective: false });
    expect(api.recordProgress).toHaveBeenCalledWith(12, 60);
    expect(component.participaciones[0].progreso).toBe(60);
  });

  it('does not treat a failed active query as a successful empty result', () => {
    api.listActive.mockReturnValue(throwError(() => new Error('network')));
    component.loadData();
    expect(component.activeError).toContain('No se pudieron cargar tus retos activos');
    expect(component.summary?.retosCompletados).toBe(3);
  });
});
