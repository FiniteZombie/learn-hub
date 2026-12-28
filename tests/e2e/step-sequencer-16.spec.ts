import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';

const MIN_TOUCH_TARGET_PX = 47.5;

async function assertZeroOverflowAndErgonomics(page: Page): Promise<{
  innerWidth: number;
  innerHeight: number;
}> {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    scrollHeight: document.documentElement.scrollHeight,
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight,
  }));

  expect(metrics.scrollWidth, 'zero horizontal overflow').toBeLessThanOrEqual(metrics.innerWidth);
  expect(metrics.scrollHeight, 'zero vertical overflow').toBeLessThanOrEqual(metrics.innerHeight);

  const visibleButtons = page.locator('button:visible');
  const count = await visibleButtons.count();
  expect(count).toBeGreaterThan(0);

  for (let i = 0; i < count; i += 1) {
    const button = visibleButtons.nth(i);
    const box = await button.boundingBox();
    if (!box) continue;
    const label =
      (await button.getAttribute('data-testid')) ??
      (await button.getAttribute('aria-label')) ??
      (await button.textContent())?.trim() ??
      `button-${i}`;
    expect(box.height, `button "${label}" height >= 47.5px`).toBeGreaterThanOrEqual(
      MIN_TOUCH_TARGET_PX,
    );
    expect(box.width, `button "${label}" width >= 47.5px`).toBeGreaterThanOrEqual(
      MIN_TOUCH_TARGET_PX,
    );
  }

  const cta = page.getByTestId('block-primary-cta');
  await expect(cta).toBeVisible();
  const ctaBox = await cta.boundingBox();
  expect(ctaBox).not.toBeNull();
  if (ctaBox) {
    expect(ctaBox.y, 'primary CTA sits in bottom third').toBeGreaterThanOrEqual(
      metrics.innerHeight * (2 / 3),
    );
    expect(ctaBox.y + ctaBox.height, 'primary CTA fits inside viewport').toBeLessThanOrEqual(
      metrics.innerHeight,
    );
  }

  return { innerWidth: metrics.innerWidth, innerHeight: metrics.innerHeight };
}

async function longPressCell(page: Page, testId: string): Promise<{ contextMenuPrevented: boolean }> {
  const cell = page.getByTestId(testId);
  const box = await cell.boundingBox();
  expect(box).not.toBeNull();
  const cx = box!.x + box!.width / 2;
  const cy = box!.y + box!.height / 2;

  await cell.dispatchEvent('pointerdown', {
    pointerId: 1,
    pointerType: 'touch',
    isPrimary: true,
    clientX: cx,
    clientY: cy,
    button: 0,
    buttons: 1,
  });

  const contextMenuPrevented = await cell.evaluate(
    (el, coords) => {
      const evt = new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        clientX: coords.x,
        clientY: coords.y,
      });
      el.dispatchEvent(evt);
      return evt.defaultPrevented;
    },
    { x: cx, y: cy },
  );

  await expect(page.getByTestId('seq-velocity-popover')).toBeVisible({ timeout: 1500 });

  // Simulate releasing finger after popover opens — must NOT toggle cell or dismiss popover.
  await cell.dispatchEvent('pointerup', {
    pointerId: 1,
    pointerType: 'touch',
    isPrimary: true,
    clientX: cx,
    clientY: cy,
    button: 0,
    buttons: 0,
  });

  return { contextMenuPrevented };
}

test.describe('step_sequencer_16 mobile geometry, overflow, touch, and grading', () => {
  test('fits 411x816 and 360x800 with exact 4x4 cell geometry and zero overflow across 1-bar, 4-track 2-bar, hint, retry, and reveal states', async ({
    page,
  }, testInfo) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    // 1. Inside #/dev/playground card (~70px cell width at 360x800, zero horizontal overflow).
    await page.goto('/#/dev/playground', { waitUntil: 'domcontentloaded' });
    await page.getByTestId('playground-tab-seq-2bar-fill').click();
    await expect(page.locator('[data-block-type="step_sequencer_16"]')).toBeVisible();

    const pgLayout = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(pgLayout.scrollWidth).toBeLessThanOrEqual(pgLayout.innerWidth);

    const pgCellBox = await page.getByTestId('seq-cell-0').boundingBox();
    expect(pgCellBox).not.toBeNull();
    if (pgLayout.innerWidth === 360) {
      expect(pgCellBox!.width).toBeGreaterThanOrEqual(67);
      expect(pgCellBox!.width).toBeLessThanOrEqual(72);
    } else {
      expect(pgCellBox!.width).toBeGreaterThanOrEqual(80);
      expect(pgCellBox!.width).toBeLessThanOrEqual(85);
    }

    // 2. 1-bar lesson chrome geometry & zero overflow.
    await page.goto('/#/dev/playground?fixture=seq-1bar-partial&chrome=lesson', {
      waitUntil: 'domcontentloaded',
    });
    await expect(page.locator('[data-block-type="step_sequencer_16"]')).toBeVisible();
    const { innerWidth } = await assertZeroOverflowAndErgonomics(page);

    const lessonCellBox = await page.getByTestId('seq-cell-0').boundingBox();
    expect(lessonCellBox).not.toBeNull();
    if (innerWidth === 411) {
      expect(lessonCellBox!.width).toBeGreaterThanOrEqual(86);
      expect(lessonCellBox!.width).toBeLessThanOrEqual(91);
    } else if (innerWidth === 360) {
      expect(lessonCellBox!.width).toBeGreaterThanOrEqual(72);
      expect(lessonCellBox!.width).toBeLessThanOrEqual(78);
    }

    // 3. 4-track 2-bar worst-case lesson chrome across idle, open-hint-overlay, retry-error, and 3-try-reveal.
    await page.goto('/#/dev/playground?fixture=seq-2bar-fill&chrome=lesson', {
      waitUntil: 'domcontentloaded',
    });
    await expect(page.locator('[data-block-type="step_sequencer_16"]')).toBeVisible();
    await expect(page.locator('.seq-phase-bar1')).toHaveText('bar 1 · base (locked)');
    await expect(page.locator('.seq-phase-bar2')).toHaveText('bar 2 · your fill');
    await assertZeroOverflowAndErgonomics(page);

    // Open hint overlay and reveal all hints without causing vertical overflow.
    await page.getByTestId('seq-hint-btn').click();
    await expect(page.getByTestId('seq-hint-overlay')).toBeVisible();
    await page.getByTestId('seq-hint-more').click();
    await page.getByTestId('seq-hint-more').click();
    await assertZeroOverflowAndErgonomics(page);
    await page.getByTestId('seq-hint-close').click();
    await expect(page.getByTestId('seq-hint-overlay')).toBeHidden();

    // Retry-error state (attempt 1).
    await page.getByTestId('block-primary-cta').click();
    await expect(page.getByTestId('feedback-banner')).toBeVisible();
    await assertZeroOverflowAndErgonomics(page);

    const brainDir = process.env.SAVE_BRAIN_SCREENSHOTS_DIR;
    if (brainDir) {
      await page.screenshot({
        path: path.join(brainDir, `step-sequencer-2bar-${testInfo.project.name}.png`),
        fullPage: false,
      });
    }

    // 3-try reveal state (attempts 2 and 3).
    await page.getByTestId('block-primary-cta').click();
    await page.getByTestId('block-primary-cta').click();
    await expect(page.getByTestId('feedback-banner')).toContainText('answer revealed');
    await expect(page.getByTestId('block-primary-cta')).toHaveText('continue');
    await assertZeroOverflowAndErgonomics(page);

    expect(pageErrors).toEqual([]);
  });

  test('supports tap toggle, 350ms long-press velocity picker without contextmenu, mutual-exclusion 2-bar audio, shape error markers, and 3-try reveal result', async ({
    page,
  }) => {
    await page.goto('/#/dev/playground?fixture=seq-1bar-velocity&chrome=lesson', {
      waitUntil: 'domcontentloaded',
    });
    await expect(page.locator('[data-block-type="step_sequencer_16"]')).toBeVisible();

    // Uppercase X velocity token must not be lowercased by CSS text-transform.
    const accentChip = page.locator('.seq-chip-accent');
    await expect(accentChip).toContainText('X / x / g');
    const chipTextTransform = await accentChip.evaluate((el) => getComputedStyle(el).textTransform);
    expect(chipTextTransform).toBe('none');

    // Tap toggles . <-> x.
    const cell0 = page.getByTestId('seq-cell-0');
    await expect(cell0).toHaveAttribute('data-velocity', '.');
    await cell0.click();
    await expect(cell0).toHaveAttribute('data-velocity', 'x');
    await cell0.click();
    await expect(cell0).toHaveAttribute('data-velocity', '.');

    // >= 350ms hold opens velocity picker with contextmenu prevented and stays open on finger release.
    const { contextMenuPrevented } = await longPressCell(page, 'seq-cell-0');
    expect(contextMenuPrevented).toBe(true);
    await expect(page.getByTestId('seq-velocity-popover')).toBeVisible();
    await expect(cell0).toHaveAttribute('data-velocity', '.');

    // Popover fits inside viewport and every option button meets >= 47.5px.
    const popBox = await page.getByTestId('seq-velocity-popover').boundingBox();
    const vpWidth = await page.evaluate(() => window.innerWidth);
    expect(popBox).not.toBeNull();
    expect(popBox!.x).toBeGreaterThanOrEqual(8);
    expect(popBox!.x + popBox!.width).toBeLessThanOrEqual(vpWidth - 8);

    for (const token of ['X', 'x', 'g', '.']) {
      const btnBox = await page.getByTestId(`seq-vel-${token}`).boundingBox();
      expect(btnBox).not.toBeNull();
      expect(btnBox!.height).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
      expect(btnBox!.width).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
    }

    // Pick accent X.
    await page.getByTestId('seq-vel-X').click();
    await expect(page.getByTestId('seq-velocity-popover')).toBeHidden();
    await expect(cell0).toHaveAttribute('data-velocity', 'X');

    // Very next tap on another cell must NOT be swallowed after long-press.
    const cell7 = page.getByTestId('seq-cell-7');
    await cell7.click();
    await expect(cell7).toHaveAttribute('data-velocity', 'x');

    // Long-press col-3 cell (step 15) to verify right-edge clamping and pick ghost g.
    await longPressCell(page, 'seq-cell-15');
    const rightPopBox = await page.getByTestId('seq-velocity-popover').boundingBox();
    expect(rightPopBox).not.toBeNull();
    expect(rightPopBox!.x + rightPopBox!.width).toBeLessThanOrEqual(vpWidth - 8);
    await page.getByTestId('seq-vel-g').click();
    const cell15 = page.getByTestId('seq-cell-15');
    await expect(cell15).toHaveAttribute('data-velocity', 'g');

    // Verify X / x / g / . differ by shape, size, and fill (never color alone).
    const tokenShapes = await page.evaluate(() => {
      const xAcc = document.querySelector('[data-testid="seq-cell-0"] .seq-token-X')!;
      const xNorm = document.querySelector('[data-testid="seq-cell-7"] .seq-token-x')!;
      const xGhost = document.querySelector('[data-testid="seq-cell-15"] .seq-token-g')!;
      const xRest = document.querySelector('[data-testid="seq-cell-1"] .seq-token-rest')!;
      const rect = (el: Element) => el.getBoundingClientRect();
      return {
        accentW: rect(xAcc).width,
        accentText: xAcc.textContent?.trim(),
        normW: rect(xNorm).width,
        ghostW: rect(xGhost).width,
        ghostBg: getComputedStyle(xGhost).backgroundColor,
        restW: rect(xRest).width,
      };
    });
    expect(tokenShapes.accentW).toBeGreaterThan(tokenShapes.normW);
    expect(tokenShapes.normW).toBeGreaterThan(tokenShapes.ghostW);
    expect(tokenShapes.ghostW).toBeGreaterThan(tokenShapes.restW);
    expect(tokenShapes.accentText).toBe('▲');
    expect(tokenShapes.ghostBg).toBe('rgba(0, 0, 0, 0)');

    // Tapping an active X or g cell clears directly to rest '.'.
    await cell0.click();
    await expect(cell0).toHaveAttribute('data-velocity', '.');
    await cell15.click();
    await expect(cell15).toHaveAttribute('data-velocity', '.');

    // Mutual-exclusion play target vs play mine and 2-bar phase strip on seq-2bar-fill.
    await page.goto('/#/dev/playground?fixture=seq-2bar-fill&chrome=lesson', {
      waitUntil: 'domcontentloaded',
    });
    const playTarget = page.getByTestId('seq-play-target');
    const playMine = page.getByTestId('seq-play-mine');

    await playTarget.click();
    await expect(playTarget).toContainText('stop target');
    await expect(playMine).toContainText('play mine');

    await playMine.click();
    await expect(playMine).toContainText('stop mine');
    await expect(playTarget).toContainText('play target');
    await expect
      .poll(async () =>
        page
          .locator('[data-block-type="step_sequencer_16"]')
          .evaluate((el) => el.classList.contains('is-bar1') || el.classList.contains('is-bar2')),
      )
      .toBe(true);

    await playMine.click();
    await expect(playMine).toContainText('play mine');

    // Shape-based wrong-answer markers (missing = dashed outline, extra = ×, wrong velocity = !) & 3-try reveal.
    await page.goto('/#/dev/playground?fixture=seq-reveal-badges&chrome=lesson', {
      waitUntil: 'domcontentloaded',
    });
    // Kick starts matching "X...|....|X...|....": clear step 0 (missing) and add step 4 (extra).
    await page.getByTestId('seq-cell-0').click();
    await page.getByTestId('seq-cell-4').click();

    await page.getByTestId('block-primary-cta').click();

    const missingCell = page.getByTestId('seq-cell-0');
    const extraCell = page.getByTestId('seq-cell-4');
    await expect(missingCell).toHaveAttribute('data-diff', 'missing');
    await expect(extraCell).toHaveAttribute('data-diff', 'extra');
    await expect(missingCell).toContainText('◌');
    await expect(extraCell).toContainText('×');

    const borderStyles = await page.evaluate(() => ({
      missing: getComputedStyle(document.querySelector('[data-testid="seq-cell-0"]')!)
        .borderTopStyle,
      extra: getComputedStyle(document.querySelector('[data-testid="seq-cell-4"]')!).borderTopStyle,
    }));
    expect(borderStyles.missing).toBe('dashed');
    expect(borderStyles.extra).toBe('solid');

    // Unfocused track tabs show × (snare hit mismatch) and ! (hat velocity mismatch) badges.
    await expect(page.getByTestId('seq-track-tab-snare')).toContainText('×');
    await expect(page.getByTestId('seq-track-tab-hat')).toContainText('!');

    await page.getByTestId('seq-track-tab-hat').click();
    await expect(page.getByTestId('seq-cell-0')).toHaveAttribute('data-diff', 'wrong_velocity');
    await expect(page.getByTestId('seq-cell-0')).toContainText('!');

    // Attempt 2 -> retry, Attempt 3 -> revealed -> continue emits { passed: false, attempts: 3, diagnosticTag }.
    await page.getByTestId('block-primary-cta').click();
    await expect(page.getByTestId('feedback-banner')).toContainText('1 try left');

    await page.getByTestId('block-primary-cta').click();
    await expect(page.getByTestId('feedback-banner')).toContainText('answer revealed');
    await expect(page.getByTestId('seq-cell-0')).toHaveAttribute('data-velocity', 'X');

    await page.getByTestId('block-primary-cta').click();
    const rawResult = await page.getByTestId('playground-last-result').textContent();
    const parsed = JSON.parse(rawResult ?? '{}') as {
      passed?: boolean;
      attempts?: number;
      diagnosticTag?: string;
    };
    expect(parsed.passed).toBe(false);
    expect(parsed.attempts).toBe(3);
    expect(typeof parsed.diagnosticTag).toBe('string');
    expect(parsed.diagnosticTag!.length).toBeGreaterThan(0);
  });
});
