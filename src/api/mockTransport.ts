import type { ApprovalsApi } from './client';
import { QuoteChangedError } from './client';
import type {
  ApprovalDetail, ApprovalTab, DecisionResponse, DetailResponse, ListApprovalsResponse,
} from '@/types';
import { buildSeed } from '@/mocks/seed';

interface MockItem extends ApprovalDetail {
  current_approver_name: string;
}

const DELAY_MS = 0;

function delay(ms: number) {
  return new Promise<void>((r) => setTimeout(r, ms));
}

export interface MockOptions {
  /** Fixed server clock in epoch ms (screenshots + tests). Defaults to Date.now(). */
  now?: number;
  /** Artificial latency per call, for tests that need to observe re-fetch. */
  delayMs?: number;
}

export class MockTransport implements ApprovalsApi {
  private items: MockItem[];
  private now: number;
  private delayMs: number;
  private pending409 = new Set<string>();
  /** Number of successful detail fetches per approval, for observability/tests. */
  readonly detailFetchCount: Record<string, number> = {};

  constructor(opts: MockOptions = {}) {
    this.now = opts.now ?? Date.now();
    this.delayMs = opts.delayMs ?? DELAY_MS;
    this.items = buildSeed({ now: this.now }) as unknown as MockItem[];
  }

  simulateQuoteChanged(approvalId: string) {
    this.pending409.add(approvalId);
  }

  async getServerNow(): Promise<number> {
    await delay(this.delayMs);
    return this.now;
  }

  private sorted(items: MockItem[]) {
    return [...items].sort((a, b) => Date.parse(b.submitted_at) - Date.parse(a.submitted_at));
  }

  async list(tab: ApprovalTab): Promise<ListApprovalsResponse> {
    await delay(this.delayMs);
    let items: MockItem[];
    if (tab === 'pending') {
      // Pending items where the CURRENT user is the next pending approver.
      items = this.items.filter(
        (it) =>
          it.status === 'pending' &&
          it.chain.some((s) => s.action === 'pending' && s.approver_name === it.current_approver_name),
      );
    } else if (tab === 'initiated') {
      items = this.items.filter((it) => it.submitter_id === 'usr-0001' && it.status !== 'withdrawn');
    } else {
      items = this.items.filter((it) => it.status === 'approved' || it.status === 'rejected');
    }
    const sorted = this.sorted(items);
    return { success: true, items: sorted as unknown as any[], total: sorted.length, server_now: new Date(this.now).toISOString() };
  }

  async getDetail(approvalId: string): Promise<DetailResponse> {
    await delay(this.delayMs);
    if (this.pending409.has(approvalId)) {
      this.pending409.delete(approvalId);
      throw new QuoteChangedError(approvalId);
    }
    const found = this.items.find((it) => it.id === approvalId);
    if (!found) throw new Error('APPROVAL_NOT_FOUND');
    this.detailFetchCount[approvalId] = (this.detailFetchCount[approvalId] ?? 0) + 1;
    return { success: true, data: found as unknown as any, server_now: new Date(this.now).toISOString() };
  }

  private act(approvalId: string, action: 'approved' | 'rejected' | 'withdrawn', comment: string): DecisionResponse {
    const idx = this.items.findIndex((it) => it.id === approvalId);
    if (idx < 0) return { success: false, code: 'APPROVAL_NOT_FOUND', message: '审批不存在' };
    const item = this.items[idx];
    const actedAt = new Date(Date.now()).toISOString();
    const chain = item.chain.map((s) => {
      if (s.action !== 'pending') return s;
      if (s.approver_name !== item.current_approver_name && action !== 'withdrawn') return s;
      if (action === 'withdrawn') return { ...s, action: 'pending' as const };
      return {
        ...s,
        action: action === 'approved' ? ('approved' as const) : ('rejected' as const),
        comment: comment || null,
        acted_at: actedAt,
      };
    });
    let status: MockItem['status'] = item.status;
    if (action === 'withdrawn') status = 'withdrawn';
    else if (action === 'approved') {
      const anyPending = chain.some((s) => s.action === 'pending');
      status = anyPending ? 'pending' : 'approved';
    } else status = 'rejected';
    this.items[idx] = { ...item, chain, status, updated_at: actedAt };
    if (action === 'approved') this.pending409.delete(approvalId);
    return { success: true, data: { approval_id: approvalId, status, acted_at: actedAt } };
  }

  async approve(approvalId: string, comment: string): Promise<DecisionResponse> {
    await delay(this.delayMs);
    if (this.pending409.has(approvalId)) {
      this.pending409.delete(approvalId);
      throw new QuoteChangedError(approvalId);
    }
    return this.act(approvalId, 'approved', comment);
  }

  async reject(approvalId: string, comment: string): Promise<DecisionResponse> {
    await delay(this.delayMs);
    if (this.pending409.has(approvalId)) {
      this.pending409.delete(approvalId);
      throw new QuoteChangedError(approvalId);
    }
    return this.act(approvalId, 'rejected', comment);
  }

  async withdraw(approvalId: string): Promise<DecisionResponse> {
    await delay(this.delayMs);
    return this.act(approvalId, 'withdrawn', '');
  }
}
