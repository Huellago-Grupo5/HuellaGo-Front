import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';
import { CalidadAire, PuntosSostenibles, TipoPunto } from '../models/ambiente.model';

@Injectable({ providedIn: 'root' })
export class AmbienteService {
  private readonly url = `${environment.apiUrl}/ambiente`;
  constructor(private readonly http: HttpClient) {}

  calidadAire(latitud: number, longitud: number): Observable<CalidadAire> {
    return this.http.get<CalidadAire>(`${this.url}/calidad-aire`, {
      params: new HttpParams().set('latitud', latitud).set('longitud', longitud),
    }).pipe(map((data) => {
      if (!data || typeof data !== 'object' || !Number.isFinite(data.latitud) || !Number.isFinite(data.longitud)) {
        throw new Error('incomplete');
      }
      return data;
    }));
  }

  puntosSostenibles(latitud: number, longitud: number, radioMetros: number, tipo: TipoPunto): Observable<PuntosSostenibles> {
    return this.http.get<PuntosSostenibles>(`${this.url}/puntos-sostenibles`, {
      params: new HttpParams().set('latitud', latitud).set('longitud', longitud)
        .set('radioMetros', radioMetros).set('tipo', tipo),
    }).pipe(map((data) => {
      if (!data || typeof data !== 'object' || !Array.isArray(data.puntos)) throw new Error('incomplete');
      return { ...data, puntos: [...data.puntos].sort((a, b) => a.distanciaMetros - b.distanciaMetros) };
    }));
  }
}
