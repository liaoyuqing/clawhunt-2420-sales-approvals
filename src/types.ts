/**
 * Domain types for the quotation approval center (S3-SALES-032).
 *
 * Money rule (unified engineering convention): every monetary field is an
 * INTEGER number of "分" (cents). Nothing here stores floats for money.
 * Every business entity carries id / org_id / site_id / created_at /
 * created_by / updated_at / deleted_at (soft delete).
 */

export type ApprovalTab = 'pending' | 'initiated' | 'processed';

export type ApprovalDecision = 'approved' | 'rejected' | 'withdrawn';

/** One business entity base shape shared by all records in this module. */
export interface EntityBase {
  id: string;
  org_id: string;
  site_id: string;
  created_at: string; // ISO-8601 UTC
  created_by: string;
  updated_at: string;
  deleted_at: string | null;
}

/** Quote tier (档位). */
export type QuoteTier = 'A' | 'B' | 'C';

/** Per-line, three-step price comparison: standard -> rule -> deal. */
export interface QuoteLine {
  id: string;
  sku_name: string;
  unit: string;
  qty: number;
  /** 标准月租（分/月），来自公开价目表。 */
  standard_monthly_cents: number;
  /** 规则月租（分/月），规则引擎按档位+让利率算出。 */
  rule_monthly_cents: number;
  /** 成交月租（分/月），业务员在规则月租基础上再让利后的价格。 */
  deal_monthly_cents: number;
}

/** Quote snapshot as submitted (the thing being approved). */
export interface Quote {
  id: string;
  quote_no: string;
  version: number;
  tier: QuoteTier;
  /** 让利率，单位万分之几 (basis points, integer). 1250 = 12.50% */
  discount_bps: number;
  contract_total_cents: number;
  first_year_cents: number;
  contract_months: number;
  rule_version: string;
  lines: QuoteLine[];
}

/** Routing explanation: why this approval went where it went. */
export interface RouteInfo {
  rule_id: string;
  rule_version: string;
  summary: string;
  matched_conditions: string[];
  escalated_reason?: string;
}

export type StepAction = 'submitted' | 'approved' | 'rejected' | 'skipped' | 'pending' | 'withdrawn' | 'escalated';

export interface ApprovalChainStep {
  step_no: number;
  role_name: string;
  approver_name: string | null;
  approver_title: string | null;
  action: StepAction;
  comment: string | null;
  acted_at: string | null;
  /** Reason shown when action === 'skipped'. Always non-empty for skipped steps. */
  skip_reason?: string | null;
}

/** Diff against the previous version of the same quote. */
export interface QuoteDiff {
  previous_version: number;
  discount_bps_before: number;
  discount_bps_after: number;
  deal_monthly_cents_before: number;
  deal_monthly_cents_after: number;
  first_year_cents_before?: number;
  first_year_cents_after?: number;
  note?: string;
}

/** A lead follow-up note (线索跟进). */
export interface LeadFollowUp {
  id: string;
  at: string; // ISO-8601 UTC
  channel: '电话' | '微信' | '拜访' | '邮件' | '现场';
  author_name: string;
  summary: string;
}

export interface Lead {
  id: string;
  company_name: string;
  contact_name: string;
  contact_title: string;
  follow_ups: LeadFollowUp[]; // newest first
}

export interface Approver {
  id: string;
  name: string;
  title: string;
}

/** A single approval task (one quote version routed for approval). */
export interface ApprovalItem extends EntityBase {
  lead: Lead;
  quote: Quote;
  quote_no: string;
  quote_version: number;
  tier: QuoteTier;
  discount_bps: number;
  contract_total_cents: number;
  first_year_cents: number;
  submitter_id: string;
  submitter_name: string;
  submitted_at: string;
  status: 'pending' | 'approved' | 'rejected' | 'withdrawn' | 'skipped';
  route: RouteInfo;
  chain: ApprovalChainStep[];
  diff: QuoteDiff | null;
  /** Current user id/name, so the UI can tell "mine" apart. */
  current_approver_id: string;
  current_approver_name: string;
}

export interface ApprovalDetail extends ApprovalItem {}

export interface ListApprovalsResponse {
  success: boolean;
  items: ApprovalItem[];
  total: number;
  server_now: string;
}

export interface DetailResponse {
  success: boolean;
  data: ApprovalDetail;
  server_now: string;
}

export interface DecisionResponse {
  success: boolean;
  code?: string;
  message?: string;
  data?: { approval_id: string; status: string; acted_at: string };
}

export interface WithdrawResponse {
  success: boolean;
  code?: string;
  message?: string;
  data?: { approval_id: string; status: string; acted_at: string };
}

/** Error code the API returns when the quote changed since submission. */
export const CODE_QUOTE_CHANGED = 'QUOTE_CHANGED_SINCE_SUBMIT';
export const MSG_QUOTE_CHANGED = '报价已变更，请刷新后重新审阅';
