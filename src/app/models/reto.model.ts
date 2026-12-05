export interface Reto {
  id: number;
  titulo: string;
  descripcion: string;
  puntosRecompensa: number | null;
  dificultad: string | null;
  fechaInicio: string | null;
  fechaFin: string | null;
  activo: boolean;
  categoriaId: number | null;
  categoriaNombre: string | null;
  clasificacion?: string | null;
  metaCantidad?: number | null;
  unidadMedida?: string | null;
}

export interface RetoParticipacion {
  id: number;
  usuarioId: number;
  retoId: number;
  estado: string;
  progreso: number;
  fechaAceptacion: string | null;
  fechaCompletado: string | null;
  cantidadAcumulada?: number | null;
  reto?: Reto | null;
  insigniasDesbloqueadas?: Array<{ id: number; nombre: string }>;
}

export interface AvanceReto {
  id: number;
  cantidad: number;
  registradoEn: string;
}

export interface RetoColectivo {
  retoId: number;
  titulo: string;
  fechaInicio: string | null;
  fechaFin: string | null;
  participantes: number;
  progresoColectivo: number;
  estado: string;
  fechaCierre: string | null;
  metaCantidad?: number | null;
  unidadMedida?: string | null;
}
