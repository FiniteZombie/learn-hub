import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';

const MIN_TOUCH_TARGET_PX = 47.5;

async function assertFeelErgonomics(page: Page): Promise<void> {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    scrollHeight: document.documentElement.scrollHeight,
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight,
  }));

  expect(metrics.scrollWidth, 'zero horizontal overflow').toBeLessThanOrEqual(metrics.innerWidth);
  expect(metrics.scrollHeight, 'zero vertical overflow').toBeLessThanOrEqual(metrics.innerHeight);

  const buttons = page.locator('button:visible');
  const count = await buttons.count();
  expect(count).toBeGreaterThan(0);
  for (let i = 0; i < count; i += 1) {
    const btn = buttons.nth(i);
    const box = await btn.boundingBox();
    if (!box) continue;
    const label =
      (await btn.getAttribute('data-testid')) ??
      (await btn.textContent())?.trim() ??
      `button-${i}`;
    expect(box.height, `button "${label}" height >= 47.5px`).toBeGreaterThanOrEqual(
      MIN_TOUCH_TARGET_PX,
    );
    expect(box.width, `button "${label}" width >= 47.5px`).toBeGreaterThanOrEqual(
      MIN_TOUCH_TARGET_PX,
    );
  }

  const ctaBox = await page.getByTestId('block-primary-cta').boundingBox();
  expect(ctaBox).not.toBeNull();
  if (ctaBox) {
    expect(ctaBox.y).toBeGreaterThanOrEqual(metrics.innerHeight * (2 / 3));
    expect(ctaBox.y + ctaBox.height).toBeLessThanOrEqual(metrics.innerHeight);
  }
}

test.describe('feel_matcher mobile ergonomics, controls, and 3-try reveal', () => {
  test('renders zero horizontal and vertical overflow across 411x816 and 360x800 in idle, hint, retry, and reveal states', async ({
    page,
  }, testInfo) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    for (const fixtureId of ['feel-half-time', 'feel-swing', 'feel-combined']) {
      await page.goto(`/#/dev/playground?fixture=${fixtureId}&chrome=lesson`, {
        waitUntil: 'domcontentloaded',
      });
      await expect(page.locator('[data-block-type="feel_matcher"]')).toBeVisible();
      await assertFeelErgonomics(page);
    }

    // Worst-case feel-combined: open hint overlay, retry banner, and 3-try reveal.
    await page.getByTestId('feel-hint-btn').click();
    await expect(page.getByTestId('feel-hint-overlay')).toBeVisible();
    await page.getByTestId('feel-hint-more').click();
    await assertFeelErgonomics(page);
    await page.getByTestId('feel-hint-close').click();
    await expect(page.getByTestId('feel-hint-overlay')).toBeHidden();

    // Retry attempt 1.
    await page.getByTestId('block-primary-cta').click();
    await expect(page.getByTestId('feedback-banner')).toContainText('too fast');
    await assertFeelErgonomics(page);

    const brainDir = process.env.SAVE_BRAIN_SCREENSHOTS_DIR;
    if (brainDir) {
      await page.screenshot({
        path: path.join(brainDir, `feel-matcher-${testInfo.project.name}.png`),
        fullPage: false,
      });
    }

    // 3-try reveal snaps controls to targetBpm (92) and targetSwingPreset (pocket).
    await page.getByTestId('block-primary-cta').click();
    await page.getByTestId('block-primary-cta').click();
    await expect(page.getByTestId('feedback-banner')).toContainText('answer revealed');
    await expect(page.getByTestId('feel-bpm-readout')).toContainText('92 bpm');
    await expect(page.getByTestId('feel-swing-pocket')).toHaveAttribute('aria-checked', 'true');
    await assertFeelErgonomics(page);

    await page.getByTestId('block-primary-cta').click();
    const rawResult = await page.getByTestId('playground-last-result').textContent();
    expect(JSON.parse(rawResult ?? '{}')).toEqual({
      passed: false,
      attempts: 3,
      diagnosticTag: 'tempo_too_fast',
    });

    expect(pageErrors).toEqual([]);
  });

  test('handles discrete BPM steppers, ÷2/×2 octave flip bounds, swing preset selection, and mutual-exclusion audio', async ({
    page,
  }) => {
    await page.goto('/#/dev/playground?fixture=feel-half-time&chrome=lesson', {
      waitUntil: 'domcontentloaded',
    });
    const readout = page.getByTestId('feel-bpm-readout');
    await expect(readout).toContainText('80 bpm');

    // Stepper -10 -> 70, ÷2 -> 40 (clamped at 40 even after -5).
    await page.getByTestId('feel-bpm-minus-10').click();
    await expect(readout).toContainText('70 bpm');
    await page.getByTestId('feel-bpm-half').click();
    await expect(readout).toContainText('40 bpm');
    await page.getByTestId('feel-bpm-minus-5').click();
    await expect(readout).toContainText('40 bpm');

    // Dial to 75 bpm, then ×2 octave flip -> 150 bpm (within 148 ± 12 target tolerance).
    await page.getByTestId('feel-bpm-plus-10').click();
    await page.getByTestId('feel-bpm-plus-10').click();
    await page.getByTestId('feel-bpm-plus-10').click();
    await page.getByTestId('feel-bpm-plus-5').click();
    await expect(readout).toContainText('75 bpm');

    await page.getByTestId('feel-bpm-double').click();
    await expect(readout).toContainText('150 bpm');

    // Verify upper clamp at 220 bpm and restore to 150 bpm.
    await page.getByTestId('feel-bpm-double').click();
    await expect(readout).toContainText('220 bpm');
    await page.getByTestId('feel-bpm-half').click();
    await expect(readout).toContainText('110 bpm');
    for (let i = 0; i < 4; i += 1) {
      await page.getByTestId('feel-bpm-plus-10').click();
    }
    await expect(readout).toContainText('150 bpm');

    // Mutual-exclusion play target vs play mine.
    const playTarget = page.getByTestId('feel-play-target');
    const playMine = page.getByTestId('feel-play-mine');
    await playTarget.click();
    await expect(playTarget).toContainText('stop target');
    await playMine.click();
    await expect(playMine).toContainText('stop mine');
    await expect(playTarget).toContainText('play target');
    await playMine.click();
    await expect(playMine).toContainText('play mine');

    // Check passes on attempt 1.
    await page.getByTestId('block-primary-cta').click();
    await expect(page.getByTestId('feedback-banner')).toContainText('match');
    await page.getByTestId('block-primary-cta').click();
    expect(JSON.parse((await page.getByTestId('playground-last-result').textContent()) ?? '{}')).toEqual(
      {
        passed: true,
        attempts: 1,
      },
    );

    // Swing preset selection on feel-swing.
    await page.goto('/#/dev/playground?fixture=feel-swing&chrome=lesson', {
      waitUntil: 'domcontentloaded',
    });
    await expect(page.getByTestId('feel-swing-straight')).toHaveAttribute('aria-checked', 'true');
    await page.getByTestId('feel-swing-pocket').click();
    await expect(page.getByTestId('feel-swing-pocket')).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByTestId('feel-swing-straight')).toHaveAttribute('aria-checked', 'false');

    await page.getByTestId('block-primary-cta').click();
    await expect(page.getByTestId('feedback-banner')).toContainText('match');
  });
});
