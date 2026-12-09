/** Money helpers. All money is integer 分 (cents). */

export function formatCents(cents: number): string {
  const negative = cents < 0;
  const abs = Math.abs(Math.round(cents));
  const yuan = Math.floor(abs / 100);
  const fen = abs % 100;
  const yuanStr = yuan.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (negative ? '-' : '') + '¥' + yuanStr + '.' + fen.toString().padStart(2, '0');
}

export function formatYuan(cents: number): string {
  const abs = Math.abs(Math.round(cents));
  const yuan = Math.floor(abs / 100);
  const fen = abs % 100;
  return (cents < 0 ? '-' : '') + yuan + (fen ? '.' + fen.toString().padStart(2, '0') : '');
}

/** basis points -> "12.50%" */
export function formatBps(bps: number): string {
  const sign = bps < 0 ? '-' : '';
  const abs = Math.abs(Math.round(bps));
  return sign + (abs / 100).toFixed(2) + '%';
}

/** signed bps delta -> "+0.50pp" style */
export function formatBpsDelta(bps: number): string {
  const sign = bps > 0 ? '+' : '';
  return sign + (bps / 100).toFixed(2) + 'pp';
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  const p = (n: number) => n.toString().padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
