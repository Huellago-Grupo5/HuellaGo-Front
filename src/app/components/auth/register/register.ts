import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef, Component, inject } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router } from '@angular/router';
import { TimeoutError, finalize, timeout } from 'rxjs';
import { ApiErrorResponse } from '../../../models/api-error-response.model';
import { AuthService } from '../../../services/auth.service';
import { securePassword } from '../../../validators/secure-password.validator';

function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  const password = group.get('contrasena')?.value;
  const confirmation = group.get('confirmarContrasena')?.value;
  return password === confirmation ? null : { passwordsMismatch: true };
}

@Component({
  selector: 'app-register',
  standalone: false,
  templateUrl: './register.html',
  styleUrl: './register.css',
})
export class Register {
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly formBuilder = inject(FormBuilder);
  readonly form = this.formBuilder.nonNullable.group(
    {
      nombres: [
        '',
        [
          Validators.required,
          Validators.minLength(2),
          Validators.maxLength(80),
          Validators.pattern(/^[\p{L}][\p{L} .'-]*$/u),
        ],
      ],
      apellidos: [
        '',
        [
          Validators.required,
          Validators.minLength(2),
          Validators.maxLength(80),
          Validators.pattern(/^[\p{L}][\p{L} .'-]*$/u),
        ],
      ],
      correo: ['', [Validators.required, Validators.email, Validators.maxLength(120)]],
      contrasena: ['', [Validators.required, securePassword]],
      confirmarContrasena: ['', [Validators.required]],
      aceptaTerminos: [false, [Validators.requiredTrue]],
    },
    { validators: passwordsMatch },
  );

  loading = false;
  errorMessage = '';
  errorMessageKey = '';
  existingAccountEmail = '';

  constructor(
    private readonly authService: AuthService,
    private readonly router: Router,
  ) {}

  submit(): void {
    if (this.loading) return;
    this.errorMessage = '';
    this.errorMessageKey = '';
    this.existingAccountEmail = '';
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { nombres, apellidos, correo, contrasena } = this.form.getRawValue();
    this.loading = true;
    this.authService
      .register({
        nombres: nombres.trim(),
        apellidos: apellidos.trim(),
        correo: correo.trim(),
        contrasena,
      })
      .pipe(
        timeout({ first: 20000 }),
        finalize(() => { this.loading = false; this.changeDetector.markForCheck(); }),
      )
      .subscribe({
        next: () => {
          void this.router.navigate(['/verificar-correo'], { queryParams: { correo: correo.trim() } });
        },
        error: (error: unknown) => {
          if (error instanceof HttpErrorResponse && error.status === 409) {
            this.existingAccountEmail = correo.trim();
            this.errorMessageKey = 'auth.emailAlreadyRegistered';
            this.changeDetector.markForCheck();
            return;
          }
          const message = this.getErrorMessage(error);
          if (message.startsWith('auth.')) this.errorMessageKey = message;
          else this.errorMessage = message;
          this.changeDetector.markForCheck();
        },
      });
  }

  continueToVerification(): void {
    if (!this.existingAccountEmail) return;
    void this.router.navigate(['/verificar-correo'], {
      queryParams: { correo: this.existingAccountEmail },
    });
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof TimeoutError) return 'auth.registrationTimeout';
    if (error instanceof HttpErrorResponse) {
      if (error.status === 0) {
        return 'auth.serverUnavailable';
      }
      if (error.status === 503) return 'auth.registrationMailUnavailable';

      const body = error.error as ApiErrorResponse | null;
      if (body?.mensaje) {
        return body.errores?.length ? `${body.mensaje}: ${body.errores.join(', ')}` : body.mensaje;
      }
    }

    return 'auth.registrationError';
  }
}
