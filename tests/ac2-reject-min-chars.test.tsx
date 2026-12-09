import React from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ApprovalsPage from '@/pages/ApprovalsPage';
import { isDisabled, openDetail, waitForList } from './helpers';
import { installMock } from './fixtures';

/**
 * AC2 — 驳回意见少于 10 字时提交按钮禁用。
 *
 * TDesign renders a Button as <div> when it is disabled, so the assertion uses
 * isDisabled() (tag !== button OR disabled attr OR t-is-disabled class) instead of
 * jest-dom's toBeDisabled(), which only understands native form controls.
 */
async function openReject(approvalId = 'apv-0001') {
  const utils = render(<ApprovalsPage initialTab="pending" />);
  await waitForList();
  await openDetail(approvalId);
  const rejectBtn = await screen.findByTestId('btn-reject-open');
  fireEvent.click(rejectBtn);
  await screen.findByTestId('reject-box');
  return utils;
}

function submitBtn(): HTMLElement {
  return screen.getByTestId('btn-reject-submit');
}

function commentInput(): HTMLInputElement {
  // TDesign Input wraps the real <input>; data-testid lands on the wrapper.
  const wrap = screen.getByTestId('reject-comment');
  const el = wrap.tagName === 'INPUT' ? wrap : wrap.querySelector('input');
  if (!el) throw new Error('reject comment input not found');
  return el as HTMLInputElement;
}

describe('AC2 驳回意见少于 10 字时提交按钮禁用', () => {
  it('0/1/5/10 字时按钮状态与字符计数同步', async () => {
    installMock();
    await openReject();

    expect(isDisabled(submitBtn())).toBe(true);
    expect(screen.getByTestId('reject-hint').textContent).toContain('0/10');

    fireEvent.change(commentInput(), { target: { value: '贵' } });
    await waitFor(() => expect(screen.getByTestId('reject-hint').textContent).toContain('1/10'));
    expect(isDisabled(submitBtn())).toBe(true);

    fireEvent.change(commentInput(), { target: { value: '价格太高了' } });
    await waitFor(() => expect(screen.getByTestId('reject-hint').textContent).toContain('5/10'));
    expect(isDisabled(submitBtn())).toBe(true);

    // 恰好 10 个字
    expect('让利率超过授权上限请'.length).toBe(10);
    fireEvent.change(commentInput(), { target: { value: '让利率超过授权上限请' } });
    await waitFor(() => expect(screen.getByTestId('reject-hint').textContent).toContain('10/10'));
    expect(isDisabled(submitBtn())).toBe(false);
  });

  it('只用空白字符不算数（trim 后计数）', async () => {
    installMock();
    await openReject();
    fireEvent.change(commentInput(), { target: { value: '            ' } });
    await waitFor(() => expect(screen.getByTestId('reject-hint').textContent).toContain('0/10'));
    expect(isDisabled(submitBtn())).toBe(true);
  });

  it('9 字仍禁用，补到 10 字启用，删回 9 字再次禁用', async () => {
    installMock();
    await openReject();

    fireEvent.change(commentInput(), { target: { value: '一二三四五六七八九' } });
    await waitFor(() => expect(screen.getByTestId('reject-hint').textContent).toContain('9/10'));
    expect(isDisabled(submitBtn())).toBe(true);

    fireEvent.change(commentInput(), { target: { value: '一二三四五六七八九十' } });
    await waitFor(() => expect(screen.getByTestId('reject-hint').textContent).toContain('10/10'));
    expect(isDisabled(submitBtn())).toBe(false);

    fireEvent.change(commentInput(), { target: { value: '一二三四五六七八九' } });
    await waitFor(() => expect(screen.getByTestId('reject-hint').textContent).toContain('9/10'));
    expect(isDisabled(submitBtn())).toBe(true);
  });

  it('意见达到 10 字后提交成功，抽屉关闭', async () => {
    installMock();
    await openReject();
    fireEvent.change(commentInput(), { target: { value: '让利率超过授权上限请修订' } });
    await waitFor(() => expect(isDisabled(submitBtn())).toBe(false));
    fireEvent.click(submitBtn());
    await waitFor(() => expect(screen.queryByTestId('drawer-body')).not.toBeInTheDocument(), { timeout: 15000 });
  });
});
