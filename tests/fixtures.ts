import { MockTransport } from '@/api/mockTransport';
import { setApprovalsApi } from '@/api';

/** Fixed server clock used by every test: 2026-10-20T02:00:00Z. */
export const NOW_MS = Date.UTC(2026, 9, 20, 2, 0, 0);

export function installMock(opts: { delayMs?: number } = {}) {
  const api = new MockTransport({ now: NOW_MS, delayMs: opts.delayMs ?? 0 });
  setApprovalsApi(api);
  return api;
}

export function installMockRaw() {
  return new MockTransport({ now: NOW_MS });
}
