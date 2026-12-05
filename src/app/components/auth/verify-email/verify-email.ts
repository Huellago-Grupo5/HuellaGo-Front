import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { TimeoutError, finalize, timeout } from 'rxjs';
import { AuthService } from '../../../services/auth.service';

@Component({ selector: 'app-verify-email', standalone: false, templateUrl: './verify-email.html', styleUrl: './verify-email.css' })
export class VerifyEmail implements OnInit {
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly fb = inject(FormBuilder);
  readonly form = this.fb.nonNullable.group({ correo: ['', [Validators.required, Validators.email]], codigo: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]] });
  verifying = false;
  resending = false;
  error = '';
  errorKey = '';
  messageKey = '';
  verified = false;
  constructor(private readonly auth: AuthService, private readonly route: ActivatedRoute, private readonly router: Router) {}
  ngOnInit(): void { this.form.controls.correo.setValue(this.route.snapshot.queryParamMap.get('correo') ?? ''); }
  verify(): void {
    this.form.markAllAsTouched(); this.error = ''; this.errorKey = ''; this.messageKey = '';
    if (this.form.invalid || this.verifying || this.resending) return;
    const { correo, codigo } = this.form.getRawValue(); this.verifying = true;
    this.auth.verifyEmail(correo.trim(), codigo).pipe(
      timeout({ first: 20000 }),
      finalize(() => { this.verifying = false; this.changeDetector.markForCheck(); }),
    ).subscribe({
      next: () => { this.verified = true; this.messageKey = 'auth.emailVerifiedSuccess'; this.changeDetector.markForCheck(); },
      error: e => this.setError(e),
    });
  }
  resend(): void {
    this.error = ''; this.errorKey = ''; this.messageKey = '';
    const control = this.form.controls.correo; control.markAsTouched();
    if (control.invalid || this.verifying || this.resending) return;
    this.resending = true;
    this.auth.resendEmailVerification(control.value.trim()).pipe(
      timeout({ first: 20000 }),
      finalize(() => { this.resending = false; this.changeDetector.markForCheck(); }),
    ).subscribe({
      next: () => { this.messageKey = 'auth.verificationResent'; this.changeDetector.markForCheck(); },
      error: e => this.setError(e),
    });
  }
  goLogin(): void { void this.router.navigate(['/login']); }
  private setError(error: unknown): void {
    this.changeDetector.markForCheck();
    if (error instanceof TimeoutError) {
      this.errorKey = 'auth.verificationTimeout';
      return;
    }
    if (!(error instanceof HttpErrorResponse)) {
      this.errorKey = 'auth.verificationError';
      return;
    }
    if (error.status === 0) this.errorKey = 'auth.verificationConnectionError';
    else if (error.status === 429) this.errorKey = 'auth.verificationTooManyRequests';
    else if (error.status === 410) this.errorKey = 'auth.verificationCodeExpired';
    else if (error.status === 400) this.errorKey = 'auth.verificationCodeWrong';
    else if (error.status === 503) {
      const message = typeof error.error?.mensaje === 'string' ? error.error.mensaje.toLowerCase() : '';
      this.errorKey = message.includes('no está configurada')
        ? 'auth.verificationSmtpNotConfigured'
        : 'auth.verificationSmtpSendFailed';
    } else this.errorKey = 'auth.verificationError';
  }
}
