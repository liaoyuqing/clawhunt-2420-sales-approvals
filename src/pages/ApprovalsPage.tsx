import React from 'react';
import { Badge, Button, Message, Table, Tag } from 'tdesign-react';
import { RefreshIcon } from 'tdesign-icons-react';
import type { ApprovalItem, ApprovalTab } from '@/types';
import { getApprovalsApi } from '@/api';
import { formatBps, formatCents, formatDateTime } from '@/utils/money';
import { formatWaited, levelOf, waitedMs } from '@/utils/waited';
import ApprovalDrawer from '@/components/ApprovalDrawer';

const TABS: Array<{ value: ApprovalTab; label: string; testid: string }> = [
  { value: 'pending', label: '待我审批', testid: 'tab-pending' },
  { value: 'initiated', label: '我发起的', testid: 'tab-initiated' },
  { value: 'processed', label: '已处理', testid: 'tab-processed' },
];

const LEVEL_CLASS: Record<string, string> = {
  red: 'waited waited-red',
  orange: 'waited waited-orange',
  normal: 'waited waited-normal',
};

const LEVEL_LABEL: Record<string, string> = { red: '超时(>48h)', orange: '预警(>24h)', normal: '' };

const STATUS_TEXT: Record<string, string> = {
  pending: '审批中', approved: '已同意', rejected: '已驳回', withdrawn: '已撤回', skipped: '已跳过',
};
const STATUS_THEME: Record<string, 'primary' | 'success' | 'danger' | 'default' | 'warning'> = {
  pending: 'warning', approved: 'success', rejected: 'danger', withdrawn: 'default', skipped: 'default',
};

export interface ApprovalsPageProps {
  /** Server clock override for deterministic rendering (tests/screenshots). */
  initialTab?: ApprovalTab;
}

export default function ApprovalsPage({ initialTab = 'pending' }: ApprovalsPageProps) {
  const api = React.useMemo(() => getApprovalsApi(), []);
  const [tab, setTab] = React.useState<ApprovalTab>(initialTab);
  const [items, setItems] = React.useState<ApprovalItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [pendingBadge, setPendingBadge] = React.useState<number>(0);
  const [openId, setOpenId] = React.useState<string | null>(null);
  const [now, setNow] = React.useState<number>(() => Date.now());

  const loadList = React.useCallback(async (which: ApprovalTab) => {
    setLoading(true);
    setError(null);
    try {
      const resp = await api.list(which);
      setItems(resp.items);
      setNow(Date.parse(resp.server_now) || Date.now());
    } catch (e) {
      setError((e as Error).message || '加载失败');
    } finally {
      setLoading(false);
    }
  }, [api]);

  const loadBadge = React.useCallback(async () => {
    try {
      const resp = await api.list('pending');
      setPendingBadge(resp.total);
    } catch { /* badge is best-effort */ }
  }, [api]);

  React.useEffect(() => { void loadBadge(); }, [loadBadge]);
  React.useEffect(() => { void loadList(tab); }, [tab, loadList]);

  const refreshAll = React.useCallback(async () => {
    await loadBadge();
    await loadList(tab);
  }, [loadBadge, loadList, tab]);

  const onDecided = React.useCallback(async (_id: string) => {
    await refreshAll();
  }, [refreshAll]);

  const columns = [
    {
      colKey: 'lead', title: '企业名', width: 220, fixed: 'left' as const,
      cell: ({ row }: { row: ApprovalItem }) => (
        <div className="cell-company" data-testid={`company-${row.id}`}>{row.lead.company_name}</div>
      ),
    },
    {
      colKey: 'quote_no', title: '报价编号/版本', width: 150,
      cell: ({ row }: { row: ApprovalItem }) => (
        <span data-testid={`quote-${row.id}`} data-version={row.quote_version}>
          {row.quote_no} <Tag size="small" variant="light">v{row.quote_version}</Tag>
        </span>
      ),
    },
    {
      colKey: 'tier', title: '档位', width: 70,
      cell: ({ row }: { row: ApprovalItem }) => <Tag size="small" theme="primary" variant="outline">{row.tier} 档</Tag>,
    },
    {
      colKey: 'discount_bps', title: '让利率', width: 90, align: 'right' as const,
      cell: ({ row }: { row: ApprovalItem }) => <span className="num">{formatBps(row.discount_bps)}</span>,
    },
    {
      colKey: 'contract_total_cents', title: '合同总额', width: 130, align: 'right' as const,
      cell: ({ row }: { row: ApprovalItem }) => <span className="num">{formatCents(row.contract_total_cents)}</span>,
    },
    {
      colKey: 'first_year_cents', title: '首年金额', width: 130, align: 'right' as const,
      cell: ({ row }: { row: ApprovalItem }) => <span className="num">{formatCents(row.first_year_cents)}</span>,
    },
    { colKey: 'submitter_name', title: '提交人', width: 100 },
    {
      colKey: 'submitted_at', title: '提交时间', width: 150,
      cell: ({ row }: { row: ApprovalItem }) => <span>{formatDateTime(row.submitted_at)}</span>,
    },
    {
      colKey: 'waited', title: '已等待时长', width: 168,
      cell: ({ row }: { row: ApprovalItem }) => {
        const waited = waitedMs(row.submitted_at, now);
        const level = levelOf(row, now);
        return (
          <span
            className={LEVEL_CLASS[level]}
            data-testid={`waited-${row.id}`}
            data-level={level}
            data-waited-hours={(waited / 3600000).toFixed(1)}
            data-color={level === 'red' ? '#d0312d' : level === 'orange' ? '#e0710a' : '#1f2733'}
            title={LEVEL_LABEL[level]}
          >
            {formatWaited(waited)}
            {level !== 'normal' && <em className="waited-mark">{level === 'red' ? '超时' : '预警'}</em>}
          </span>
        );
      },
    },
    {
      colKey: 'status', title: '状态', width: 90,
      cell: ({ row }: { row: ApprovalItem }) => (
        <Tag theme={STATUS_THEME[row.status]} variant="light" size="small">{STATUS_TEXT[row.status]}</Tag>
      ),
    },
    {
      colKey: 'op', title: '操作', width: 110, fixed: 'right' as const,
      cell: ({ row }: { row: ApprovalItem }) => (
        <Button
          theme="primary" variant="text" size="small"
          data-testid={`open-${row.id}`}
          onClick={(e: any) => { e?.stopPropagation?.(); setOpenId(row.id); }}
        >
          {tab === 'pending' ? '去审批' : '查看'}
        </Button>
      ),
    },
  ];

  const onRowClick = (ctx: any) => {
    const row: ApprovalItem | undefined = ctx?.row;
    if (row) setOpenId(row.id);
  };

  const rowClassName = (meta: { row: ApprovalItem }) =>
    levelOf(meta.row, now) === 'red' ? 'row-overdue row-overdue-flag' : '';

  /** Semantic overdue marker on the <tr> itself (AC1 evidence: class + attr). */
  React.useEffect(() => {
    const wrap = document.querySelector('[data-testid="approvals-table"]');
    if (!wrap) return;
    wrap.querySelectorAll('tbody tr').forEach((tr) => {
      const el = tr as HTMLElement;
      const cell = el.querySelector('[data-testid^="waited-"]') as HTMLElement | null;
      const level = cell?.getAttribute('data-level');
      if (!level) return;
      el.setAttribute('data-waited-level', level);
      if (level === 'red') el.setAttribute('data-overdue', 'true');
      else el.removeAttribute('data-overdue');
    });
  }, [items, loading, now]);

  return (
    <div className="approvals-page" data-testid="approvals-page">
      <header className="page-head">
        <div>
          <h1 className="page-title">报价审批中心</h1>
          <p className="page-sub">/sales/approvals · 会员空间平台 · 业务员工作台</p>
        </div>
        <div className="head-actions">
          <Button
            variant="outline" icon={<RefreshIcon />} data-testid="refresh"
            onClick={() => void refreshAll()}
          >
            刷新
          </Button>
        </div>
      </header>

      <nav className="tabs" role="tablist" data-testid="tab-bar">
        {TABS.map((t) => {
          const active = tab === t.value;
          return (
            <button
              key={t.value}
              type="button"
              role="tab"
              aria-selected={active}
              className={`tab${active ? ' tab-active' : ''}`}
              data-testid={t.testid}
              onClick={() => setTab(t.value)}
            >
              <span>{t.label}</span>
              {t.value === 'pending' && (
                <Badge className="tab-badge" count={pendingBadge} maxCount={99} data-testid="tab-pending-badge" />
              )}
            </button>
          );
        })}
      </nav>

      <div className="legend">
        <span className="legend-item"><i className="swatch swatch-orange" /> 已等待 &gt; 24 小时（橙）</span>
        <span className="legend-item"><i className="swatch swatch-red" /> 已等待 &gt; 48 小时（红）</span>
        <span className="legend-hint">逐张打开详情后操作，不提供批量同意</span>
      </div>

      {error && <Message theme="error" variant="inline" content={error} className="list-error" />}

      {/* TDesign Table does not forward data-testid to its root, so the
          stable, testable landmark for the list is this wrapper. */}
      <div className="approvals-table-wrap" data-testid="approvals-table">
        {loading ? (
          <div className="table-skeleton" data-testid="list-loading">加载中…</div>
        ) : (
          <Table
            rowKey="id"
            columns={columns as any}
            data={items}
            loading={false}
            hover
            stripe={false}
            tableLayout="auto"
            rowClassName={rowClassName as any}
            onRowClick={onRowClick}
            empty={'暂无数据'}
            size="medium"
          />
        )}
      </div>

      {openId && (
        <ApprovalDrawer
          approvalId={openId}
          tab={tab}
          onClose={() => setOpenId(null)}
          onDecided={onDecided}
        />
      )}
    </div>
  );
}
