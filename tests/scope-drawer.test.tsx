import React from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import ApprovalsPage from '@/pages/ApprovalsPage';
import { openDetail, waitForList } from './helpers';
import { installMock } from './fixtures';

/** 本单范围补充用例：三个 Tab、列表九列、抽屉六个区块、撤回。 */
describe('本单范围 — Tab、列表列与详情抽屉', () => {
  it('三个 Tab 存在，待我审批显示角标数量 6', async () => {
    installMock();
    render(<ApprovalsPage initialTab="pending" />);
    await waitForList();

    expect(screen.getByTestId('tab-pending')).toHaveTextContent('待我审批');
    expect(screen.getByTestId('tab-initiated')).toHaveTextContent('我发起的');
    expect(screen.getByTestId('tab-processed')).toHaveTextContent('已处理');

    const badge = screen.getByTestId('tab-pending-badge');
    expect(badge.textContent).toBe('6');
    expect(screen.getByTestId('tab-pending')).toHaveAttribute('aria-selected', 'true');
    // The badge counts the same rows the tab lists.
    expect(document.querySelectorAll('[data-testid="approvals-table"] tbody tr').length).toBe(6);
  });

  it('列表九列齐全', async () => {
    installMock();
    render(<ApprovalsPage initialTab="pending" />);
    await waitForList();
    const table = screen.getByTestId('approvals-table');
    const headers = Array.from(table.querySelectorAll('th')).map((th) => (th.textContent ?? '').trim());
    for (const h of ['企业名', '报价编号/版本', '档位', '让利率', '合同总额', '首年金额', '提交人', '提交时间', '已等待时长']) {
      expect(headers).toContain(h);
    }
    expect(screen.getByTestId('quote-apv-0001').textContent).toContain('Q-2026-0421');
    expect(screen.getByTestId('quote-apv-0001').getAttribute('data-version')).toBe('2');
  });

  it('抽屉含六个区块，行明细三段价格对比正确', async () => {
    installMock();
    render(<ApprovalsPage initialTab="pending" />);
    await waitForList();
    await openDetail('apv-0003');
    await screen.findByTestId('detail-company', {}, { timeout: 15000 });

    for (const s of ['section-summary', 'section-lines', 'section-route', 'section-chain', 'section-diff', 'section-followups']) {
      expect(screen.getByTestId(s)).toBeInTheDocument();
    }
    const cells = within(screen.getByTestId('line-0')).getAllByRole('cell');
    expect(cells[2].textContent).toBe('¥1,800.00');
    expect(cells[3].textContent).toBe('¥1,620.00');
    expect(cells[4].textContent).toBe('¥1,400.00');
    expect(screen.getByTestId('detail-rule-version').textContent).toBe('pricing-rule-2.4.0');
    expect(screen.getByTestId('route-version').textContent).toBe('pricing-rule-2.4.0');
  });

  it('审批链时间线含跳过步骤及其原因', async () => {
    installMock();
    render(<ApprovalsPage initialTab="pending" />);
    await waitForList();
    await openDetail('apv-0003');
    await screen.findByTestId('chain-timeline', {}, { timeout: 15000 });

    const timeline = screen.getByTestId('chain-timeline');
    expect(within(timeline).getAllByRole('listitem').length).toBe(4);
    expect(screen.getByTestId('chain-step-2')).toHaveAttribute('data-action', 'skipped');
    expect(screen.getByTestId('chain-skip-2').textContent).toContain('跳过原因');
    expect(screen.getByTestId('chain-skip-2').textContent).toContain('18.00%');
    expect(screen.getByTestId('chain-comment-1').textContent).toContain('支持上送');
  });

  it('与上一版本差异展示让利率与成交月租变化', async () => {
    installMock();
    render(<ApprovalsPage initialTab="pending" />);
    await waitForList();
    await openDetail('apv-0003');
    await screen.findByTestId('diff-table', {}, { timeout: 15000 });

    expect(screen.getByTestId('diff-discount').textContent).toBe('+3.00pp');
    expect(screen.getByTestId('diff-deal').textContent).toBe('-¥820.00');
    expect(screen.getByTestId('diff-table').textContent).toContain('v2');
  });

  it('线索跟进只显示最近 3 条', async () => {
    installMock();
    render(<ApprovalsPage initialTab="pending" />);
    await waitForList();
    await openDetail('apv-0001');
    const list = await screen.findByTestId('followups', {}, { timeout: 15000 });
    expect(within(list).getAllByRole('listitem').length).toBe(3);
    expect(list.textContent).not.toContain('第 4 条');
  });

  it('已处理 Tab 不再显示同意/驳回按钮', async () => {
    installMock();
    render(<ApprovalsPage initialTab="processed" />);
    await waitForList();
    await openDetail('apv-0009');
    await screen.findByTestId('detail-company', {}, { timeout: 15000 });
    expect(screen.queryByTestId('btn-approve-open')).not.toBeInTheDocument();
    expect(screen.queryByTestId('btn-reject-open')).not.toBeInTheDocument();
  });

  it('我发起的 Tab：提交人可撤回 pending 审批', async () => {
    const api = installMock();
    render(<ApprovalsPage initialTab="initiated" />);
    await waitForList();
    await openDetail('apv-0006');
    const withdraw = await screen.findByTestId('btn-withdraw', {}, { timeout: 15000 });
    fireEvent.click(withdraw);

    // TDesign DialogPlugin renders a confirm dialog into the portal; click 确定.
    let confirmed = false;
    for (let i = 0; i < 40 && !confirmed; i++) {
      await new Promise((r) => setTimeout(r, 100));
      const btn = Array.from(document.querySelectorAll('.t-dialog button')).find(
        (b) => /确定|确认/.test((b.textContent ?? '').trim()),
      ) as HTMLElement | undefined;
      if (btn) { fireEvent.click(btn); confirmed = true; }
    }
    expect(confirmed).toBe(true);

    // Withdrawal really happened server-side and the row left the tab.
    await waitFor(async () => {
      const resp = await api.list('initiated');
      expect(resp.items.some((it: { id: string }) => it.id === 'apv-0006')).toBe(false);
    }, { timeout: 15000 });
  });

  it('我发起的 Tab 中已同意的审批不显示撤回按钮', async () => {
    installMock();
    render(<ApprovalsPage initialTab="initiated" />);
    await waitForList();
    await openDetail('apv-0007');
    await screen.findByTestId('detail-company', {}, { timeout: 15000 });
    expect(screen.queryByTestId('btn-withdraw')).not.toBeInTheDocument();
  });
});
