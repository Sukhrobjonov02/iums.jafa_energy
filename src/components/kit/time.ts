/** "5 daqiqa oldin", Uzbek relative age for freshness labels. */
export function agoUz(timestamp?: string | null): string {
  if (!timestamp) return "ma'lumot yo'q";
  const t = new Date(timestamp).getTime();
  if (!Number.isFinite(t)) return "noma'lum";
  const minutes = Math.max(0, Math.round((Date.now() - t) / 60000));
  if (minutes < 1) return 'hozirgina';
  if (minutes < 60) return `${minutes} daqiqa oldin`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} soat oldin`;
  return `${Math.floor(hours / 24)} kun oldin`;
}
