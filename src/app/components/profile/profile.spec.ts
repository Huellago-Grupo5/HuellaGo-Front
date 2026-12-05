import { ReactiveFormsModule } from '@angular/forms';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { AuthTokenService } from '../../services/auth-token.service';
import { OnboardingService } from '../../services/onboarding.service';
import { ProfileNotificationService } from '../../services/profile-notification.service';
import { AppearanceService } from '../../services/appearance.service';
import { InstitutionsService } from '../../services/institutions.service';
import { Profile } from './profile';

describe('Profile with the available backend contracts', () => {
  const api = {
    getNotificationPreference: vi.fn(), getPrivacyPreference: vi.fn(), updateProfile: vi.fn(),
  };
  const dashboard = { getDashboard: vi.fn() };
  const auth = { requestPasswordRecovery: vi.fn() };
  const institutions = { mine: vi.fn() };
  let component: Profile;

  beforeEach(async () => {
    api.getNotificationPreference.mockReset().mockReturnValue(of({ notificacionesActivas: true }));
    api.getPrivacyPreference.mockReset().mockReturnValue(of({ visibilidadComunidad: false }));
    api.updateProfile.mockReset();
    dashboard.getDashboard.mockReset().mockReturnValue(of({ ecoPuntos: 8, huellaCarbonoActual: 2 }));
    auth.requestPasswordRecovery.mockReset();
    institutions.mine.mockReset().mockReturnValue(of([]));
    await TestBed.configureTestingModule({
      imports: [ReactiveFormsModule], declarations: [Profile],
      providers: [
        { provide: ProfileNotificationService, useValue: api },
        { provide: OnboardingService, useValue: dashboard },
        { provide: AuthTokenService, useValue: { getUserId: () => 3, getEmail: () => 'ana@example.com' } },
        { provide: AppearanceService, useValue: { preferences: { tema: 'claro', unidades: 'metric' }, save: vi.fn().mockReturnValue(true) } },
        { provide: AuthService, useValue: auth },
        { provide: InstitutionsService, useValue: institutions },
        { provide: Router, useValue: { navigate: vi.fn() } },
      ],
    }).overrideComponent(Profile, { set: { template: '' } }).compileComponents();
    const fixture = TestBed.createComponent(Profile);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('shows verified session identity without a nonexistent GET profile request', () => {
    expect(component.profile?.correo).toBe('ana@example.com');
    expect(component.profile?.nombres).toBeNull();
    expect(component.profile?.notificacionesActivas).toBe(true);
    expect(component.profile?.visibilidadComunidad).toBe(false);
    expect(component.dashboard?.ecoPuntos).toBe(8);
  });

  it('keeps the profile visible when a secondary request fails', () => {
    dashboard.getDashboard.mockReturnValue(throwError(() => new Error('network')));
    api.getPrivacyPreference.mockReturnValue(throwError(() => new Error('network')));
    component.load();
    expect(component.profile?.correo).toBe('ana@example.com');
    expect(component.loading).toBe(false);
    expect(component.settingsError).toBe(true);
  });

  it('uses the real update and password recovery operations', () => {
    api.updateProfile.mockReturnValue(of({ id: 3, nombres: 'Ana', apellidos: 'Ruiz', correo: 'ana@example.com' }));
    component.edit();
    component.profileForm.setValue({ nombres: 'Ana', apellidos: 'Ruiz', correo: 'ana@example.com' });
    component.saveProfile();
    expect(api.updateProfile).toHaveBeenCalledWith({ nombres: 'Ana', apellidos: 'Ruiz', correo: 'ana@example.com' });
    auth.requestPasswordRecovery.mockReturnValue(of({ mensaje: 'Sent' }));
    component.requestPasswordRecovery();
    expect(auth.requestPasswordRecovery).toHaveBeenCalledWith({ correo: 'ana@example.com' });
  });
});
