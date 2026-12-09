import type { ApprovalsApi } from './client';
import { HttpTransport } from './httpTransport';
import { MockTransport } from './mockTransport';

let singleton: ApprovalsApi | null = null;

/** Read a build-time env var without depending on @types/node. */
function env(name: string): string | undefined {
  try {
    const meta = import.meta as unknown as { env?: Record<string, string | undefined> };
    return meta.env?.[name];
  } catch {
    return undefined;
  }
}

/**
 * Resolve the approvals API:
 *   - VITE_APPROVALS_API_BASE set -> real HTTP backend (接口就绪时)
 *   - otherwise                  -> MockTransport (接口未就绪时用 mock)
 *
 * A fixed clock can be injected with VITE_APPROVALS_NOW_MS (epoch ms) or by
 * calling setApprovalsApi() in tests and in the screenshot harness.
 */
export function createApprovalsApi(): ApprovalsApi {
  const base = env('VITE_APPROVALS_API_BASE');
  if (base && base.trim().length > 0) return new HttpTransport(base);
  const nowRaw = env('VITE_APPROVALS_NOW_MS');
  const now = nowRaw ? Number(nowRaw) : Date.now();
  return new MockTransport({ now: Number.isFinite(now) ? now : Date.now() });
}

export function getApprovalsApi(): ApprovalsApi {
  if (!singleton) {
    singleton = createApprovalsApi();
    // Dev/screenshot harness hook: lets scripts/capture-screenshots.py force a
    // 409 on a given approval to prove the notice + auto re-fetch visually.
    // It exposes only the mock handle, never credentials.
    if (typeof window !== 'undefined' && singleton instanceof MockTransport) {
      (window as unknown as Record<string, unknown>).__approvalsMock = singleton;
    }
  }
  return singleton;
}

export function setApprovalsApi(api: ApprovalsApi | null): void {
  singleton = api;
}

export * from './client';
export { MockTransport } from './mockTransport';
export { HttpTransport } from './httpTransport';
