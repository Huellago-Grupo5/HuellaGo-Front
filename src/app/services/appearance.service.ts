import { Injectable } from '@angular/core';
import { VisualPreferences } from '../models/profile-notification.model';

const APPEARANCE_KEY = 'huellago.appearance';

@Injectable({ providedIn: 'root' })
export class AppearanceService {
  private value: VisualPreferences = { tema: 'claro', unidades: 'metric' };
  get preferences(): VisualPreferences { return this.value; }

  load(): void {
    try {
      const stored = localStorage.getItem(APPEARANCE_KEY);
      if (!stored) return;
      const candidate = JSON.parse(stored) as Partial<VisualPreferences>;
      if ((candidate.tema === 'claro' || candidate.tema === 'oscuro')
        && (candidate.unidades === 'metric' || candidate.unidades === 'imperial')) this.apply(candidate as VisualPreferences);
    } catch { /* Use the in-memory defaults when browser storage is unavailable. */ }
  }

  save(preferences: VisualPreferences): boolean {
    this.apply(preferences);
    try { localStorage.setItem(APPEARANCE_KEY, JSON.stringify(preferences)); return true; }
    catch { return false; }
  }

  apply(preferences: VisualPreferences): void {
    this.value = { ...preferences };
    if (typeof document !== 'undefined') document.documentElement.dataset['theme'] = preferences.tema;
  }

  toDisplay(value: number, unit: string): number {
    if (this.value.unidades !== 'imperial') return value;
    if (/^kg\b/i.test(unit)) return value * 2.2046226218;
    if (/^km\b/i.test(unit)) return value * 0.6213711922;
    return value;
  }

  toStorage(value: number, unit: string): number {
    if (this.value.unidades !== 'imperial') return value;
    if (/^kg\b/i.test(unit)) return value / 2.2046226218;
    if (/^km\b/i.test(unit)) return value / 0.6213711922;
    return value;
  }

  displayUnit(unit: string): string {
    if (this.value.unidades !== 'imperial') return unit;
    if (/^kg\b/i.test(unit)) return unit.replace(/^kg/i, 'lb');
    if (/^km\b/i.test(unit)) return unit.replace(/^km/i, 'mi');
    return unit;
  }

  format(value: number | null | undefined, unit: string): string {
    if (value == null || !Number.isFinite(Number(value))) return '—';
    const amount = this.toDisplay(Number(value), unit);
    const suffix = this.displayUnit(unit);
    return `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(amount)} ${suffix}`;
  }
}
