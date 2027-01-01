import { expect, test, type Page } from '@playwright/test';

const MIN_TOUCH_TARGET_PX = 47.5;

async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth + 1);
}

async function expectMinTouchTargets(page: Page, selector: string): Promise<void> {
  const sizes = await page.evaluate((sel) => {
    const els = Array.from(document.querySelectorAll<HTMLElement>(sel));
    return els
      .filter((el) => {
        const style = getComputedStyle(el);
        return style.display !== 'none' && style.visibility !== 'hidden' && el.offsetParent !== null;
      })
      .map((el) => {
        const rect = el.getBoundingClientRect();
        return {
          text: el.textContent?.trim() ?? el.tagName,
          w: rect.width,
          h: rect.height,
        };
      });
  }, selector);
  expect(sizes.length).toBeGreaterThan(0);
  for (const item of sizes) {
    expect(item.w, `width of "${item.text}"`).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
    expect(item.h, `height of "${item.text}"`).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
  }
}

test.describe('settings audio sync toggle and interactive calibrator', () => {
  test('renders mobile-safe audio sync card in dark and light themes with auto warning and mode toggle', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/#/settings', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('settings-screen')).toBeVisible();
    const card = page.getByTestId('audio-sync-card');
    await expect(card).toBeVisible();

    await expectNoHorizontalOverflow(page);
    await expectMinTouchTargets(page, '[data-testid="audio-sync-card"] button');

    // Default state is auto mode; headless browser reports 0 ms / no Bluetooth output latency -> yellow warning shown.
    await expect(page.getByTestId('audio-latency-mode-auto')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('audio-latency-mode-manual')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByTestId('audio-latency-auto-warning')).toBeVisible();
    await expect(page.getByTestId('audio-latency-badge')).toHaveClass(/badge-warn/);

    // Switch to manual hides the auto-unreported warning and updates badge shape/state.
    await page.getByTestId('audio-latency-mode-manual').click();
    await expect(page.getByTestId('audio-latency-mode-manual')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('audio-latency-mode-auto')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByTestId('audio-latency-auto-warning')).toHaveCount(0);
    await expect(page.getByTestId('audio-latency-badge')).toHaveClass(/badge-good/);
    await expect(page.getByTestId('audio-latency-badge')).toContainText('● 0 ms');

    // Switch back to auto and verify crisp light theme parity with zero overflow and >= 48px targets.
    await page.getByTestId('audio-latency-mode-auto').click();
    await expect(page.getByTestId('audio-latency-auto-warning')).toBeVisible();
    await page.getByTestId('settings-theme-light').click();
    await expect
      .poll(async () => page.evaluate(() => document.documentElement.dataset.theme))
      .toBe('light');

    await expectNoHorizontalOverflow(page);
    await expectMinTouchTargets(page, '[data-testid="audio-sync-card"] button');
    expect(pageErrors).toEqual([]);
  });

  test('runs calibration click with rAF blink indicator, tap-to-click estimator, arrow nudges with clamping, and persists across reload', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/#/settings', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('audio-sync-card')).toBeVisible();

    const clickToggle = page.getByTestId('audio-latency-click-toggle');
    const blinkIndicator = page.getByTestId('audio-latency-blink-indicator');
    const tapPad = page.getByTestId('audio-latency-tap-pad');

    await expect(blinkIndicator).toBeVisible();
    await expect(blinkIndicator).toHaveAttribute('data-active', 'false');

    // Start calibration click and confirm rAF loop lights the sync beacon on scheduled beats.
    await clickToggle.click();
    await expect(clickToggle).toHaveAttribute('aria-pressed', 'true');
    await expect(clickToggle).toContainText('stop click');
    await expect(blinkIndicator).toHaveAttribute('data-active', 'true');
    await expect
      .poll(async () => blinkIndicator.getAttribute('data-lit'), { timeout: 3000 })
      .toBe('true');
    await expect
      .poll(async () => {
        const beat = await blinkIndicator.getAttribute('data-beat-index');
        return beat !== null && beat.length > 0;
      })
      .toBe(true);

    // Tap-to-click calibration: tap once per lit beat until outlier-trimmed estimator locks (4+ consistent taps).
    let lastBeat = '';
    for (let i = 0; i < 6; i += 1) {
      await expect
        .poll(
          async () => {
            const beat = await blinkIndicator.getAttribute('data-beat-index');
            const lit = await blinkIndicator.getAttribute('data-lit');
            return lit === 'true' && beat !== null && beat !== '' && beat !== lastBeat ? beat : null;
          },
          { timeout: 3000, intervals: [16, 25, 40] },
        )
        .not.toBeNull();
      lastBeat = (await blinkIndicator.getAttribute('data-beat-index')) ?? '';
      await tapPad.click();
      const progressText = (await page.getByTestId('audio-latency-tap-progress').textContent()) ?? '';
      if (progressText.includes('taps locked')) {
        break;
      }
    }
    await expect(page.getByTestId('audio-latency-tap-progress')).toContainText(/✓ \d+ taps locked/);
    await expect(page.getByTestId('audio-latency-mode-manual')).toHaveAttribute('aria-pressed', 'true');
    const calibratedText = await page.getByTestId('audio-latency-value').textContent();
    expect(calibratedText).toMatch(/^\d+ ms$/);

    // Reset clears taps and resets manual offset to 0 ms.
    await page.getByTestId('audio-latency-reset').click();
    await expect(page.getByTestId('audio-latency-value')).toHaveText('0 ms');
    await expect(page.getByTestId('audio-latency-tap-progress')).toContainText('0/4 taps');

    // Arrow nudge clamping at 0 ms floor, fine/coarse increments, and switching from auto to manual.
    await page.getByTestId('audio-latency-nudge-minus-10').click();
    await expect(page.getByTestId('audio-latency-value')).toHaveText('0 ms');

    await page.getByTestId('audio-latency-nudge-plus-10').click();
    await page.getByTestId('audio-latency-nudge-plus-10').click();
    await page.getByTestId('audio-latency-nudge-plus-5').click();
    await expect(page.getByTestId('audio-latency-value')).toHaveText('25 ms');
    await page.getByTestId('audio-latency-nudge-minus-5').click();
    await expect(page.getByTestId('audio-latency-value')).toHaveText('20 ms');

    // Switch to auto, then nudge +10 switches straight back to manual.
    await page.getByTestId('audio-latency-mode-auto').click();
    await expect(page.getByTestId('audio-latency-mode-auto')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('audio-latency-nudge-plus-10').click();
    await expect(page.getByTestId('audio-latency-mode-manual')).toHaveAttribute('aria-pressed', 'true');

    // Verify upper clamp at 600 ms.
    const plus10 = page.getByTestId('audio-latency-nudge-plus-10');
    await page.evaluate(() => {
      const btn = document.querySelector<HTMLButtonElement>('[data-testid="audio-latency-nudge-plus-10"]');
      if (!btn) throw new Error('missing +10 button');
      for (let i = 0; i < 62; i += 1) {
        btn.click();
      }
    });
    await expect(page.getByTestId('audio-latency-value')).toHaveText('600 ms');
    await plus10.click();
    await expect(page.getByTestId('audio-latency-value')).toHaveText('600 ms');

    // Set a distinctive value (185 ms), stop click, reload, and verify IndexedDB persistence.
    await page.getByTestId('audio-latency-reset').click();
    await page.evaluate(() => {
      const p10 = document.querySelector<HTMLButtonElement>('[data-testid="audio-latency-nudge-plus-10"]');
      const p5 = document.querySelector<HTMLButtonElement>('[data-testid="audio-latency-nudge-plus-5"]');
      if (!p10 || !p5) throw new Error('missing nudge buttons');
      for (let i = 0; i < 18; i += 1) {
        p10.click();
      }
      p5.click();
    });
    await expect(page.getByTestId('audio-latency-value')).toHaveText('185 ms');
    await expect(page.getByTestId('audio-latency-status')).toContainText('manual sync saved (185 ms)');

    await clickToggle.click();
    await expect(clickToggle).toHaveAttribute('aria-pressed', 'false');
    await expect(blinkIndicator).toHaveAttribute('data-active', 'false');

    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('audio-sync-card')).toBeVisible();
    await expect(page.getByTestId('audio-latency-mode-manual')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('audio-latency-value')).toHaveText('185 ms');
    await expect(page.getByTestId('audio-latency-badge')).toContainText('● 185 ms');
    expect(pageErrors).toEqual([]);
  });

  test('auto-starts click when tapping pad from idle and stops calibration click on navigation away from settings', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/#/settings', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('audio-sync-card')).toBeVisible();

    const clickToggle = page.getByTestId('audio-latency-click-toggle');
    const blinkIndicator = page.getByTestId('audio-latency-blink-indicator');

    // Tapping the pad while stopped starts the calibration click cleanly.
    await page.getByTestId('audio-latency-tap-pad').click();
    await expect(clickToggle).toHaveAttribute('aria-pressed', 'true');
    await expect(blinkIndicator).toHaveAttribute('data-active', 'true');

    // Navigate away from Settings via bottom nav -> calibration click must stop immediately on shared engine.
    await page.getByTestId('nav-home').click();
    await expect(page.getByTestId('home-screen')).toBeVisible();

    // Return to Settings via SPA nav (same AudioEngine instance): click must still be stopped.
    await page.getByTestId('nav-settings').click();
    await expect(page.getByTestId('audio-sync-card')).toBeVisible();
    await expect(clickToggle).toHaveAttribute('aria-pressed', 'false');
    await expect(blinkIndicator).toHaveAttribute('data-active', 'false');

    // Start click again and navigate away via direct hashchange -> must also stop cleanly.
    await clickToggle.click();
    await expect(clickToggle).toHaveAttribute('aria-pressed', 'true');
    await page.evaluate(() => {
      window.location.hash = '#/sandbox';
    });
    await expect(page.getByTestId('sandbox-screen')).toBeVisible();
    await page.evaluate(() => {
      window.location.hash = '#/settings';
    });
    await expect(page.getByTestId('audio-sync-card')).toBeVisible();
    await expect(clickToggle).toHaveAttribute('aria-pressed', 'false');
    await expect(blinkIndicator).toHaveAttribute('data-active', 'false');
    expect(pageErrors).toEqual([]);
  });
});
