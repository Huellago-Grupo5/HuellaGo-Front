import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { TimeoutError, finalize, switchMap, tap, timeout } from 'rxjs';
import { AuthService } from '../../../services/auth.service';
import { OnboardingService } from '../../../services/onboarding.service';

@Component({
  selector: 'app-login',
  standalone: false,
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login implements OnInit {
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly formBuilder = inject(FormBuilder);
  readonly form = this.formBuilder.nonNullable.group({
    correo: ['', [Validators.required, Validators.email, Validators.maxLength(120)]],
    contrasena: ['', [Validators.required, Validators.maxLength(72)]],
  });

  loading = false;
  errorMessage = '';
  verificationRequired = false;
  resendLoading = false;
  successMessage = '';
  forgotModalOpen = false;
  forgotLoading = false;
  forgotMessage = '';
  forgotError = '';
  forgotErrorKey = '';
  forgotRequested = false;

  constructor(
    private readonly authService: AuthService,
    private readonly route: ActivatedRoute,
    private readonly onboardingService: OnboardingService,
    private readonly router: Router,
  ) {}

  ngOnInit(): void {
    if (this.route.snapshot.queryParamMap.get('registrado') === '1') {
      this.successMessage = 'auth.registrationComplete';
    }
    if (this.route.snapshot.queryParamMap.get('revisarSesion') === '1') {
      this.errorMessage = 'auth.sessionCheckFailed';
    }
    if (this.route.snapshot.queryParamMap.get('correoActualizado') === '1') {
      this.successMessage = 'auth.sessionRenewed';
    }
  }

  submit(): void {
    if (this.loading) return;
    this.errorMessage = '';
    this.successMessage = '';
    this.verificationRequired = false;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading = true;
    let authenticationSucceeded = false;
    this.authService
      .login(this.form.getRawValue()).pipe(timeout({ first: 15000 }), tap(() => authenticationSucceeded = true))
      .pipe(switchMap(() => this.onboardingService.getInitialState().pipe(timeout({ first: 15000 }))))
      .pipe(finalize(() => (this.loading = false)))
      .subscribe({
        next: (state) => {
          void this.router.navigate([state.complete ? '/dashboard' : '/onboarding']);
        },
        error: (error: unknown) => {
          const status = error instanceof HttpErrorResponse ? error.status : 0;
          this.verificationRequired = !authenticationSucceeded && status === 403;
          this.errorMessage = authenticationSucceeded
            ? (status === 0 ? loginErrorMessage(error) : 'auth.loginUnexpected')
            : loginErrorMessage(error);
        },
      });
  }

  resendVerification(): void {
    const correo = this.form.controls.correo.value.trim();
    if (this.resendLoading || this.form.controls.correo.invalid) {
      this.form.controls.correo.markAsTouched();
      return;
    }
    this.resendLoading = true;
    this.errorMessage = '';
    this.successMessage = '';
    this.authService.resendEmailVerification(correo)
      .pipe(finalize(() => (this.resendLoading = false)))
      .subscribe({
        next: () => void this.router.navigate(['/verificar-correo'], { queryParams: { correo } }),
        error: () => { this.errorMessage = 'auth.verificationRequestError'; },
      });
  }

  openForgotPassword(): void {
    this.forgotModalOpen = true;
    this.forgotError = '';
    this.forgotErrorKey = '';
    this.forgotMessage = '';
    this.forgotRequested = false;
  }

  requestPasswordRecovery(): void {
    if (this.forgotLoading || this.forgotRequested) return;
    const correo = this.form.controls.correo.value.trim();
    if (!correo || this.form.controls.correo.invalid) {
      this.form.controls.correo.markAsTouched();
      this.forgotErrorKey = 'auth.forgotEmailRequired';
      return;
    }

    this.forgotError = '';
    this.forgotErrorKey = '';
    this.forgotMessage = '';
    this.forgotLoading = true;
    this.authService
      .requestPasswordRecovery({ correo })
      .pipe(
        timeout({ first: 20000 }),
        finalize(() => { this.forgotLoading = false; this.changeDetector.markForCheck(); }),
      )
      .subscribe({
        next: () => {
          this.forgotMessage = 'auth.recoveryRequestAccepted';
          this.forgotRequested = true;
          this.changeDetector.markForCheck();
        },
        error: (error: unknown) => {
          this.forgotErrorKey = passwordRecoveryErrorMessage(error);
          this.changeDetector.markForCheck();
        },
      });
  }

  enterRecoveryCode(): void {
    const correo = this.form.controls.correo.value.trim();
    void this.router.navigate(['/restablecer-contrasena'], { queryParams: { correo } });
    this.closeForgotPassword();
  }

  closeForgotPassword(): void {
    this.forgotModalOpen = false;
    this.forgotRequested = false;
  }

}

export function passwordRecoveryErrorMessage(error: unknown): string {
  if (error instanceof TimeoutError) return 'auth.recoveryTimeout';
  if (!(error instanceof HttpErrorResponse)) return 'auth.passwordRecoveryError';
  if (error.status === 0) return 'auth.serverUnavailable';
  if (error.status === 503) return 'auth.recoveryMailUnavailable';
  if (error.status === 429) return 'auth.recoveryRateLimited';
  return 'auth.passwordRecoveryError';
}

export function loginErrorMessage(error: unknown): string {
  if (error instanceof TimeoutError) return 'auth.loginConnectionError';
  if (!(error instanceof HttpErrorResponse)) return 'auth.loginUnexpected';
  if (error.status === 0) return 'auth.loginConnectionError';
  if (error.status === 401) return 'auth.loginInvalidCredentials';
  if (error.status === 403) return 'auth.emailVerificationRequired';
  return 'auth.loginUnexpected';
}
