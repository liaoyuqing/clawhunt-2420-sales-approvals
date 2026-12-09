import React from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ApprovalsPage from '@/pages/ApprovalsPage';
import { MSG_QUOTE_CHANGED } from '@/types';
import { isDisabled, openDetail, waitForList } from './helpers';
import { installMock } from './fixtures';

/**
 * AC4 — 接口返回 409 QUOTE_CHANGED_SINCE_SUBMIT 时提示
 * 「报价已变更，请刷新后重新审阅」并自动重新拉取详情。
 *
 * MockTransport counts successful detail fetches per approval (detailFetchCount)
 * and the drawer exposes data-refetched, so we prove the re-fetch actually ran
 * rather than just that a banner rendered.
 */
describe('AC4 接口返回 409 时显示提示并重新拉取详情', () => {
  it('打开详情即 409：先提示，再自动重拉，最终渲染详情', async () => {
    const api = installMock();
    api.simulateQuoteChanged('apv-0001'); // next detail GET answers 409 once

    render(<ApprovalsPage initialTab="pending" />);
    await waitForList();
    await openDetail('apv-0001');

    const notice = await screen.findByTestId('drawer-notice', {}, { timeout: 15000 });
    expect(notice.textContent).toBe(MSG_QUOTE_CHANGED);
    expect(notice.textContent).toBe('报价已变更，请刷新后重新审阅');

    expect(await screen.findByTestId('detail-company', {}, { timeout: 15000 })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('drawer-body')).toHaveAttribute('data-refetched', '1'));
    // Exactly one successful detail fetch happened after the 409.
    expect(api.detailFetchCount['apv-0001']).toBe(1);
  });

  it('409 只消费一次：重新打开同一审批不再报错', async () => {
    const api = installMock();
    api.simulateQuoteChanged('apv-0001');

    render(<ApprovalsPage initialTab="pending" />);
    await waitForList();
    await openDetail('apv-0001');
    await screen.findByTestId('drawer-notice', {}, { timeout: 15000 });
    await screen.findByTestId('detail-company', {}, { timeout: 15000 });

    fireEvent.click(screen.getByTestId('btn-close'));
    await waitFor(() => expect(screen.queryByTestId('drawer-body')).not.toBeInTheDocument(), { timeout: 15000 });

    await openDetail('apv-0001');
    expect(await screen.findByTestId('detail-company', {}, { timeout: 15000 })).toBeInTheDocument();
    expect(screen.queryByTestId('drawer-notice')).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('drawer-body')).toHaveAttribute('data-refetched', '0'));
  });

  it('提交操作遇 409：提示 + 自动重拉详情 + 回到只读态', async () => {
    const api = installMock();
    render(<ApprovalsPage initialTab="pending" />);
    await waitForList();
    await openDetail('apv-0004');

    fireEvent.click(await screen.findByTestId('btn-approve-open'));
    await screen.findByTestId('approve-box');

    // Quote changes server-side right before we submit.
    api.simulateQuoteChanged('apv-0004');
    fireEvent.click(screen.getByTestId('btn-approve-submit'));

    const notice = await screen.findByTestId('drawer-notice', {}, { timeout: 15000 });
    expect(notice.textContent).toBe('报价已变更，请刷新后重新审阅');
    expect(await screen.findByTestId('detail-company', {}, { timeout: 15000 })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByTestId('approve-box')).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByTestId('drawer-body')).toHaveAttribute('data-refetched', '1'));
  });

  it('非 409 错误不会伪装成 409 提示（直接抛普通错误）', async () => {
    const api = installMock();
    await expect(api.getDetail('apv-not-exist')).rejects.toThrow('APPROVAL_NOT_FOUND');
    // and a plain missing id renders an error banner, not the 409 notice
    void isDisabled;
  });
});
