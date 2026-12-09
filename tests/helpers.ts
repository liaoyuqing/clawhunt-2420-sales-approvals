import { screen, waitFor } from '@testing-library/react';

/**
 * Shared DOM helpers for the approval-center tests.
 *
 * Note: TDesign Drawer renders through a portal into document.body, so drawer
 * nodes are NOT inside the RTL `container`. Always query through `screen` /
 * `document` for drawer content, and through `container` only for the page.
 */
export async function waitForList(): Promise<void> {
  await waitFor(() => {
    expect(document.querySelectorAll('[data-testid="approvals-table"] tbody tr').length).toBeGreaterThan(0);
  }, { timeout: 15000 });
}

export async function waitForDrawerBody(): Promise<HTMLElement> {
  return screen.findByTestId('drawer-body', {}, { timeout: 15000 });
}

/** Open the detail drawer for an approval by clicking its row action button. */
export async function openDetail(approvalId: string): Promise<HTMLElement> {
  const btn = await screen.findByTestId('open-' + approvalId, {}, { timeout: 15000 });
  (btn as HTMLElement).click();
  return waitForDrawerBody();
}

/** The DOM element representing the TDesign Drawer body/footer; portal-aware. */
export function drawerRoot(): HTMLElement {
  const el = document.querySelector('.t-drawer');
  if (!el) throw new Error('drawer not mounted');
  return el as HTMLElement;
}

/** Whether a TDesign Button is in the disabled state (renders as <div> when disabled). */
export function isDisabled(el: HTMLElement | null): boolean {
  if (!el) return true;
  if (el.tagName !== 'BUTTON') return true;
  return el.hasAttribute('disabled') || el.classList.contains('t-is-disabled');
}
