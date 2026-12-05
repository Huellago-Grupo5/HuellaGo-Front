import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';
import { AuthTokenService } from './auth-token.service';

describe('AuthService email verification contract', () => {
  let service: AuthService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(),
      { provide: AuthTokenService, useValue: { clearSession: vi.fn(), saveSession: vi.fn() } }] });
    service = TestBed.inject(AuthService); http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('posts login to the configured backend API base', async () => {
    const result = firstValueFrom(service.login({ correo: 'person@example.edu', contrasena: '' }));
    const request = http.expectOne(`${environment.apiUrl}/auth/login`);
    expect(request.request.method).toBe('POST');
    request.flush({ token: 'test-token', id: 8, correo: 'person@example.edu' });
    await result;
  });

  it('posts the address and six-digit code to the real confirmation endpoint', async () => {
    const result = firstValueFrom(service.verifyEmail('person@example.edu', '482019'));
    const request = http.expectOne(`${environment.apiUrl}/auth/verificar-correo`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ correo: 'person@example.edu', codigo: '482019' });
    request.flush(null); await result;
  });

  it('requests a resend without putting a code in the request body', async () => {
    const result = firstValueFrom(service.resendEmailVerification('person@example.edu'));
    const request = http.expectOne(`${environment.apiUrl}/auth/reenviar-verificacion`);
    expect(request.request.method).toBe('POST'); expect(request.request.body).toEqual({ correo: 'person@example.edu' });
    request.flush(null); await result;
  });

  it('requests password recovery and submits the emailed code to the reset endpoint', async () => {
    const accepted = firstValueFrom(service.requestPasswordRecovery({ correo: 'person@example.edu' }));
    const recoveryRequest = http.expectOne(`${environment.apiUrl}/auth/recuperar-contrasena`);
    expect(recoveryRequest.request.method).toBe('POST');
    expect(recoveryRequest.request.body).toEqual({ correo: 'person@example.edu' });
    recoveryRequest.flush({ mensaje: 'If the account exists, a code will be sent.' });
    await accepted;

    const code = 'A'.repeat(43);
    const reset = firstValueFrom(service.resetPassword(code, 'NuevaClave123!', 'person@example.edu'));
    const resetRequest = http.expectOne(`${environment.apiUrl}/auth/restablecer-contrasena`);
    expect(resetRequest.request.method).toBe('POST');
    expect(resetRequest.request.body).toEqual({
      token: code,
      nuevaContrasena: 'NuevaClave123!',
      correo: 'person@example.edu',
    });
    resetRequest.flush(null);
    await reset;
  });
});
