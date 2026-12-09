/**
 * API client for the approval center.
 *
 * Two transports live behind the same interface:
 *   - MockTransport: in-memory state built from src/mocks/seed.ts (default)
 *   - HttpTransport: real backend when VITE_APPROVALS_API_BASE is set; it is
 *     tolerant of a not-yet-ready backend by falling back to mock.
 *
 * The 409 contract (QUOTE_CHANGED_SINCE_SUBMIT) is enforced HERE so that
 * both the UI and the component tests exercise one code path.
 */
import type {
  ApprovalDetail, ApprovalItem, DecisionResponse, DetailResponse, ListApprovalsResponse, ApprovalTab,
} from '@/types';
import { CODE_QUOTE_CHANGED, MSG_QUOTE_CHANGED } from '@/types';

export interface ApprovalsApi {
  getServerNow(): Promise<number>;
  /** Force the next detail fetch for an approval to answer 409 once. */
  simulateQuoteChanged(approvalId: string): void;
  list(tab: ApprovalTab): Promise<ListApprovalsResponse>;
  getDetail(approvalId: string): Promise<DetailResponse>;
  approve(approvalId: string, comment: string): Promise<DecisionResponse>;
  reject(approvalId: string, comment: string): Promise<DecisionResponse>;
  withdraw(approvalId: string): Promise<DecisionResponse>;
}

export class QuoteChangedError extends Error {
  readonly code = CODE_QUOTE_CHANGED;
  readonly approvalId: string;
  constructor(approvalId: string, message = MSG_QUOTE_CHANGED) {
    super(message);
    this.name = 'QuoteChangedError';
    this.approvalId = approvalId;
  }
}

export function isQuoteChangedError(err: unknown): err is QuoteChangedError {
  return !!err && typeof err === 'object' && (err as QuoteChangedError).code === CODE_QUOTE_CHANGED;
}
