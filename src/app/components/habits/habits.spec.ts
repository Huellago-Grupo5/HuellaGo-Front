import { ReactiveFormsModule } from '@angular/forms';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { HabitRecord } from '../../models/onboarding.model';
import { OnboardingService } from '../../services/onboarding.service';
import { AppearanceService } from '../../services/appearance.service';
import { Habits } from './habits';

describe('Habits update and footprint recalculation', () => {
  const api = {
    getHabits: vi.fn(), updateHabit: vi.fn(), recalculateFootprint: vi.fn(), normalize: (value: string | null) => (value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(),
  };
  const savedHabits: HabitRecord[] = [
    ['Transporte', 'medio', 0, 'Bicicleta'], ['Transporte', 'kmSemana', 10, 'km/semana'], ['Transporte', 'diasSemana', 5, 'dias/semana'],
    ['Energía', 'vivienda', 0, 'Casa'], ['Energía', 'personas', 2, 'personas'], ['Energía', 'fuente', 0, 'Electricidad'],
    ['Alimentación', 'tipo', 0, 'Mixta'], ['Residuos', 'plasticos', 0, 'Medio'], ['Residuos', 'reciclas', 1, 'boolean'],
  ].map(([categoriaNombre, nombre, valor, unidad], index) => ({
    id: index + 1, usuarioId: 4, categoriaId: index + 1, categoriaNombre: String(categoriaNombre),
    nombre: String(nombre), valor: Number(valor), unidad: String(unidad),
  }));
  let component: Habits;

  beforeEach(async () => {
    api.getHabits.mockReset().mockReturnValue(of(savedHabits));
    api.updateHabit.mockReset().mockImplementation((id: number, nombre: string, valor: number, unidad: string) => of({
      ...savedHabits[id - 1], nombre, valor, unidad,
    }));
    api.recalculateFootprint.mockReset().mockReturnValue(of({ co2Total: 12 }));
    await TestBed.configureTestingModule({
      imports: [ReactiveFormsModule], declarations: [Habits],
      providers: [
        { provide: OnboardingService, useValue: api },
        { provide: AppearanceService, useValue: { toStorage: (value: number) => value, toDisplay: (value: number) => value, displayUnit: (unit: string) => unit } },
      ],
    }).overrideComponent(Habits, { set: { template: '' } }).compileComponents();
    const fixture = TestBed.createComponent(Habits);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('persists changed habits before recalculating the footprint', () => {
    component.form.patchValue({ kmSemana: 20 });
    component.save();

    expect(api.updateHabit).toHaveBeenCalledWith(2, 'kmSemana', 20, 'km/semana');
    expect(api.recalculateFootprint).toHaveBeenCalledTimes(1);
    expect(component.saved).toBe(true);
    expect(component.measurementPending).toBe(false);
    expect(component.successMessageKey).toBe('habits.measurementUpdated');
  });

  it('keeps the saved state and offers recalculation retry if that request fails', () => {
    api.recalculateFootprint.mockReturnValueOnce(throwError(() => new Error('temporary error'))).mockReturnValueOnce(of({ co2Total: 12 }));
    component.form.patchValue({ kmSemana: 20 });
    component.save();

    expect(component.saved).toBe(true);
    expect(component.measurementPending).toBe(true);
    component.retryCalculation();
    expect(api.recalculateFootprint).toHaveBeenCalledTimes(2);
    expect(component.measurementPending).toBe(false);
  });
});
