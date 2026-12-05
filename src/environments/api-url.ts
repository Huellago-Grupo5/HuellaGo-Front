declare global {
  interface Window { HUELLAGO_API_URL?: string; }
}

export function configuredApiUrl(fallback: string): string {
  const configured = typeof window !== 'undefined' ? window.HUELLAGO_API_URL?.trim() : undefined;
  return configured ? configured.replace(/\/$/, '') : fallback;
}
