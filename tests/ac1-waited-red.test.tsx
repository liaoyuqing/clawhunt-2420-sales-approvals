import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import ApprovalsPage from '@/pages/ApprovalsPage';
import { installMock } from './fixtures';

/**
 * AC1 — 等待超过 48 小时的审批在列表中标红。
 *
 * Two independent artefacts back this up:
 *   1. this DOM assertion (data-level / data-overdue / class + computed color)
 *   2. evidence/ac1-wait-over-48h-red.png produced by scripts/capture-screenshots.py,
 *      which drives the same mock through real Chromium.
 *
 * Thresholds are STRICTLY greater than: exactly 48h is orange, not red.
 */
async function waitForRows() {
  await waitFor(() => {
    expect(document.querySelectorAll('[data-testid="approvals-table"] tbody tr').length).toBeGreaterThan(0);
  }, { timeout: 15000 });
}

function rowOf(testid: string): HTMLElement {
  const el = screen.getByTestId(testid).closest('tr');
  if (!el) throw new Error('row not found for ' + testid);
  return el as HTMLElement;
}

describe('AC1 等待超过 48 小时的审批在列表中标红', () => {
  it('48h 以上为 red、24h~48h 为 orange、24h 以内为 normal', async () => {
    installMock();
    render(<ApprovalsPage initialTab="pending" />);
    await waitForRows();

    const redCell = screen.getByTestId('waited-apv-0001');
    expect(redCell).toHaveAttribute('data-level', 'red');
    expect(Number(redCell.getAttribute('data-waited-hours'))).toBeGreaterThan(48);
    expect(redCell.className).toContain('waited-red');
    // jsdom does not apply stylesheets (vitest css:false), so the colour contract is
    // asserted through the class token here and verified as a real computed colour
    // in evidence/ac1-wait-over-48h-red.png (capture script asserts getComputedStyle).
    expect(redCell.getAttribute('data-color')).toBe('#d0312d');

    const redCell2 = screen.getByTestId('waited-apv-0004');
    expect(redCell2).toHaveAttribute('data-level', 'red');
    expect(Number(redCell2.getAttribute('data-waited-hours'))).toBeGreaterThan(48);

    const orangeCell = screen.getByTestId('waited-apv-0003');
    expect(orangeCell).toHaveAttribute('data-level', 'orange');
    expect(orangeCell.className).toContain('waited-orange');
    expect(orangeCell.getAttribute('data-color')).toBe('#e0710a');

    expect(screen.getByTestId('waited-apv-0002')).toHaveAttribute('data-level', 'normal');
    expect(screen.getByTestId('waited-apv-0005')).toHaveAttribute('data-level', 'normal');
  });

  it('超过 48h 的行同时带 .row-overdue 与 data-overdue=true，其余行不带', async () => {
    installMock();
    render(<ApprovalsPage initialTab="pending" />);
    await waitForRows();
    await waitFor(() => expect(rowOf('waited-apv-0001')).toHaveAttribute('data-overdue', 'true'));

    const overdue = rowOf('waited-apv-0001');
    expect(overdue).toHaveClass('row-overdue');
    expect(overdue).toHaveAttribute('data-waited-level', 'red');

    expect(rowOf('waited-apv-0004')).toHaveClass('row-overdue');
    expect(rowOf('waited-apv-0004')).toHaveAttribute('data-overdue', 'true');

    expect(rowOf('waited-apv-0003')).not.toHaveClass('row-overdue');
    expect(rowOf('waited-apv-0003')).not.toHaveAttribute('data-overdue');
    expect(rowOf('waited-apv-0003')).toHaveAttribute('data-waited-level', 'orange');

    expect(document.querySelectorAll('[data-testid="approvals-table"] tr[data-overdue="true"]').length).toBe(2);
    expect(document.querySelectorAll('[data-testid="approvals-table"] tr.row-overdue').length).toBe(2);
  });

  it('边界：恰好 48h 不是红，恰好 24h 不是橙', async () => {
    const { waitLevel, waitedMs, RED_AFTER_MS, ORANGE_AFTER_MS } = await import('@/utils/waited');
    expect(waitLevel(RED_AFTER_MS)).toBe('orange');
    expect(waitLevel(RED_AFTER_MS + 1)).toBe('red');
    expect(waitLevel(ORANGE_AFTER_MS)).toBe('normal');
    expect(waitLevel(ORANGE_AFTER_MS + 1)).toBe('orange');
    // waitedMs reports raw elapsed time (negative on clock skew) and the UI clamps
    // the *display* to >= 0 via formatWaited.
    expect(waitedMs('2026-10-20T02:05:00.000Z', Date.parse('2026-10-20T02:00:00.000Z'))).toBe(-300000);
  });
});
