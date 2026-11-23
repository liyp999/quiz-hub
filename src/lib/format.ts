// EXPORTS: formatTime
export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const m = Math.floor(total / 60);
  const s = `${total % 60}`.padStart(2, '0');
  return `${m}:${s}`;
}
