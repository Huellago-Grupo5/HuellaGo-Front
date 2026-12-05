import { ChangeDetectorRef, EnvironmentInjector, runInInjectionContext } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { Subject, TimeoutError, throwError } from 'rxjs';
import { Register } from './register';
import { AuthService } from '../../../services/auth.service';

describe('Register conflict handling', () => {
  const auth = { register: vi.fn() };
  const router = { navigate: vi.fn().mockResolvedValue(true) };
  let component: Register;

  beforeEach(() => {
    vi.clearAllMocks();
    auth.register.mockReturnValue(throwError(() => new HttpErrorResponse({
      status: 409,
      error: { mensaje: 'internal details that should not be shown' },
    })));
    TestBed.configureTestingModule({ providers: [{ provide: ChangeDetectorRef, useValue: { markForCheck: vi.fn() } }] });
    component = runInInjectionContext(TestBed.inject(EnvironmentInjector), () =>
      new Register(auth as unknown as AuthService, router as unknown as Router),
    );
    component.form.setValue({
      nombres: 'Ana',
      apellidos: 'Prueba',
      correo: 'person@example.test',
      contrasena: 'ClaveSegura123!',
      confirmarContrasena: 'ClaveSegura123!',
      aceptaTerminos: true,
    });
  });

  it('offers verification for an already registered address without retrying account creation', () => {
    component.submit();

    expect(auth.register).toHaveBeenCalledTimes(1);
    expect(component.loading).toBe(false);
    expect(component.errorMessage).toBe('');
    expect(component.errorMessageKey).toBe('auth.emailAlreadyRegistered');
    expect(component.existingAccountEmail).toBe('person@example.test');

    component.continueToVerification();
    expect(router.navigate).toHaveBeenCalledWith(['/verificar-correo'], {
      queryParams: { correo: 'person@example.test' },
    });
    expect(auth.register).toHaveBeenCalledTimes(1);
  });

  it('restores the button and keeps the form when mail delivery is unavailable', () => {
    auth.register.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 503 })));
    component.submit();
    expect(component.loading).toBe(false);
    expect(component.errorMessageKey).toBe('auth.registrationMailUnavailable');
    expect(component.form.controls.correo.value).toBe('person@example.test');
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('prevents duplicate requests and restores the button after a timeout', () => {
    const request = new Subject<void>();
    auth.register.mockReturnValue(request);
    component.submit();
    component.submit();
    expect(auth.register).toHaveBeenCalledTimes(1);
    expect(component.loading).toBe(true);
    request.error(new TimeoutError());
    expect(component.loading).toBe(false);
    expect(component.errorMessageKey).toBe('auth.registrationTimeout');
  });
});
