import React from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ApprovalsPage from '@/pages/ApprovalsPage';
import { openDetail, waitForList } from './helpers';
import { installMock } from './fixtures';

/**
 * AC3 — 页面中不存在批量同意入口（组件测试断言）。
 *
 * Assertion strategy, three independent layers:
 *   1. No actionable batch control exists: no button/link whose label means
 *      "batch approve", and no selection column or checkbox anywhere on the page.
 *   2. The table has no checkbox column, so multi-select is structurally impossible.
 *   3. Approval authority is per-item: the 同意 button exists only inside an open
 *      detail drawer, and never more than once at a time.
 *
 * The legend legitimately says 「逐张打开详情后操作，不提供批量同意」 as an
 * informative notice — that is a statement OF the constraint, not an entry point.
 * We therefore match control labels, not raw page text.
 */
const BATCH_LABEL = /^(批量|全部)(同意|通过|审批|处理)$/;

function actionControls(): HTMLElement[] {
  return Array.from(document.querySelectorAll('button, a[role="button"], [role="button"]')) as HTMLElement[];
}

describe('AC3 页面中不存在批量同意入口', () => {
  it('页面上不存在标注为「批量同意/全部同意」的按钮或链接', async () => {
    installMock();
    render(<ApprovalsPage initialTab="pending" />);
    await waitForList();

    const labels = actionControls().map((el) => (el.textContent ?? '').trim());
    expect(labels.length).toBeGreaterThan(0);
    expect(labels.filter((l) => BATCH_LABEL.test(l))).toEqual([]);
    // None of the controls even mentions batching.
    expect(labels.filter((l) => l.includes('批量'))).toEqual([]);
  });

  it('表格没有选择列、没有勾选框（结构上无法多选）', async () => {
    installMock();
    const { container } = render(<ApprovalsPage initialTab="pending" />);
    await waitForList();

    expect(container.querySelectorAll('input[type="checkbox"]').length).toBe(0);
    expect(container.querySelectorAll('[data-testid^="select-"]').length).toBe(0);
    const headers = Array.from(container.querySelectorAll('[data-testid="approvals-table"] th')).map(
      (th) => (th.textContent ?? '').trim(),
    );
    expect(headers).not.toContain('全选');
    expect(headers.some((h) => h.includes('选择'))).toBe(false);
  });

  it('同意操作只在打开详情后出现，且同一时刻全页只有一个同意按钮', async () => {
    installMock();
    const { container } = render(<ApprovalsPage initialTab="pending" />);
    await waitForList();

    // Before opening any detail: no 同意 control exists anywhere.
    const before = actionControls().filter((el) => (el.textContent ?? '').trim() === '同意');
    expect(before.length).toBe(0);

    await openDetail('apv-0001');
    const approve = await screen.findByTestId('btn-approve-open', {}, { timeout: 15000 });
    const all = actionControls().filter((el) => (el.textContent ?? '').trim() === '同意');
    expect(all.length).toBe(1);
    expect(container.contains(approve)).toBe(false); // it lives in the portal drawer
    // The footer lives beside (not inside) drawer-body, so containment is asserted
    // against the drawer root rendered into the portal.
    const drawerRoot = document.querySelector('.t-drawer') as HTMLElement;
    expect(drawerRoot).not.toBeNull();
    expect(drawerRoot.contains(approve)).toBe(true);

    // No multi-select inside the drawer either.
    expect(screen.getByTestId('drawer-body').querySelectorAll('input[type="checkbox"]').length).toBe(0);
  });

  it('每张审批只能单独进入详情：逐个打开得到各自独立的审批链', async () => {
    const api = installMock();
    render(<ApprovalsPage initialTab="pending" />);
    await waitForList();

    fireEvent.click(await screen.findByTestId('open-apv-0001'));
    await screen.findByTestId('drawer-body', {}, { timeout: 15000 });
    expect(screen.getByTestId('drawer-body').getAttribute('data-approval-id')).toBe('apv-0001');

    fireEvent.click(screen.getByTestId('btn-close'));
    await waitFor(() => expect(screen.queryByTestId('drawer-body')).not.toBeInTheDocument(), { timeout: 15000 });

    fireEvent.click(await screen.findByTestId('open-apv-0004'));
    await screen.findByTestId('drawer-body', {}, { timeout: 15000 });
    expect(screen.getByTestId('drawer-body').getAttribute('data-approval-id')).toBe('apv-0004');

    // One detail fetch per opened item — approval cannot be applied in bulk.
    expect(api.detailFetchCount['apv-0001']).toBe(1);
    expect(api.detailFetchCount['apv-0004']).toBe(1);
  });
});
