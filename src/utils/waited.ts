import type { ApprovalItem } from '@/types';

/**
 * Waiting-time bucket used by the approvals list.
 *
 * Thresholds (from the requirement snapshot):
 *   > 48h -> 'red'    (列表标红, AC1)
 *   > 24h and <= 48h -> 'orange'
 *   <= 24h -> 'normal'
 *
 * "超过 24 小时" / "超过 48 小时" are read as STRICTLY greater than, so
 * exactly 24h is normal and exactly 48h is orange.
 */

export type WaitLevel = 'red' | 'orange' | 'normal';

export const HOUR_MS = 60 * 60 * 1000;
export const ORANGE_AFTER_MS = 24 * HOUR_MS;
export const RED_AFTER_MS = 48 * HOUR_MS;

export function waitedMs(submittedAt: string, now: Date | number): number {
  const submitted = typeof submittedAt === 'number' ? submittedAt : Date.parse(submittedAt);
  const nowMs = typeof now === 'number' ? now : now.getTime();
  return nowMs - submitted;
}

export function waitLevel(waited: number): WaitLevel {
  if (waited > RED_AFTER_MS) return 'red';
  if (waited > ORANGE_AFTER_MS) return 'orange';
  return 'normal';
}

export function levelOf(item: ApprovalItem, now: Date | number): WaitLevel {
  return waitLevel(waitedMs(item.submitted_at, now));
}

/** Human readable "已等待时长": e.g. 3天5小时 / 7小时12分 / 12分 */
export function formatWaited(waited: number): string {
  const totalMinutes = Math.floor(waited / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes - days * 60 * 24) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return `${days}天${hours}小时`;
  if (hours > 0) return `${hours}小时${minutes}分`;
  return `${minutes}分`;
}

export function formatHoursLabel(waited: number): string {
  return (waited / HOUR_MS).toFixed(1) + 'h';
}
