import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef, EnvironmentInjector, runInInjectionContext } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, TimeoutError } from 'rxjs';
import { AuthService } from '../../../services/auth.service';
import { OnboardingService } from '../../../services/onboarding.service';
import { Login, loginErrorMessage, passwordRecoveryErrorMessage } from './login';

describe('login error messages', () => {
  it('maps credential, verification, connection, and unexpected statuses without exposing server details', () => {
    expect(loginErrorMessage(new HttpErrorResponse({ status: 401 }))).toBe('auth.loginInvalidCredentials');
    expect(loginErrorMessage(new HttpErrorResponse({ status: 403, error: { mensaje: 'internal detail' } })))
      .toBe('auth.emailVerificationRequired');
    expect(loginErrorMessage(new HttpErrorResponse({ status: 0 })))
      .toBe('auth.loginConnectionError');
    expect(loginErrorMessage(new HttpErrorResponse({ status: 404 }))).toBe('auth.loginUnexpected');
    expect(loginErrorMessage(new HttpErrorResponse({ status: 500, error: { mensaje: 'database password' } })))
      .toBe('auth.loginUnexpected');
  });
});

describe('password recovery request', () => {
  const auth = { requestPasswordRecovery: vi.fn() };
  let component: Login;
  let request: Subject<unknown>;

  beforeEach(() => {
    vi.clearAllMocks();
    request = new Subject<unknown>();
    auth.requestPasswordRecovery.mockReturnValue(request);
    TestBed.configureTestingModule({
      providers: [{ provide: ChangeDetectorRef, useValue: { markForCheck: vi.fn() } }],
    });
    component = runInInjectionContext(TestBed.inject(EnvironmentInjector), () =>
      new Login(
        auth as unknown as AuthService,
        {} as ActivatedRoute,
        {} as OnboardingService,
        {} as Router,
      ),
    );
    component.form.controls.correo.setValue('person@example.test');
  });

  it('prevents duplicate requests and restores the button after SMTP failure', () => {
    component.requestPasswordRecovery();
    component.requestPasswordRecovery();
    expect(auth.requestPasswordRecovery).toHaveBeenCalledTimes(1);
    expect(component.forgotLoading).toBe(true);

    request.error(new HttpErrorResponse({ status: 503, error: { mensaje: 'internal SMTP detail' } }));
    expect(component.forgotLoading).toBe(false);
    expect(component.forgotErrorKey).toBe('auth.recoveryMailUnavailable');
    expect(component.forgotError).toBe('');
    expect(component.forgotRequested).toBe(false);
  });

  it('restores the button after timeout and allows another attempt', () => {
    component.requestPasswordRecovery();
    request.error(new TimeoutError());
    expect(component.forgotLoading).toBe(false);
    expect(component.forgotErrorKey).toBe('auth.recoveryTimeout');

    component.requestPasswordRecovery();
    expect(auth.requestPasswordRecovery).toHaveBeenCalledTimes(2);
  });

  it('shows a generic success message only when the request succeeds', () => {
    component.requestPasswordRecovery();
    request.next({});
    request.complete();
    expect(component.forgotLoading).toBe(false);
    expect(component.forgotRequested).toBe(true);
    expect(component.forgotMessage).toBe('auth.recoveryRequestAccepted');
  });

  it('maps connection and rate limit errors without exposing server details', () => {
    expect(passwordRecoveryErrorMessage(new HttpErrorResponse({ status: 0 }))).toBe('auth.serverUnavailable');
    expect(passwordRecoveryErrorMessage(new HttpErrorResponse({ status: 429 }))).toBe('auth.recoveryRateLimited');
    expect(passwordRecoveryErrorMessage(new HttpErrorResponse({ status: 500 }))).toBe('auth.passwordRecoveryError');
  });
});
