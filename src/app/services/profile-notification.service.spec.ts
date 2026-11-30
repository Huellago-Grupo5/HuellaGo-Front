import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { ProfileNotificationService } from './profile-notification.service';

describe('ProfileNotificationService contracts', () => {
  let service: ProfileNotificationService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(ProfileNotificationService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('updates a complete profile using the existing PUT endpoint', async () => {
    const payload = { nombres: 'Ana', apellidos: 'Ruiz', correo: 'ana@example.com' };
    const result = firstValueFrom(service.updateProfile(payload));
    const request = http.expectOne(`${environment.apiUrl}/usuarios/perfil`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual(payload);
    request.flush({ id: 3, ...payload });
    expect((await result).nombres).toBe('Ana');
  });

  it('reads supported notification and privacy preferences', async () => {
    const notifications = firstValueFrom(service.getNotificationPreference());
    const first = http.expectOne(`${environment.apiUrl}/usuarios/me/preferencias/notificaciones`);
    expect(first.request.method).toBe('GET');
    first.flush({ usuarioId: 3, notificacionesActivas: true });
    expect((await notifications).notificacionesActivas).toBe(true);
    const privacy = firstValueFrom(service.getPrivacyPreference());
    const second = http.expectOne(`${environment.apiUrl}/usuarios/me/preferencias/privacidad`);
    expect(second.request.method).toBe('GET');
    second.flush({ usuarioId: 3, visibilidadComunidad: false });
    expect((await privacy).visibilidadComunidad).toBe(false);
  });
});
