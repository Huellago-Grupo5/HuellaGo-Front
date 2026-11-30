import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  NotificationPreference,
  PrivacyPreference,
  UserNotification,
  UserProfile,
} from '../models/profile-notification.model';

@Injectable({ providedIn: 'root' })
export class ProfileNotificationService {
  private readonly apiUrl = environment.apiUrl;
  constructor(private readonly http: HttpClient) {}

  updateProfile(profile: { nombres: string; apellidos: string; correo: string }): Observable<UserProfile> {
    return this.http.put<UserProfile>(`${this.apiUrl}/usuarios/perfil`, profile);
  }

  getNotifications(): Observable<UserNotification[]> {
    return this.http.get<UserNotification[]>(`${this.apiUrl}/usuarios/me/notificaciones`);
  }

  markNotificationRead(id: number): Observable<UserNotification> {
    return this.http.put<UserNotification>(`${this.apiUrl}/usuarios/me/notificaciones/${id}/leer`, {});
  }

  markAllNotificationsRead(): Observable<{ actualizadas: number }> {
    return this.http.put<{ actualizadas: number }>(`${this.apiUrl}/usuarios/me/notificaciones/leer-todas`, {});
  }

  getNotificationPreference(): Observable<NotificationPreference> {
    return this.http.get<NotificationPreference>(`${this.apiUrl}/usuarios/me/preferencias/notificaciones`);
  }

  updateNotificationPreference(enabled: boolean): Observable<NotificationPreference> {
    return this.http.put<NotificationPreference>(`${this.apiUrl}/usuarios/me/preferencias/notificaciones`, {
      notificacionesActivas: enabled,
    });
  }

  updatePrivacyPreference(enabled: boolean): Observable<PrivacyPreference> {
    return this.http.put<PrivacyPreference>(`${this.apiUrl}/usuarios/me/preferencias/privacidad`, {
      visibilidadComunidad: enabled,
    });
  }

  getPrivacyPreference(): Observable<PrivacyPreference> {
    return this.http.get<PrivacyPreference>(`${this.apiUrl}/usuarios/me/preferencias/privacidad`);
  }
}
