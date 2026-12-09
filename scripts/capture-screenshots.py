#!/usr/bin/env python3
"""Capture real Chromium screenshots of the approval centre (AC1..AC4 visuals).

Pipeline:
  1. `npm run build` must have produced dist/  (npm run build)
     The mock clock is fixed at build time with VITE_APPROVALS_NOW_MS
     (scripts/build-shots.mjs sets it) so the waited-hours buckets are exactly
     the ones asserted in the component tests.
  2. dist/ is served from a throwaway http.server on 127.0.0.1:<ephemeral>.
  3. Python Playwright drives headless Chromium at 1440x900 and asserts the
     rendered DOM (row counts, overdue markers, computed colours, drawer
     sections) before saving each PNG.

Outputs in evidence/:
  tab-pending.png           待我审批 tab with red/orange waited cells
  ac1-wait-over-48h-red.png table close-up (AC1 visual evidence)
  tab-initiated.png         我发起的 tab
  tab-processed.png         已处理 tab
  ac1-detail-drawer.png     detail drawer, all six sections + skipped step
  ac4-quote-changed.png     409 notice after a forced QUOTE_CHANGED_SINCE_SUBMIT
  shots.json                machine-readable capture log

Exit code 0 when every DOM assertion passed, 1 otherwise.
"""
import json
import sys
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / 'dist'
EVIDENCE = ROOT / 'evidence'
VIEWPORT = {'width': 1440, 'height': 900}
SECTIONS = ['section-summary', 'section-lines', 'section-route',
            'section-chain', 'section-diff', 'section-followups']


class QuietHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(DIST), **kwargs)

    def log_message(self, *args):
        pass


def serve():
    srv = ThreadingHTTPServer(('127.0.0.1', 0), QuietHandler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, 'http://127.0.0.1:%d/' % srv.server_address[1]


def main():
    from playwright.sync_api import sync_playwright

    if not (DIST / 'index.html').exists():
        print('dist/ missing - run `npm run build` first', file=sys.stderr)
        return 1
    EVIDENCE.mkdir(parents=True, exist_ok=True)
    srv, base = serve()
    shots, failures = [], []

    def record(path, note, url):
        shots.append({'file': path.name, 'url': url, 'note': note,
                      'bytes': path.stat().st_size})
        print('  shot %s (%d bytes)' % (path.name, path.stat().st_size))

    def shot(page, name, note):
        path = EVIDENCE / name
        page.screenshot(path=str(path))
        record(path, note, base + '#/sales/approvals')

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            page = browser.new_page(viewport=VIEWPORT, device_scale_factor=1)
            page.goto(base, wait_until='networkidle')
            page.wait_for_selector('[data-testid="approvals-table"] tbody tr', timeout=30000)
            page.wait_for_timeout(500)

            rows = page.query_selector_all('[data-testid="approvals-table"] tbody tr')
            red = page.query_selector_all('tr[data-overdue="true"]')
            if len(red) != 2:
                failures.append('expected 2 overdue rows, got %d' % len(red))
            red_color = page.eval_on_selector('[data-testid="waited-apv-0001"]',
                                              'el => getComputedStyle(el).color')
            orange_color = page.eval_on_selector('[data-testid="waited-apv-0003"]',
                                                 'el => getComputedStyle(el).color')
            red_bg = page.eval_on_selector('tr[data-overdue="true"] td',
                                           'el => getComputedStyle(el).backgroundColor')
            if 'rgb(208, 49, 45)' not in red_color:
                failures.append('red colour mismatch: %s' % red_color)
            if 'rgb(224, 113, 10)' not in orange_color:
                failures.append('orange colour mismatch: %s' % orange_color)
            badge = page.inner_text('[data-testid="tab-pending-badge"]')
            shot(page, 'tab-pending.png',
                 '待我审批: %d rows, badge=%s, %d red overdue rows, red=%s bg=%s orange=%s'
                 % (len(rows), badge, len(red), red_color, red_bg, orange_color))

            tbl = EVIDENCE / 'ac1-wait-over-48h-red.png'
            page.query_selector('[data-testid="approvals-table"]').screenshot(path=str(tbl))
            record(tbl, 'list table close-up: red=%s orange=%s rowBg=%s'
                   % (red_color, orange_color, red_bg), base + '#/sales/approvals (pending)')

            page.click('[data-testid="tab-initiated"]')
            page.wait_for_selector('[data-testid="approvals-table"] tbody tr', timeout=30000)
            page.wait_for_timeout(400)
            shot(page, 'tab-initiated.png', '我发起的 tab')

            page.click('[data-testid="tab-processed"]')
            page.wait_for_selector('[data-testid="approvals-table"] tbody tr', timeout=30000)
            page.wait_for_timeout(400)
            shot(page, 'tab-processed.png', '已处理 tab')

            page.click('[data-testid="tab-pending"]')
            page.wait_for_selector('[data-testid="open-apv-0003"]', timeout=30000)
            page.click('[data-testid="open-apv-0003"]')
            page.wait_for_selector('[data-testid="detail-company"]', timeout=30000)
            page.wait_for_timeout(600)
            missing = [s for s in SECTIONS if not page.query_selector('[data-testid="%s"]' % s)]
            if missing:
                failures.append('missing sections: %s' % ','.join(missing))
            skip = page.query_selector('[data-testid="chain-step-2"]')
            if not skip or skip.get_attribute('data-action') != 'skipped':
                failures.append('skipped chain step missing')
            shot(page, 'ac1-detail-drawer.png',
                 'detail drawer AP-2026-0417 v3: sections=%s skippedStep=%s'
                 % (','.join(SECTIONS), bool(skip)))

            # ---------- AC2/AC3 visual: reject dialog with submit disabled ----------
            page.click('[data-testid="btn-reject-open"]')
            page.wait_for_selector('[data-testid="reject-box"]', timeout=30000)
            page.fill('[data-testid="reject-box"] input, [data-testid="reject-comment"] input', '太贵')
            page.wait_for_timeout(300)
            hint = page.inner_text('[data-testid="reject-hint"]')
            submit_el = page.query_selector('[data-testid="btn-reject-submit"]')
            submit_disabled = submit_el.evaluate('el => el.tagName !== "BUTTON" || el.hasAttribute("disabled")')
            if not submit_disabled:
                failures.append('reject submit should be disabled at 2 chars')
            if '2/10' not in hint:
                failures.append('reject hint wrong: %r' % hint)
            shot(page, 'ac2-reject-disabled.png',
                 'reject mode with 2/10 chars: submit disabled=%s hint=%r' % (submit_disabled, hint))
            page.click('[data-testid="btn-reject-cancel"]')
            page.wait_for_timeout(400)

            page.click('[data-testid="btn-close"]')
            page.wait_for_timeout(600)
            forced = page.evaluate(
                '() => { const m = window.__approvalsMock; if (!m) return false;'
                ' m.simulateQuoteChanged("apv-0001"); return true; }')
            if not forced:
                failures.append('window.__approvalsMock unavailable')
            page.click('[data-testid="open-apv-0001"]')
            page.wait_for_selector('[data-testid="drawer-notice"]', timeout=30000)
            page.wait_for_selector('[data-testid="detail-company"]', timeout=30000)
            notice = page.inner_text('[data-testid="drawer-notice"]').strip()
            refetched = page.get_attribute('[data-testid="drawer-body"]', 'data-refetched')
            if notice != '报价已变更，请刷新后重新审阅':
                failures.append('unexpected notice text: %r' % notice)
            if refetched != '1':
                failures.append('expected data-refetched=1, got %r' % refetched)
            page.wait_for_timeout(400)
            shot(page, 'ac4-quote-changed.png',
                 '409 notice=%r data-refetched=%s' % (notice, refetched))

            browser.close()
    finally:
        srv.shutdown()

    log = {'viewport': VIEWPORT, 'shots': shots, 'assertionFailures': failures,
           'generatedAt': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())}
    (EVIDENCE / 'shots.json').write_text(json.dumps(log, ensure_ascii=False, indent=2) + '\n',
                                         encoding='utf-8')
    for f in failures:
        print('FAIL ' + f, file=sys.stderr)
    print('captured %d screenshots, %d assertion failures' % (len(shots), len(failures)))
    return 1 if failures else 0


if __name__ == '__main__':
    sys.exit(main())
