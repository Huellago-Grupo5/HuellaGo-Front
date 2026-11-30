export function ambientLocale(language: string): string {
  if (language === 'pt-BR') return 'pt-BR';
  if (language === 'en') return 'en-US';
  return 'es-ES';
}

export function ambientNumber(value: number, language: string, maximumFractionDigits = 2): string {
  return new Intl.NumberFormat(ambientLocale(language), { maximumFractionDigits }).format(value);
}

export function ambientDistance(metres: number, language: string): string {
  if (metres < 1000) return `${ambientNumber(metres, language, 0)} m`;
  return `${ambientNumber(metres / 1000, language, 2)} km`;
}

export function ambientUtcDate(value: string, language: string): string {
  if (!/(?:Z|[+-]\d{2}:\d{2})$/i.test(value)) return value;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return value;
  return new Intl.DateTimeFormat(ambientLocale(language), {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
    hourCycle: 'h23', timeZone: 'UTC',
  }).format(date);
}
