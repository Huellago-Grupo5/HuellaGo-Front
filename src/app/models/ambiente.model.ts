export type TipoPunto = 'RECICLAJE' | 'ESTACIONAMIENTO_BICICLETA' | 'ALQUILER_BICICLETA';

export interface CalidadAire {
  latitud: number;
  longitud: number;
  fechaHora: string | null;
  indiceCalidadAireUs: number | null;
  pm25: number | null;
  pm10: number | null;
  dioxidoNitrogeno: number | null;
  unidadConcentraciones: string | null;
  fuente: string | null;
  atribucion: string | null;
  advertencia: string | null;
}

export interface PuntoSostenible {
  osmId: string | null;
  nombre: string | null;
  tipo: TipoPunto;
  latitud: number;
  longitud: number;
  distanciaMetros: number;
  placeId: string | null;
  direccion: string | null;
  operador: string | null;
  horario: string | null;
  materialesAceptados: string[] | null;
  capacidad: number | null;
  techado: boolean | null;
  gratuito: boolean | null;
  acceso: string | null;
}

export interface PuntosSostenibles {
  latitud: number;
  longitud: number;
  radioMetros: number;
  tipo: TipoPunto;
  puntos: PuntoSostenible[];
  fuente: string | null;
  atribucion: string | null;
  advertencia: string | null;
}
