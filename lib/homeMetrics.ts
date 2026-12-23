// Pure Home metrics so percentage formatting is unit-tested (Home itself is
// not Node-testable).

export function progressPercent(studied: number, total: number): number {
  if (!Number.isFinite(studied) || !Number.isFinite(total) || total <= 0) return 0;
  const pct = (Math.max(0, studied) / total) * 100;
  return Math.max(0, Math.min(100, Math.round(pct * 10) / 10));
}

/** `12%` normally, `0.4%` for tiny progress; `0%` when the catalogue is empty. */
export function formatProgressPercent(studied: number, total: number): string {
  const pct = progressPercent(studied, total);
  if (pct > 0 && pct < 10) return `${pct.toFixed(1)}%`;
  return `${Math.round(pct)}%`;
}

export function progressLabel(studied: number, total: number): string {
  if (!(total > 0)) return 'Chapters load with the study content';
  return `${Math.max(0, studied)} of ${total} chapters studied (${formatProgressPercent(studied, total)})`;
}
