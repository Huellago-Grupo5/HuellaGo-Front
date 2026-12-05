import { Injectable } from '@angular/core';
import { HttpClient, HttpResponse } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';

export interface InstitutionLink { id: number; nombre: string; tipo: 'EMPRESA' | 'UNIVERSIDAD'; rol: string; grupo: string | null; estado?: 'ACTIVA' | 'INACTIVA'; fechaAfiliacion?: string | null; siglas?: string | null; }
export interface University { id: number; nombre: string; pais: string; siglas?: string | null; }
export interface UniversityRanking { universidadId: number; ecoPuntos: number; posicion: number | null; totalUniversidades: number; }
export interface UniversityRankingRow { posicion: number; universidadId: number; nombre: string; siglas: string | null; estudiantes: number; ecoPuntos: number; }
export interface UniversityRequest { nombre: string; pais: string; sitioWeb: string; }
export interface InstitutionCreate { tipo: 'EMPRESA' | 'UNIVERSIDAD'; nombre: string; pais: string; identificadorFiscal: string; correoContacto: string; }
export interface InstitutionalCampaignDraft { nombre: string; objetivo: string; fechaInicio: string; fechaFin: string; metaCantidad: number; unidadMedida: string; }
interface InstitutionRegistrationResponse { id: number; nombre: string; tipo: 'EMPRESA' | 'UNIVERSIDAD'; rol: string; }
export interface InstitutionalDashboard { institucion?: { id: number; nombre: string }; resumen?: { totalCampanas: number; activas: number; finalizadas: number; usuariosParticipantesUnicos: number; progresoGeneralPonderado: number | null }; huellaPromedio?: { miembrosConsiderados: number; promedioKgCo2eSemanal: number | null; unidad: string; estado: string }; }
export interface InstitutionalRanking { participantes: { posicion: number; nombreVisible: string; ecoPuntos: number; nivel: number }[]; miPosicion: number | null; mensaje: string | null; }
export interface InstitutionalCampaign { id: number; institucionId: number; nombre: string; objetivo: string; fechaInicio: string; fechaFin: string; duracionDias: number; estado: string; publicada: boolean; seguimiento: { retoId: number; participantes: number; progresoColectivo: number; estado: string; metaCantidad: number; unidadMedida: string } | null; }
export interface InstitutionalGroup { id: number; institucionId: number; tipo: 'EQUIPO' | 'FACULTAD'; nombre: string; }
export interface InstitutionalGroupRanking { institucionId: number; grupos: Array<{ posicion: number; grupoId: number; tipo: 'EQUIPO' | 'FACULTAD'; nombre: string; ecoPuntos: number; participantesVisibles: number }>; mensaje: string; }
export interface InstitutionalInvite { codigo: string; institucionId: number; venceEl: string; }
export interface InstitutionalImpact { miembrosConDosCalculosCompletos: number; miembrosIncluidos: number; variacionAbsolutaKgCo2eSemanal: number | null; variacionPorcentual: number | null; estado: string; limitaciones: string; huellaInicialKgCo2eSemanal: number | null; huellaFinalKgCo2eSemanal: number | null; }

@Injectable({ providedIn: 'root' })
export class InstitutionsService {
  private readonly base = `${environment.apiUrl}/instituciones`;
  constructor(private readonly http: HttpClient) {}
  mine(): Observable<InstitutionLink[]> { return this.http.get<InstitutionLink[]>(`${this.base}/me`); }
  universities(query = ''): Observable<University[]> { return this.http.get<University[]>(`${this.base}/universidades`, { params: { q: query } }); }
  joinUniversity(id: number): Observable<InstitutionLink> { return this.http.post<InstitutionLink>(`${this.base}/universidades/${id}/unirse`, {}); }
  universityRankings(): Observable<UniversityRankingRow[]> { return this.http.get<UniversityRankingRow[]>(`${this.base}/universidades/ranking`); }
  universityRanking(id: number): Observable<UniversityRanking> { return this.http.get<UniversityRanking>(`${this.base}/universidades/${id}/ranking`); }
  sendUniversityCode(id: number, correo: string): Observable<void> { return this.http.post<void>(`${this.base}/universidades/${id}/codigo`, { correo }); }
  affiliateUniversity(id: number, correo: string, codigo: string): Observable<unknown> { return this.http.post(`${this.base}/universidades/${id}/afiliar`, { correo, codigo }); }
  requestUniversity(dto: UniversityRequest): Observable<{ id: number; estado: string }> { return this.http.post<{ id: number; estado: string }>(`${this.base}/universidades/solicitudes`, dto); }
  create(dto: InstitutionCreate): Observable<InstitutionLink> {
    return this.http.post<InstitutionRegistrationResponse>(this.base, dto).pipe(
      map(({ id, nombre, tipo, rol }) => ({ id, nombre, tipo, rol, grupo: null })),
    );
  }
  dashboard(id: number): Observable<InstitutionalDashboard> { return this.http.get<InstitutionalDashboard>(`${this.base}/${id}/dashboard`); }
  impact(id: number): Observable<InstitutionalImpact> { return this.http.get<InstitutionalImpact>(`${this.base}/${id}/impacto-colectivo`); }
  ranking(id: number): Observable<InstitutionalRanking> { return this.http.get<InstitutionalRanking>(`${this.base}/${id}/ranking`); }
  campaigns(id: number): Observable<InstitutionalCampaign[]> { return this.http.get<InstitutionalCampaign[]>(`${this.base}/${id}/campanas`); }
  createCampaign(id: number, dto: InstitutionalCampaignDraft): Observable<unknown> { return this.http.post(`${this.base}/${id}/campanas`, dto); }
  joinCampaign(id: number): Observable<unknown> { return this.http.post(`${environment.apiUrl}/retos/colectivos/${id}/unirse`, null); }
  report(id: number): Observable<unknown> { return this.http.get(`${this.base}/${id}/reportes/desempeno-ambiental`); }
  downloadReport(id: number): Observable<HttpResponse<Blob>> { return this.http.get(`${this.base}/${id}/reportes/desempeno-ambiental/descargar`, { observe: 'response', responseType: 'blob' }); }
  groups(id: number): Observable<InstitutionalGroup[]> { return this.http.get<InstitutionalGroup[]>(`${this.base}/${id}/grupos`); }
  groupRanking(id: number): Observable<InstitutionalGroupRanking> { return this.http.get<InstitutionalGroupRanking>(`${this.base}/${id}/ranking-grupos`); }
  createGroup(id: number, dto: Pick<InstitutionalGroup, 'tipo' | 'nombre'>): Observable<InstitutionalGroup> { return this.http.post<InstitutionalGroup>(`${this.base}/${id}/grupos`, dto); }
  createInvite(id: number): Observable<InstitutionalInvite> { return this.http.post<InstitutionalInvite>(`${this.base}/${id}/invitaciones`, {}); }
  redeemInvite(codigo: string): Observable<{ usuarioId: number; institucionId: number; grupoId: number | null }> { return this.http.post<{ usuarioId: number; institucionId: number; grupoId: number | null }>(`${this.base}/afiliaciones`, { codigo }); }
}
