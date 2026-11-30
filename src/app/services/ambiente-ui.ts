import { HttpErrorResponse } from '@angular/common/http';

export interface Coordinates { latitud: number; longitud: number }

export function validCoordinates(latitud: number, longitud: number): boolean {
  return Number.isFinite(latitud) && latitud >= -90 && latitud <= 90
    && Number.isFinite(longitud) && longitud >= -180 && longitud <= 180;
}

export function locationError(error: GeolocationPositionError): string {
  switch (error.code) {
    case 1: return 'locationDenied';
    case 2: return 'locationUnavailable';
    case 3: return 'locationTimeout';
    default: return 'locationUnavailable';
  }
}

export function requestError(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    switch (error.status) {
      case 0: return 'connectionError';
      case 400: return 'invalidParameters';
      case 401: return 'authenticationRequired';
      case 403: return 'accessDenied';
      case 429: return 'limitReached';
      case 502: case 503: return 'serviceUnavailable';
    }
  }
  return error instanceof Error && error.name === 'TimeoutError' ? 'requestTimeout' : 'incompleteResponse';
}
