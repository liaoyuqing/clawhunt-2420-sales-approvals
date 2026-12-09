import React from 'react';
import { Button, DialogPlugin, Drawer, Input, Message, Tag } from 'tdesign-react';
import type {
  ApprovalDetail, ApprovalTab,
} from '@/types';
import { MSG_QUOTE_CHANGED } from '@/types';
import { getApprovalsApi, isQuoteChangedError } from '@/api';
import { formatBps, formatBpsDelta, formatCents, formatDateTime } from '@/utils/money';
import { formatWaited, waitedMs } from '@/utils/waited';

export const REJECT_MIN_CHARS = 10;
const FOLLOW_UP_LIMIT = 3;

const ACTION_TEXT: Record<string, string> = {
  submitted: '提交', approved: '同意', rejected: '驳回', skipped: '跳过', pending: '待处理',
  withdrawn: '撤回', escalated: '上浮',
};
const ACTION_THEME: Record<string, 'primary' | 'success' | 'danger' | 'default' | 'warning'> = {
  submitted: 'primary', approved: 'success', rejected: 'danger', pending: 'warning',
  skipped: 'default', withdrawn: 'default', escalated: 'warning',
};

export interface ApprovalDrawerProps {
  approvalId: string;
  tab: ApprovalTab;
  onClose: () => void;
  onDecided?: (id: string) => void;
}

export default function ApprovalDrawer({ approvalId, tab, onClose, onDecided }: ApprovalDrawerProps) {
  const api = React.useMemo(() => getApprovalsApi(), []);
  const [detail, setDetail] = React.useState<ApprovalDetail | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [refetched, setRefetched] = React.useState(0);
  const [notice, setNotice] = React.useState<string | null>(null);

  const [mode, setMode] = React.useState<'idle' | 'approve' | 'reject'>('idle');
  const [comment, setComment] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);

  /** Fetch once; on 409 show the mandated notice and re-fetch. */
  const load = React.useCallback(async (noticeOnChange: boolean) => {
    setLoading(true);
    setLoadError(null);
    try {
      const resp = await api.getDetail(approvalId);
      setDetail(resp.data);
      if (noticeOnChange) setNotice(MSG_QUOTE_CHANGED);
    } catch (e) {
      if (isQuoteChangedError(e)) {
        setNotice(MSG_QUOTE_CHANGED);
        setRefetched((n) => n + 1);
        try {
          const resp = await api.getDetail(approvalId);
          setDetail(resp.data);
          setLoadError(null);
        } catch (e2) {
          setLoadError((e2 as Error).message || '重新拉取详情失败');
        }
      } else {
        setLoadError((e as Error).message || '加载详情失败');
      }
    } finally {
      setLoading(false);
    }
  }, [api, approvalId]);

  React.useEffect(() => { void load(false); }, [load]);

  const rejectTooShort = mode === 'reject' && comment.trim().length < REJECT_MIN_CHARS;

  const currentStep = detail?.chain.find((s) => s.action === 'pending') ?? null;
  const isApprover = !!currentStep && currentStep.approver_name === detail?.current_approver_name;
  const isMyInitiation = tab === 'initiated' && detail?.submitter_id === 'usr-0001';

  const doSubmit = async (kind: 'approve' | 'reject') => {
    if (kind === 'reject' && rejectTooShort) return;
    setSubmitting(true);
    try {
      if (kind === 'approve') await api.approve(approvalId, comment.trim());
      else await api.reject(approvalId, comment.trim());
      setMode('idle');
      setComment('');
      onDecided?.(approvalId);
      onClose();
    } catch (e) {
      if (isQuoteChangedError(e)) {
        setNotice(MSG_QUOTE_CHANGED);
        setRefetched((n) => n + 1);
        setMode('idle');
        setComment('');
        await load(true);
      } else {
        setNotice((e as Error).message || '操作失败');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const doWithdraw = () => {
    const dlg = DialogPlugin.confirm({
      header: '撤回审批',
      body: '撤回后该审批将回到草稿状态，需重新提交。确认撤回？',
      theme: 'warning',
      onConfirm: async () => {
        try {
          await api.withdraw(approvalId);
          dlg.hide();
          onDecided?.(approvalId);
          onClose();
        } catch (e) {
          setNotice((e as Error).message || '撤回失败');
          dlg.hide();
        }
      },
    });
  };

  const title = detail ? `${detail.lead.company_name} · ${detail.quote_no} v${detail.quote_version}` : '审批详情';

  return (
    <Drawer
      visible
      size="760px"
      header={title}
      onClose={onClose}
      footer={
        <div className="drawer-footer" data-testid="drawer-footer">
          {tab === 'pending' && isApprover && mode === 'idle' && (
            <>
              <Button
                theme="danger" variant="outline" data-testid="btn-reject-open"
                onClick={() => { setMode('reject'); setComment(''); }}
              >
                驳回
              </Button>
              <Button
                theme="primary" data-testid="btn-approve-open"
                onClick={() => { setMode('approve'); setComment(''); }}
              >
                同意
              </Button>
            </>
          )}
          {tab === 'pending' && mode === 'approve' && (
            <>
              <Button variant="outline" data-testid="btn-approve-cancel" onClick={() => setMode('idle')}>取消</Button>
              <Button theme="primary" data-testid="btn-approve-submit" loading={submitting} onClick={() => void doSubmit('approve')}>
                确认同意
              </Button>
            </>
          )}
          {tab === 'pending' && mode === 'reject' && (
            <>
              <Button variant="outline" data-testid="btn-reject-cancel" onClick={() => setMode('idle')}>取消</Button>
              <Button
                theme="danger"
                data-testid="btn-reject-submit"
                disabled={rejectTooShort}
                loading={submitting}
                onClick={() => void doSubmit('reject')}
              >
                提交驳回
              </Button>
            </>
          )}
          {isMyInitiation && detail?.status === 'pending' && (
            <Button theme="warning" variant="outline" data-testid="btn-withdraw" onClick={doWithdraw}>撤回</Button>
          )}
          <Button variant="text" data-testid="btn-close" onClick={onClose}>关闭</Button>
        </div>
      }
      className="approval-drawer"
    >
      <div data-testid="drawer-body" data-approval-id={approvalId} data-refetched={refetched}>
        {/* TDesign Message does not forward data-testid to its root node, so the
            stable, assertable handle for the notice is this wrapper. */}
        {notice && (
          <div className="drawer-notice" data-testid="drawer-notice" role="alert" data-notice={notice}>
            <Message theme="warning" variant="inline" content={notice} />
          </div>
        )}
        {loading && <div data-testid="drawer-loading">加载中…</div>}
        {loadError && (
          <div data-testid="drawer-error" role="alert">
            <Message theme="error" variant="inline" content={loadError} />
          </div>
        )}
        {detail && !loading && (
          <>
            <Section title="报价摘要" testid="section-summary">
              <dl className="kv">
                <dt>企业名</dt><dd data-testid="detail-company">{detail.lead.company_name}</dd>
                <dt>联系人</dt><dd>{detail.lead.contact_name}（{detail.lead.contact_title}）</dd>
                <dt>报价编号</dt><dd data-testid="detail-quote-no">{detail.quote_no} v{detail.quote_version}</dd>
                <dt>档位</dt><dd>{detail.tier} 档</dd>
                <dt>让利率</dt><dd className="num" data-testid="detail-discount">{formatBps(detail.discount_bps)}</dd>
                <dt>合同总额</dt><dd className="num">{formatCents(detail.contract_total_cents)}（{detail.quote.contract_months} 个月）</dd>
                <dt>首年金额</dt><dd className="num" data-testid="detail-first-year">{formatCents(detail.first_year_cents)}</dd>
                <dt>提交人</dt><dd>{detail.submitter_name}</dd>
                <dt>提交时间</dt><dd>{formatDateTime(detail.submitted_at)}</dd>
                <dt>已等待时长</dt><dd data-testid="detail-waited">{formatWaited(waitedMs(detail.submitted_at, Date.now()))}</dd>
                <dt>规则版本</dt><dd data-testid="detail-rule-version">{detail.quote.rule_version}</dd>
              </dl>
            </Section>

            <Section title="每行明细 · 标准月租 → 规则月租 → 成交月租" testid="section-lines">
              <table className="line-table" data-testid="line-table">
                <thead>
                  <tr>
                    <th>项目</th><th>数量</th>
                    <th className="r">标准月租</th><th className="r">规则月租</th><th className="r">成交月租</th>
                    <th className="r">规则让利</th><th className="r">成交再让利</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.quote.lines.map((l, i) => {
                    const ruleOff = (1 - l.rule_monthly_cents / l.standard_monthly_cents) * 100;
                    const dealOff = (1 - l.deal_monthly_cents / l.standard_monthly_cents) * 100;
                    return (
                      <tr key={l.id} data-testid={`line-${i}`}>
                        <td>{l.sku_name}</td>
                        <td>{l.qty} {l.unit}</td>
                        <td className="r num">{formatCents(l.standard_monthly_cents)}</td>
                        <td className="r num">{formatCents(l.rule_monthly_cents)}</td>
                        <td className="r num strong">{formatCents(l.deal_monthly_cents)}</td>
                        <td className="r num">{ruleOff.toFixed(2)}%</td>
                        <td className="r num">{dealOff.toFixed(2)}%</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Section>

            <Section title="路由说明" testid="section-route">
              <dl className="kv">
                <dt>规则 ID</dt><dd data-testid="route-id">{detail.route.rule_id}</dd>
                <dt>规则版本</dt><dd data-testid="route-version">{detail.route.rule_version}</dd>
                <dt>说明</dt><dd>{detail.route.summary}</dd>
                <dt>命中条件</dt>
                <dd>{detail.route.matched_conditions.map((c, i) => (
                  <Tag key={i} size="small" variant="light" className="cond-tag">{c}</Tag>
                ))}</dd>
                {detail.route.escalated_reason && (
                  <>
                    <dt>上浮原因</dt><dd data-testid="route-escalated">{detail.route.escalated_reason}</dd>
                  </>
                )}
              </dl>
            </Section>

            <Section title="审批链时间线" testid="section-chain">
              <ol className="timeline" data-testid="chain-timeline">
                {detail.chain.map((s) => (
                  <li
                    key={s.step_no}
                    className={`tl-step tl-${s.action}`}
                    data-testid={`chain-step-${s.step_no}`}
                    data-action={s.action}
                  >
                    <div className="tl-dot" />
                    <div className="tl-body">
                      <div className="tl-head">
                        <strong>{s.role_name}</strong>
                        <span className="tl-person">{s.approver_name ?? '—'}{s.approver_title ? ' · ' + s.approver_title : ''}</span>
                        <Tag size="small" theme={ACTION_THEME[s.action]} variant="light" data-testid={`chain-action-${s.step_no}`}>
                          {ACTION_TEXT[s.action]}
                        </Tag>
                        <span className="tl-time">{formatDateTime(s.acted_at)}</span>
                      </div>
                      {s.comment && <p className="tl-comment" data-testid={`chain-comment-${s.step_no}`}>意见：{s.comment}</p>}
                      {s.action === 'skipped' && (
                        <p className="tl-skip" data-testid={`chain-skip-${s.step_no}`}>
                          跳过原因：{s.skip_reason || '（未提供原因）'}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            </Section>

            <Section title="与上一版本差异" testid="section-diff">
              {detail.diff ? (
                <table className="diff-table" data-testid="diff-table">
                  <thead>
                    <tr><th>字段</th><th className="r">上一版 v{detail.diff.previous_version}</th><th className="r">本版 v{detail.quote_version}</th><th className="r">变化</th></tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>让利率</td>
                      <td className="r num">{formatBps(detail.diff.discount_bps_before)}</td>
                      <td className="r num">{formatBps(detail.diff.discount_bps_after)}</td>
                      <td className="r num" data-testid="diff-discount">
                        {formatBpsDelta(detail.diff.discount_bps_after - detail.diff.discount_bps_before)}
                      </td>
                    </tr>
                    <tr>
                      <td>成交月租合计</td>
                      <td className="r num">{formatCents(detail.diff.deal_monthly_cents_before)}</td>
                      <td className="r num">{formatCents(detail.diff.deal_monthly_cents_after)}</td>
                      <td className="r num" data-testid="diff-deal">
                        {formatCents(detail.diff.deal_monthly_cents_after - detail.diff.deal_monthly_cents_before)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              ) : (
                <p className="muted" data-testid="diff-none">首版报价，无上一版本可比对。</p>
              )}
              {detail.diff?.note && <p className="muted">{detail.diff.note}</p>}
            </Section>

            <Section title="线索最近跟进" testid="section-followups">
              <ul className="followups" data-testid="followups">
                {detail.lead.follow_ups.slice(0, FOLLOW_UP_LIMIT).map((f) => (
                  <li key={f.id} data-testid={`followup-${f.id}`}>
                    <span className="fu-time">{formatDateTime(f.at)}</span>
                    <Tag size="small" variant="outline">{f.channel}</Tag>
                    <span className="fu-author">{f.author_name}</span>
                    <span className="fu-summary">{f.summary}</span>
                  </li>
                ))}
              </ul>
            </Section>

            {tab === 'pending' && mode === 'reject' && (
              <div className="reject-box" data-testid="reject-box">
                <label htmlFor="reject-comment">驳回意见（不少于 {REJECT_MIN_CHARS} 字）</label>
                <Input
                  id="reject-comment"
                  data-testid="reject-comment"
                  value={comment}
                  onChange={(v: any) => setComment(typeof v === 'string' ? v : v?.value ?? '')}
                  placeholder="请写明驳回原因，便于提交人修改"
                  maxlength={500}
                />
                <p className="hint" data-testid="reject-hint">
                  已输入 {comment.trim().length}/{REJECT_MIN_CHARS} 字
                  {rejectTooShort ? '，不足 ' + REJECT_MIN_CHARS + ' 字时提交按钮禁用' : ''}
                </p>
              </div>
            )}
            {tab === 'pending' && mode === 'approve' && (
              <div className="approve-box" data-testid="approve-box">
                <label htmlFor="approve-comment">审批意见（可选）</label>
                <Input
                  id="approve-comment"
                  data-testid="approve-comment"
                  value={comment}
                  onChange={(v: any) => setComment(typeof v === 'string' ? v : v?.value ?? '')}
                  placeholder="可留空"
                  maxlength={500}
                />
              </div>
            )}
          </>
        )}
      </div>
    </Drawer>
  );
}

function Section({ title, testid, children }: { title: string; testid?: string; children: React.ReactNode }) {
  return (
    <section className="drawer-section" data-testid={testid}>
      <h3 className="section-title">{title}</h3>
      {children}
    </section>
  );
}
