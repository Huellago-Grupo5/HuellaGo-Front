import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { AvanceReto, Reto, RetoColectivo, RetoParticipacion } from '../../models/reto.model';

@Component({ selector: 'app-challenge-detail', standalone: false, templateUrl: './challenge-detail.html', styleUrl: './challenge-detail.css' })
export class ChallengeDetail implements OnChanges {
  @Input() reto: Reto | null = null;
  @Input() colectivo: RetoColectivo | null = null;
  @Input() participation: RetoParticipacion | null = null;
  @Input() progressHistory: AvanceReto[] = [];
  @Input() historyLoading = false;
  @Input() historyError = '';
  @Input() busy = false;
  @Output() close = new EventEmitter<void>();
  @Output() accept = new EventEmitter<Reto>();
  @Output() join = new EventEmitter<RetoColectivo>();
  @Output() saveProgress = new EventEmitter<{ participation: RetoParticipacion; quantity: number; collective: boolean }>();
  @Output() complete = new EventEmitter<void>();
  @Output() retryHistory = new EventEmitter<void>();
  quantityDraft: number | null = null;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['participation']) this.quantityDraft = null;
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
  progressPercent(value: number | null | undefined): number { return Math.max(0, Math.min(100, Number(value) || 0)); }
  target(): number | null {
    const value = Number(this.colectivo?.metaCantidad ?? this.reto?.metaCantidad ?? this.participation?.reto?.metaCantidad);
    return Number.isFinite(value) && value > 0 ? value : null;
  }
  accumulated(): number { return Number(this.participation?.cantidadAcumulada) || 0; }
  remaining(): number | null { const target = this.target(); return target === null ? null : Math.max(0, target - this.accumulated()); }
  unit(): string { return this.colectivo?.unidadMedida ?? this.reto?.unidadMedida ?? this.participation?.reto?.unidadMedida ?? ''; }
  canComplete(): boolean { return this.remaining() === 0 && this.progressPercent(this.participation?.progreso) >= 100; }
  validQuantity(): boolean {
    const value = this.quantityDraft;
    const remaining = this.remaining();
    return value !== null && Number.isFinite(value) && value > 0 && Math.abs(value * 1000 - Math.round(value * 1000)) < 1e-7
      && remaining !== null && remaining > 0 && value <= remaining;
  }
  save(): void {
    if (!this.participation || !this.validQuantity() || this.quantityDraft === null) return;
    const remaining = this.remaining();
    if (remaining == null || this.quantityDraft > remaining) return;
    this.saveProgress.emit({ participation: this.participation, quantity: this.quantityDraft, collective: !!this.colectivo });
  }
}
