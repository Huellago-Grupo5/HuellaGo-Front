import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { catchError, finalize, forkJoin, of, timeout } from 'rxjs';
import { DashboardSummary } from '../../models/onboarding.model';
import { Reto, RetoColectivo, RetoParticipacion } from '../../models/reto.model';
import { OnboardingService } from '../../services/onboarding.service';
import { RetosService } from '../../services/retos.service';

type RetosTab = 'disponible' | 'activo' | 'completado' | 'colectivos';

interface CompletedInSession {
  reto: Reto | null;
  participacion: RetoParticipacion;
}

@Component({
  selector: 'app-challenges',
  standalone: false,
  templateUrl: './challenges.html',
  styleUrl: './challenges.css',
})
export class Challenges implements OnInit {
  private readonly cdr = inject(ChangeDetectorRef);
  tab: RetosTab = 'disponible';
  retos: Reto[] = [];
  participaciones: RetoParticipacion[] = [];
  colectivos: RetoColectivo[] = [];
  completedRetos: CompletedInSession[] = [];
  summary: DashboardSummary | null = null;
  loading = true;
  availableError = '';
  activeError = '';
  collectiveError = '';
  notice = '';
  errorMessage = '';
  search = '';
  easyFirst = true;
  busy = false;
  selectedReto: Reto | null = null;
  selectedCollective: RetoColectivo | null = null;
  selectedParticipation: RetoParticipacion | null = null;

  constructor(private readonly api: RetosService, private readonly onboarding: OnboardingService) {}

  ngOnInit(): void { this.loadData(); }

  loadData(): void {
    this.loading = true;
    this.availableError = '';
    this.activeError = '';
    this.collectiveError = '';
    const available$ = this.api.listAvailable().pipe(timeout({ first: 20000 }), catchError((error: unknown) => {
      this.availableError = this.api.errorMessage(error, 'No se pudieron cargar los retos disponibles.');
      return of([] as Reto[]);
    }));
    const active$ = this.api.listActive().pipe(timeout({ first: 20000 }), catchError((error: unknown) => {
      this.activeError = this.api.errorMessage(error, 'No se pudieron cargar tus retos activos.');
      return of([] as RetoParticipacion[]);
    }));
    const collective$ = this.api.listCollective().pipe(timeout({ first: 20000 }), catchError((error: unknown) => {
      this.collectiveError = this.api.errorMessage(error, 'No se pudieron cargar los retos colectivos.');
      return of([] as RetoColectivo[]);
    }));
    const personal$ = this.api.listAvailable('PERSONALIZADO').pipe(timeout({ first: 20000 }), catchError(() => of([] as Reto[])));
    const summary$ = this.onboarding.getDashboard().pipe(timeout({ first: 20000 }), catchError(() => of(null)));
    forkJoin({ retos: available$, personal: personal$, participaciones: active$, colectivos: collective$, summary: summary$ }).pipe(finalize(() => {
      this.loading = false;
      this.cdr.markForCheck();
    })).subscribe(({ retos, personal, participaciones, colectivos, summary }) => {
      this.retos = [...new Map([...retos, ...personal].map((reto) => [reto.id, reto])).values()];
      this.participaciones = participaciones;
      this.colectivos = colectivos;
      this.summary = summary;
      this.cdr.markForCheck();
    });
  }

  setTab(tab: RetosTab): void {
    this.tab = tab;
    if (tab === 'colectivos') this.search = '';
    this.notice = '';
    this.errorMessage = '';
    this.closeDetails();
  }

  toggleSort(): void { this.easyFirst = !this.easyFirst; }

  get availableRetos(): Reto[] {
    const activeIds = new Set(this.participaciones.map((item) => item.retoId));
    const completedIds = new Set(this.completedRetos.map((item) => item.participacion.retoId));
    return this.sortRetos(this.retos.filter((reto) => !activeIds.has(reto.id) && !completedIds.has(reto.id)
      && this.matchesSearch(reto.titulo, reto.descripcion)));
  }

  get activeIndividuals(): Array<{ reto: Reto; participacion: RetoParticipacion }> {
    const items = this.participaciones.flatMap((participacion) => {
      const reto = this.retos.find((item) => item.id === participacion.retoId);
      return reto && participacion.estado.toLowerCase() === 'activo' && this.matchesSearch(reto.titulo, reto.descripcion)
        ? [{ reto, participacion }] : [];
    });
    return items.sort((a, b) => this.compareDifficulty(a.reto, b.reto));
  }

  get activeCollectives(): Array<{ reto: RetoColectivo; participacion: RetoParticipacion }> {
    return this.participaciones.flatMap((participacion) => {
      const reto = this.colectivos.find((item) => item.retoId === participacion.retoId);
      return reto && participacion.estado.toLowerCase() === 'activo' && this.matchesSearch(reto.titulo, '')
        ? [{ reto, participacion }] : [];
    });
  }

  get unlinkedActiveCount(): number {
    return this.unlinkedActive.length;
  }

  get unlinkedActive(): RetoParticipacion[] {
    return this.participaciones.filter((item) => item.estado.toLowerCase() === 'activo'
      && !this.retos.some((reto) => reto.id === item.retoId)
      && !this.colectivos.some((reto) => reto.retoId === item.retoId));
  }

  get visibleCollectives(): RetoColectivo[] {
    return this.sortCollectives(this.colectivos.filter((reto) => this.matchesSearch(reto.titulo, '')));
  }

  difficultyClass(value: string | null): string {
    const difficulty = (value ?? '').toLocaleLowerCase('es');
    if (difficulty.includes('facil') || difficulty.includes('fácil')) return 'easy';
    if (difficulty.includes('medio') || difficulty.includes('moderado')) return 'medium';
    if (difficulty.includes('dificil') || difficulty.includes('difícil')) return 'hard';
    return 'unknown';
  }

  difficultyLabel(value: string | null): string { return value?.trim() || 'Sin clasificar'; }

  retoImage(reto: Reto): string {
    const text = `${reto.titulo} ${reto.categoriaNombre ?? ''}`.toLocaleLowerCase('es');
    if (/bicic|transporte|movilidad|auto|bus/.test(text)) return 'assets/images/usarbicicleta.png';
    if (/plastic|residuo|recicl|basura/.test(text)) return 'assets/images/menosplastico.png';
    if (/ducha|agua|energia/.test(text)) return 'assets/images/ducha.png';
    if (/aliment|comida|local/.test(text)) return 'assets/images/alimentacion.png';
    if (/arbol|árbol|planta|naturaleza/.test(text)) return 'assets/images/plantar.png';
    if (/papel|oficina/.test(text)) return 'assets/images/oficina.png';
    return 'assets/images/hojascarlos.png';
  }

  retoDuration(reto: Reto): string {
    if (!reto.fechaInicio || !reto.fechaFin) return 'Periodo según disponibilidad';
    const start = new Date(`${reto.fechaInicio}T00:00:00`);
    const end = new Date(`${reto.fechaFin}T00:00:00`);
    const days = Math.floor((end.getTime() - start.getTime()) / 86400000) + 1;
    return days > 0 ? `${days} ${days === 1 ? 'día' : 'días'}` : 'Fechas no disponibles';
  }

  progressPercent(value: number | null | undefined): number {
    return Math.max(0, Math.min(100, Number(value) || 0));
  }

  openReto(reto: Reto, participation: RetoParticipacion | null = null): void {
    this.selectedReto = reto;
    this.selectedCollective = null;
    this.selectedParticipation = participation;
    this.errorMessage = '';
  }

  openCollective(reto: RetoColectivo, participation: RetoParticipacion | null = null): void {
    this.selectedCollective = reto;
    this.selectedReto = null;
    this.selectedParticipation = participation;
    this.errorMessage = '';
  }

  openUnlinked(participation: RetoParticipacion): void {
    this.selectedReto = null;
    this.selectedCollective = null;
    this.selectedParticipation = participation;
    this.errorMessage = '';
  }

  closeDetails(): void {
    this.selectedReto = null;
    this.selectedCollective = null;
    this.selectedParticipation = null;
  }

  acceptReto(reto: Reto): void {
    this.runAction(this.api.accept(reto.id), 'No se pudo aceptar el reto.', (participation) => {
      this.notice = `Te uniste a “${reto.titulo}”.`;
      this.closeDetails();
      this.loadData();
    });
  }

  joinCollective(reto: RetoColectivo): void {
    this.runAction(this.api.joinCollective(reto.retoId), 'No se pudo unir al reto colectivo.', (participation) => {
      this.notice = `Te uniste al reto colectivo “${reto.titulo}”.`;
      this.closeDetails();
      this.loadData();
    });
  }

  updateProgress(requestData: { participation: RetoParticipacion; progress: number; collective: boolean }): void {
    const { participation, progress, collective } = requestData;
    if (!Number.isFinite(progress) || progress < 0 || progress > 100) {
      this.errorMessage = 'El progreso debe estar entre 0 y 100.';
      return;
    }
    const request = collective
      ? this.api.recordCollectiveProgress(participation.id, progress)
      : this.api.recordProgress(participation.id, progress);
    this.runAction(request, 'No se pudo actualizar el progreso.', (updated) => {
      this.selectedParticipation = updated;
      this.replaceParticipation(updated);
      this.notice = 'Tu progreso se guardó.';
    });
  }

  completeReto(): void {
    if (this.selectedCollective || !this.selectedParticipation || this.progressPercent(this.selectedParticipation.progreso) < 100) return;
    const reto = this.selectedReto;
    this.runAction(this.api.complete(this.selectedParticipation.id), 'No se pudo completar el reto.', (participation) => {
      this.participaciones = this.participaciones.filter((item) => item.id !== participation.id);
      this.completedRetos = [{ reto, participacion: participation }, ...this.completedRetos];
      this.closeDetails();
      const points = reto?.puntosRecompensa;
      this.notice = points != null && points > 0 ? `¡Reto completado! Ganaste ${points} EcoPuntos.` : '¡Reto completado!';
      this.loadData();
    });
  }

  private runAction<T extends RetoParticipacion>(request: import('rxjs').Observable<T>, fallback: string, success: (value: T) => void): void {
    this.busy = true;
    this.errorMessage = '';
    this.notice = '';
    request.pipe(timeout({ first: 20000 }), finalize(() => {
      this.busy = false;
      this.cdr.markForCheck();
    })).subscribe({
      next: success,
      error: (error: unknown) => {
        this.errorMessage = this.api.errorMessage(error, fallback);
        this.cdr.markForCheck();
      },
    });
  }

  private replaceParticipation(updated: RetoParticipacion): void {
    this.participaciones = this.participaciones.map((item) => item.id === updated.id ? updated : item);
  }

  private matchesSearch(title: string, description: string): boolean {
    const term = this.search.trim().toLocaleLowerCase('es');
    return !term || `${title} ${description}`.toLocaleLowerCase('es').includes(term);
  }

  private sortRetos(values: Reto[]): Reto[] {
    return [...values].sort((a, b) => this.compareDifficulty(a, b));
  }

  private compareDifficulty(a: Reto, b: Reto): number {
    const order: Record<string, number> = { facil: 1, fácil: 1, medio: 2, moderado: 2, dificil: 3, difícil: 3 };
    const difference = (order[(a.dificultad ?? '').toLocaleLowerCase('es')] ?? 4)
      - (order[(b.dificultad ?? '').toLocaleLowerCase('es')] ?? 4);
    return this.easyFirst ? difference : -difference;
  }

  private sortCollectives(values: RetoColectivo[]): RetoColectivo[] {
    return [...values].sort((a, b) => a.titulo.localeCompare(b.titulo, 'es'));
  }
}
