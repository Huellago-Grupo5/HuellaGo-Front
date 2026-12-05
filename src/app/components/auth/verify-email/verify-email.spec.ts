import { ChangeDetectorRef, EnvironmentInjector, runInInjectionContext } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { Subject, TimeoutError, throwError } from 'rxjs';
import { VerifyEmail } from './verify-email';
import { AuthService } from '../../../services/auth.service';

describe('VerifyEmail request states', () => {
  let component: VerifyEmail;
  let verifyRequest: Subject<void>;
  let resendRequest: Subject<void>;
  const auth = {
    verifyEmail: vi.fn(),
    resendEmailVerification: vi.fn(),
  };
  const route = {
    snapshot: { queryParamMap: { get: vi.fn().mockReturnValue('person@example.test') } },
  };
  const router = { navigate: vi.fn().mockResolvedValue(true) };

  beforeEach(() => {
    vi.clearAllMocks();
    verifyRequest = new Subject<void>();
    resendRequest = new Subject<void>();
    auth.verifyEmail.mockReturnValue(verifyRequest);
    auth.resendEmailVerification.mockReturnValue(resendRequest);
    TestBed.configureTestingModule({ providers: [{ provide: ChangeDetectorRef, useValue: { markForCheck: vi.fn() } }] });
    component = runInInjectionContext(TestBed.inject(EnvironmentInjector), () =>
      new VerifyEmail(auth as unknown as AuthService, route as unknown as ActivatedRoute, router as unknown as Router),
    );
    component.ngOnInit();
  });

  it('keeps verification and resend indicators separate and clears resend after success', () => {
    component.resend();
    expect(component.resending).toBe(true);
    expect(component.verifying).toBe(false);
    expect(auth.resendEmailVerification).toHaveBeenCalledWith('person@example.test');

    resendRequest.next();
    resendRequest.complete();
    expect(component.resending).toBe(false);
    expect(component.verifying).toBe(false);
    expect(component.messageKey).toBe('auth.verificationResent');
  });

  it('clears the resend state after a request timeout', () => {
    auth.resendEmailVerification.mockReturnValue(throwError(() => new TimeoutError()));
    component.resend();
    expect(component.resending).toBe(false);
    expect(component.errorKey).toBe('auth.verificationTimeout');
  });

  it('maps backend failures without exposing server details and restores the resend button', () => {
    auth.resendEmailVerification.mockReturnValue(throwError(() => new HttpErrorResponse({
      status: 503,
      error: { mensaje: 'La verificación por correo no está configurada', secreto: 'hidden' },
    })));
    component.resend();
    expect(component.errorKey).toBe('auth.verificationSmtpNotConfigured');
    expect(component.error).toBe('');
    expect(component.resending).toBe(false);

    auth.resendEmailVerification.mockReturnValue(throwError(() => new HttpErrorResponse({
      status: 429, error: { mensaje: 'internal limit details' },
    })));
    component.resend();
    expect(component.errorKey).toBe('auth.verificationTooManyRequests');
    expect(component.error).toBe('');
    expect(component.resending).toBe(false);
  });

  it('clears the verification state after an error and identifies invalid or expired codes', () => {
    component.form.controls.codigo.setValue('123456');
    auth.verifyEmail.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 410 })));
    component.verify();
    expect(component.verifying).toBe(false);
    expect(component.errorKey).toBe('auth.verificationCodeExpired');

    auth.verifyEmail.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 400 })));
    component.verify();
    expect(component.verifying).toBe(false);
    expect(component.errorKey).toBe('auth.verificationCodeWrong');
  });
});
