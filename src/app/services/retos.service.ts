import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';
import { ApiErrorResponse } from '../models/api-error-response.model';
import { Reto, RetoColectivo, RetoParticipacion } from '../models/reto.model';

@Injectable({ providedIn: 'root' })
export class RetosService {
  private readonly apiUrl = environment.apiUrl;
  constructor(private readonly http: HttpClient) {}

  listAvailable(classification?: string): Observable<Reto[]> {
    const url = classification
      ? `${this.apiUrl}/retos?clasificacion=${encodeURIComponent(classification)}`
      : `${this.apiUrl}/retos`;
    return this.asArray<Reto>(url, 'retos disponibles');
  }

  listActive(): Observable<RetoParticipacion[]> {
    return this.asArray<RetoParticipacion>(`${this.apiUrl}/retos-activos`, 'tus retos activos');
  }

  accept(retoId: number): Observable<RetoParticipacion> {
    return this.http.post<RetoParticipacion>(`${this.apiUrl}/retos/${retoId}/aceptar`, null);
  }

  recordProgress(participationId: number, progress: number): Observable<RetoParticipacion> {
    return this.http.put<RetoParticipacion>(`${this.apiUrl}/retos-activos/${participationId}/progreso`, {
      progreso: progress,
    });
  }

  complete(participationId: number): Observable<RetoParticipacion> {
    return this.http.put<RetoParticipacion>(`${this.apiUrl}/retos-activos/${participationId}/completar`, null);
  }

  listCollective(): Observable<RetoColectivo[]> {
    return this.asArray<RetoColectivo>(`${this.apiUrl}/retos/colectivos`, 'retos colectivos');
  }

  joinCollective(retoId: number): Observable<RetoParticipacion> {
    return this.http.post<RetoParticipacion>(`${this.apiUrl}/retos/colectivos/${retoId}/unirse`, null);
  }

  recordCollectiveProgress(participationId: number, progress: number): Observable<RetoParticipacion> {
    return this.http.put<RetoParticipacion>(`${this.apiUrl}/retos/colectivos/participaciones/${participationId}/progreso`, {
      progreso: progress,
    });
  }

  errorMessage(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse) {
      const body = error.error as ApiErrorResponse | null;
      return body?.mensaje ?? fallback;
    }
    return error instanceof Error ? error.message : fallback;
  }

  private asArray<T>(url: string, label: string): Observable<T[]> {
    return this.http.get<unknown>(url).pipe(map((body) => {
      if (!Array.isArray(body)) throw new Error(`La respuesta de ${label} no tiene el formato esperado.`);
      return body as T[];
    }));
  }
}
