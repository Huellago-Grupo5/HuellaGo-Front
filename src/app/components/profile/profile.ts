import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize, timeout } from 'rxjs';
import { DashboardSummary } from '../../models/onboarding.model';
import { UserProfile } from '../../models/profile-notification.model';
import { ApiErrorResponse } from '../../models/api-error-response.model';
import { OnboardingService } from '../../services/onboarding.service';
import { ProfileNotificationService } from '../../services/profile-notification.service';
import { AuthTokenService } from '../../services/auth-token.service';
import { AppearanceService } from '../../services/appearance.service';
import { VisualPreferences } from '../../models/profile-notification.model';
import { AuthService } from '../../services/auth.service';
import { InstitutionsService, InstitutionLink } from '../../services/institutions.service';

@Component({
  selector: 'app-profile',
  standalone: false,
  templateUrl: './profile.html',
  styleUrls: ['./profile.css', './profile-extra.css'],
})
export class Profile implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly cdr = inject(ChangeDetectorRef);
  profile: UserProfile | null = null;
  institutions: InstitutionLink[] = [];
  dashboard: DashboardSummary | null = null;
  loading = true;
  saving = false;
  preferenceSaving = false;
  privacySaving = false;
  visualSaving = false;
  visualPreferences: VisualPreferences = { tema: 'claro', unidades: 'metric' };
  settingsError = false;
  error = '';
  message = '';
  view: 'summary' | 'edit' | 'password' = 'summary';
  readonly profileForm = this.fb.group({
    nombres: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(80), Validators.pattern(/^[\p{L}][\p{L} .'-]*$/u)]],
    apellidos: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(80), Validators.pattern(/^[\p{L}][\p{L} .'-]*$/u)]],
    correo: ['', [Validators.required, Validators.email, Validators.maxLength(120)]],
  });
  constructor(private readonly api: ProfileNotificationService, private readonly data: OnboardingService,
    private readonly tokenStorage: AuthTokenService, private readonly router: Router,
    private readonly appearance: AppearanceService, private readonly auth: AuthService,
    private readonly institutionsApi: InstitutionsService) {}
  get universityName(): string | null { return this.institutions.find(item => item.tipo === 'UNIVERSIDAD' && item.estado !== 'INACTIVA')?.nombre ?? null; }

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading = true; this.error = ''; this.settingsError = false;
    const id = this.tokenStorage.getUserId();
    const correo = this.tokenStorage.getEmail();
    if (!id || !correo) {
      this.profile = null; this.loading = false; this.error = 'profile.error'; this.cdr.markForCheck(); return;
    }
    // The backend has no GET profile endpoint. Show only identity from the authenticated session.
    this.profile = this.profile?.id === id ? this.profile : {
      id, correo, nombres: null, apellidos: null, ecoPuntos: null, nivel: null,
      notificacionesActivas: null, visibilidadComunidad: null, fechaCreacion: null, fechaActualizacion: null,
    };
    this.visualPreferences = { ...this.appearance.preferences };
    this.loading = false; this.cdr.markForCheck();
    this.data.getDashboard().pipe(timeout({ first: 15000 })).subscribe({
      next: dashboard => { this.dashboard = dashboard; this.cdr.markForCheck(); },
      error: () => { this.dashboard = null; this.cdr.markForCheck(); },
    });
    this.api.getNotificationPreference().pipe(timeout({ first: 15000 })).subscribe({
      next: value => { if (this.profile) this.profile = { ...this.profile, notificacionesActivas: value.notificacionesActivas }; this.cdr.markForCheck(); },
      error: () => { this.settingsError = true; this.cdr.markForCheck(); },
    });
    this.api.getPrivacyPreference().pipe(timeout({ first: 15000 })).subscribe({
      next: value => { if (this.profile) this.profile = { ...this.profile, visibilidadComunidad: value.visibilidadComunidad }; this.cdr.markForCheck(); },
      error: () => { this.settingsError = true; this.cdr.markForCheck(); },
    });
    this.institutionsApi.mine().pipe(timeout({ first: 15000 })).subscribe({
      next: values => { this.institutions = values; this.cdr.markForCheck(); },
      error: () => { this.institutions = []; this.cdr.markForCheck(); },
    });
  }

  updateVisualPreferences(): void {
    this.error = ''; this.message = '';
    const saved = this.appearance.save(this.visualPreferences);
    this.message = saved ? 'profile.visualSaved' : '';
    this.error = saved ? '' : 'profile.visualSaveError';
    this.cdr.markForCheck();
  }

  edit(): void {
    if (!this.profile) return;
    this.profileForm.reset({ nombres: this.profile.nombres, apellidos: this.profile.apellidos, correo: this.profile.correo });
    this.message = ''; this.error = ''; this.view = 'edit';
  }

  saveProfile(): void {
    if (this.profileForm.invalid || this.saving) { this.profileForm.markAllAsTouched(); return; }
    this.saving = true; this.error = ''; this.message = '';
    const { nombres, apellidos, correo } = this.profileForm.getRawValue();
    const previousEmail = this.tokenStorage.getEmail();
    this.api.updateProfile({ nombres: nombres!.trim(), apellidos: apellidos!.trim(), correo: correo!.trim() })
      .pipe(finalize(() => { this.saving = false; this.cdr.markForCheck(); }))
      .subscribe({
        next: (profile) => {
          this.profile = profile; this.message = 'profile.profileSaved';
          this.view = 'summary'; this.cdr.markForCheck();
          if (previousEmail && profile.correo.toLocaleLowerCase() !== previousEmail.toLocaleLowerCase()) {
            this.tokenStorage.clearSession();
            void this.router.navigate(['/login'], { queryParams: { correoActualizado: '1' } });
          }
        },
        error: (error: unknown) => { this.error = this.errorText(error, 'No se pudieron guardar tus datos.'); this.cdr.markForCheck(); },
      });
  }

  requestPasswordRecovery(): void {
    const correo = this.profile?.correo;
    if (!correo || this.saving) return;
    this.saving = true; this.error = ''; this.message = '';
    this.auth.requestPasswordRecovery({ correo })
      .pipe(finalize(() => { this.saving = false; this.cdr.markForCheck(); }))
      .subscribe({
        next: () => { this.message = 'profile.resetRequested'; this.view = 'summary'; this.cdr.markForCheck(); },
        error: (error: unknown) => { this.error = this.errorText(error, 'profile.resetError'); this.cdr.markForCheck(); },
      });
  }

  toggleNotifications(enabled: boolean): void {
    this.preferenceSaving = true; this.error = ''; this.message = '';
    this.api.updateNotificationPreference(enabled).pipe(finalize(() => {
      this.preferenceSaving = false; this.cdr.markForCheck();
    })).subscribe({
      next: (preference) => {
        if (this.profile) this.profile = { ...this.profile, notificacionesActivas: preference.notificacionesActivas };
        this.message = preference.notificacionesActivas ? 'profile.notificationsEnabled' : 'profile.notificationsDisabled';
        this.cdr.markForCheck();
      },
      error: (error: unknown) => { this.error = this.errorText(error, 'No se pudo actualizar la preferencia de notificaciones.'); this.cdr.markForCheck(); },
    });
  }

  toggleCommunityVisibility(enabled: boolean): void {
    if (!this.profile || this.privacySaving) return;
    this.privacySaving = true; this.error = ''; this.message = '';
    this.api.updatePrivacyPreference(enabled).pipe(finalize(() => {
      this.privacySaving = false; this.cdr.markForCheck();
    })).subscribe({
      next: (preference) => {
        if (this.profile) this.profile = { ...this.profile, visibilidadComunidad: preference.visibilidadComunidad };
        this.message = preference.visibilidadComunidad ? 'profile.visibilityEnabled' : 'profile.visibilityDisabled';
        this.cdr.markForCheck();
      },
      error: (error: unknown) => { this.error = this.errorText(error, 'profile.visibilitySave'); this.cdr.markForCheck(); },
    });
  }

  back(): void { this.view = 'summary'; this.error = ''; this.message = ''; }
  private errorText(error: unknown, fallback: string): string {
    return error instanceof HttpErrorResponse ? ((error.error as ApiErrorResponse | null)?.mensaje ?? fallback) : fallback;
  }
}
