import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';

const MIN_TOUCH_TARGET_PX = 47.5;

async function assertKeyboardErgonomics(
  page: Page,
  options: { checkVertical?: boolean; checkBottomCta?: boolean } = {},
): Promise<void> {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    scrollHeight: document.documentElement.scrollHeight,
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight,
  }));

  expect(metrics.scrollWidth, 'zero horizontal overflow').toBeLessThanOrEqual(metrics.innerWidth);
  if (options.checkVertical) {
    expect(metrics.scrollHeight, 'zero vertical overflow').toBeLessThanOrEqual(metrics.innerHeight);
  }

  const buttons = page.locator('[data-block-type="piano_keyboard"] button:visible');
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

  // Verify zero bounding-box overlap between neighboring black-key wrappers on each tier.
  const tiers = page.locator('[data-block-type="piano_keyboard"] .kb-tier:visible');
  const tierCount = await tiers.count();
  for (let t = 0; t < tierCount; t += 1) {
    const blackBtns = tiers.nth(t).locator('button[data-key-color="black"]');
    const bCount = await blackBtns.count();
    const boxes: Array<{ x: number; width: number; id: string }> = [];
    for (let i = 0; i < bCount; i += 1) {
      const btn = blackBtns.nth(i);
      const box = await btn.boundingBox();
      if (box) {
        boxes.push({
          x: box.x,
          width: box.width,
          id: (await btn.getAttribute('data-testid')) ?? `black-${i}`,
        });
      }
    }
    boxes.sort((a, b) => a.x - b.x);
    for (let i = 0; i < boxes.length - 1; i += 1) {
      const left = boxes[i]!;
      const right = boxes[i + 1]!;
      expect(
        left.x + left.width,
        `black keys ${left.id} and ${right.id} must not overlap`,
      ).toBeLessThanOrEqual(right.x + 0.5);
    }
  }

  if (options.checkBottomCta) {
    const ctaBox = await page.getByTestId('block-primary-cta').boundingBox();
    expect(ctaBox).not.toBeNull();
    if (ctaBox) {
      expect(ctaBox.y).toBeGreaterThanOrEqual(metrics.innerHeight * (2 / 3));
      expect(ctaBox.y + ctaBox.height).toBeLessThanOrEqual(metrics.innerHeight);
    }
  }
}

test.describe('piano_keyboard mobile ergonomics, interactions, and 3-try reveal', () => {
  test('verifies all 4 fixtures in ?chrome=lesson and default #/dev/playground across 411x816 and 360x800', async ({
    page,
  }, testInfo) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    const fixtures = [
      'kb-ear-degree-1oct',
      'kb-scale-dorian-2oct',
      'kb-voice-leading-2oct',
      'kb-tentpole-visual',
    ];
    const brainDir = process.env.SAVE_BRAIN_SCREENSHOTS_DIR;

    for (const fixtureId of fixtures) {
      await page.goto(`/#/dev/playground?fixture=${fixtureId}&chrome=lesson`, {
        waitUntil: 'domcontentloaded',
      });
      await expect(page.locator('[data-block-type="piano_keyboard"]')).toBeVisible();
      await assertKeyboardErgonomics(page, { checkVertical: true, checkBottomCta: true });

      if (brainDir && (fixtureId === 'kb-scale-dorian-2oct' || fixtureId === 'kb-voice-leading-2oct')) {
        await page.screenshot({
          path: path.join(brainDir, `${fixtureId}-${testInfo.project.name}-dark.png`),
          fullPage: false,
        });
      }

      // Default playground wide-rail check (zero horizontal overflow).
      await page.goto(`/#/dev/playground?fixture=${fixtureId}`, {
        waitUntil: 'domcontentloaded',
      });
      await expect(page.locator('[data-block-type="piano_keyboard"]')).toBeVisible();
      await assertKeyboardErgonomics(page, { checkVertical: false, checkBottomCta: false });
    }

    // Light theme screenshot on worst-case kb-scale-dorian-2oct.
    await page.goto('/#/dev/playground?fixture=kb-scale-dorian-2oct&chrome=lesson', {
      waitUntil: 'domcontentloaded',
    });
    await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
    await assertKeyboardErgonomics(page, { checkVertical: true, checkBottomCta: true });
    if (brainDir) {
      await page.screenshot({
        path: path.join(brainDir, `kb-scale-dorian-2oct-${testInfo.project.name}-light.png`),
        fullPage: false,
      });
    }

    expect(pageErrors).toEqual([]);
  });

  test('verifies unobstructed inner white-key clicks, drone/clear, previousVoicing pinning, maxSelected, tentpole, and 3-try reveal', async ({
    page,
  }) => {
    // 1. Inner white-key clicks (D=50, G=55, A=57) unobstructed on 2oct_stacked & drone/clear controls.
    await page.goto('/#/dev/playground?fixture=kb-scale-dorian-2oct&chrome=lesson', {
      waitUntil: 'domcontentloaded',
    });
    await expect(page.getByTestId('kb-minimap')).toBeVisible();
    await expect(page.getByTestId('kb-drone-btn')).toBeVisible();
    await expect(page.getByTestId('kb-clear-btn')).toBeVisible();

    await page.getByTestId('kb-drone-btn').click();
    await expect(page.getByTestId('kb-drone-btn')).toHaveAttribute('aria-pressed', 'true');

    // Open hint overlay and verify zero overflow.
    await page.getByTestId('kb-hint-btn').click();
    await expect(page.getByTestId('kb-hint-overlay')).toBeVisible();
    await page.getByTestId('kb-hint-more').click();
    await assertKeyboardErgonomics(page, { checkVertical: true, checkBottomCta: true });
    await page.getByTestId('kb-hint-close').click();

    // Clear and tap inner white keys D3 (50), G3 (55), A3 (57) directly by default click.
    await page.getByTestId('kb-clear-btn').click();
    await expect(page.getByTestId('kb-note-counter')).toContainText('0 notes');
    await page.getByTestId('kb-key-50').click();
    await page.getByTestId('kb-key-55').click();
    await page.getByTestId('kb-key-57').click();
    await expect(page.getByTestId('kb-key-50')).toHaveAttribute('data-selected', 'true');
    await expect(page.getByTestId('kb-key-55')).toHaveAttribute('data-selected', 'true');
    await expect(page.getByTestId('kb-key-57')).toHaveAttribute('data-selected', 'true');
    await expect(page.getByTestId('kb-note-counter')).toContainText('3 notes');

    // 2. Voice leading: previousVoicing ghost pinning + maxSelected cap + 3-try reveal.
    await page.goto('/#/dev/playground?fixture=kb-voice-leading-2oct&chrome=lesson', {
      waitUntil: 'domcontentloaded',
    });
    const c4 = page.getByTestId('kb-key-60');
    await expect(c4).toHaveAttribute('data-ghost', 'true');
    await expect(c4).toHaveAttribute('data-ghost-pinned', 'false');
    await c4.click();
    await expect(c4).toHaveAttribute('data-ghost-pinned', 'true');

    // Pick 2 wrong notes (E4=64, G4=67) to hit maxSelected (3), then try adding F4 (65) -> cap warning.
    await page.getByTestId('kb-key-64').click();
    await page.getByTestId('kb-key-67').click();
    await page.getByTestId('kb-key-65').click();
    await expect(page.getByTestId('kb-note-counter')).toContainText('max');

    // 3-try reveal emits exact BlockResult.
    await page.getByTestId('block-primary-cta').click();
    await expect(page.getByTestId('feedback-banner')).toBeVisible();
    await page.getByTestId('block-primary-cta').click();
    await page.getByTestId('block-primary-cta').click();
    await expect(page.getByTestId('feedback-banner')).toContainText('answer revealed');
    await page.getByTestId('block-primary-cta').click();
    expect(JSON.parse((await page.getByTestId('playground-last-result').textContent()) ?? '{}')).toEqual({
      passed: false,
      attempts: 3,
      diagnosticTag: 'keyboard_pitch_set_mismatch',
    });

    // 3. Visual tentpole drill (allowPlayTarget: false) omits play target button and passes on Eb3/Ab3/Bb3.
    await page.goto('/#/dev/playground?fixture=kb-tentpole-visual&chrome=lesson', {
      waitUntil: 'domcontentloaded',
    });
    await expect(page.getByTestId('kb-play-target')).toHaveCount(0);
    await page.getByTestId('kb-key-51').click(); // Eb3
    await page.getByTestId('kb-key-56').click(); // Ab3
    await page.getByTestId('kb-key-58').click(); // Bb3
    await page.getByTestId('block-primary-cta').click();
    await expect(page.getByTestId('feedback-banner')).toContainText('match');
    await page.getByTestId('block-primary-cta').click();
    expect(JSON.parse((await page.getByTestId('playground-last-result').textContent()) ?? '{}')).toEqual({
      passed: true,
      attempts: 1,
    });
  });
});
