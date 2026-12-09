import type { ApprovalsApi } from './client';
import { QuoteChangedError } from './client';
import type {
  ApprovalTab, DecisionResponse, DetailResponse, ListApprovalsResponse,
} from '@/types';
import { CODE_QUOTE_CHANGED } from '@/types';

/**
 * Real HTTP transport. Activated when VITE_APPROVALS_API_BASE is set.
 *
 * Contract assumed from the backend ticket (对接点):
 *   GET  {base}/sales/approvals?tab=pending|initiated|processed
 *   GET  {base}/sales/approvals/{id}
 *   POST {base}/sales/approvals/{id}/approve   { comment }
 *   POST {base}/sales/approvals/{id}/reject    { comment }
 *   POST {base}/sales/approvals/{id}/withdraw
 *
 * Any 409 whose body carries code=QUOTE_CHANGED_SINCE_SUBMIT surfaces as a
 * QuoteChangedError; other non-2xx responses throw with the server message.
 */
export class HttpTransport implements ApprovalsApi {
  constructor(private base: string, private fetchImpl: typeof fetch = fetch) {}

  simulateQuoteChanged(): void {
    // Not applicable on the real backend: the server decides.
  }

  private async json<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await this.fetchImpl(this.base.replace(/\/$/, '') + path, {
      headers: { 'Content-Type': 'application/json' },
      ...init,
    });
    const text = await res.text();
    const body = text ? JSON.parse(text) : {};
    if (res.status === 409 && body && body.code === CODE_QUOTE_CHANGED) {
      throw new QuoteChangedError(String(body.approval_id ?? ''), body.message);
    }
    if (!res.ok) throw new Error(body.message || 'HTTP ' + res.status);
    return body as T;
  }

  async getServerNow(): Promise<number> {
    return Date.now();
  }

  list(tab: ApprovalTab): Promise<ListApprovalsResponse> {
    return this.json<ListApprovalsResponse>('/sales/approvals?tab=' + tab);
  }

  getDetail(id: string): Promise<DetailResponse> {
    return this.json<DetailResponse>('/sales/approvals/' + encodeURIComponent(id));
  }

  approve(id: string, comment: string): Promise<DecisionResponse> {
    return this.json<DecisionResponse>('/sales/approvals/' + encodeURIComponent(id) + '/approve', {
      method: 'POST', body: JSON.stringify({ comment }),
    });
  }

  reject(id: string, comment: string): Promise<DecisionResponse> {
    return this.json<DecisionResponse>('/sales/approvals/' + encodeURIComponent(id) + '/reject', {
      method: 'POST', body: JSON.stringify({ comment }),
    });
  }

  withdraw(id: string): Promise<DecisionResponse> {
    return this.json<DecisionResponse>('/sales/approvals/' + encodeURIComponent(id) + '/withdraw', {
      method: 'POST', body: '{}',
    });
  }
}
