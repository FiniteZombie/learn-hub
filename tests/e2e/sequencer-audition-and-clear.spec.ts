import { expect, test, type Page } from '@playwright/test';

const MIN_TOUCH_TARGET_PX = 47.5;

async function assertZeroOverflow(page: Page): Promise<void> {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    scrollHeight: document.documentElement.scrollHeight,
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight,
  }));
  expect(metrics.scrollWidth, 'zero horizontal overflow').toBeLessThanOrEqual(metrics.innerWidth);
  expect(metrics.scrollHeight, 'zero vertical overflow').toBeLessThanOrEqual(metrics.innerHeight);
}

async function assertMinTouchTarget(page: Page, testId: string): Promise<void> {
  const box = await page.getByTestId(testId).boundingBox();
  expect(box, `${testId} bounding box`).not.toBeNull();
  expect(box!.width, `${testId} width >= 47.5px`).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
  expect(box!.height, `${testId} height >= 47.5px`).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
}

async function collectCellVelocities(page: Page, prefix: string): Promise<string> {
  const tokens: string[] = [];
  for (let i = 0; i < 16; i += 1) {
    const val = await page.getByTestId(`${prefix}-${i}`).getAttribute('data-velocity');
    tokens.push(val ?? '.');
  }
  return tokens.join('');
}

test.describe('track selector voice audition and sequencer clear actions', () => {
  test('track selectors audition cleanly while stopped and during active playback across sequencer, sandbox, and audio fixture', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    // 1. AudioEngineFixture (#/dev/playground): stopped + active loop track taps trigger audition cleanly.
    await page.goto('/#/dev/playground?fixture=audio-engine', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('audio-engine-fixture')).toBeVisible();
    await expect(page.getByTestId('audio-diag-audio-state')).toHaveText('uninitialized');

    await page.getByTestId('audio-fixture-track-snare').click();
    await expect(page.getByTestId('audio-fixture-track-snare')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('audio-diag-audio-state')).toHaveText('running');

    await page.getByTestId('audio-fixture-play').click();
    await expect(page.getByTestId('audio-fixture-play')).toContainText('stop loop');
    await expect
      .poll(async () => Number(await page.getByTestId('audio-diag-scheduled-steps').textContent()))
      .toBeGreaterThan(2);

    const stepsBeforeSwitch = Number(
      await page.getByTestId('audio-diag-scheduled-steps').textContent(),
    );
    await page.getByTestId('audio-fixture-track-kick').click();
    await page.getByTestId('audio-fixture-track-hat').click();
    await page.getByTestId('audio-fixture-track-tom').click();
    await expect(page.getByTestId('audio-fixture-track-tom')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('audio-fixture-play')).toContainText('stop loop');
    await expect
      .poll(async () => Number(await page.getByTestId('audio-diag-scheduled-steps').textContent()))
      .toBeGreaterThan(stepsBeforeSwitch);
    await expect(page.getByTestId('audio-diag-catchup-prevented')).toHaveText('0');
    await page.getByTestId('audio-fixture-play').click();

    // 2. StepSequencer16Block (#/dev/playground): track tabs switch and audition stopped + playing.
    await page.goto('/#/dev/playground?fixture=seq-2bar-fill&chrome=lesson', {
      waitUntil: 'domcontentloaded',
    });
    await expect(page.locator('[data-block-type="step_sequencer_16"]')).toBeVisible();
    await page.getByTestId('seq-track-tab-snare').click();
    await expect(page.getByTestId('seq-track-tab-snare')).toHaveAttribute('aria-selected', 'true');

    await page.getByTestId('seq-play-mine').click();
    await expect(page.getByTestId('seq-play-mine')).toContainText('stop mine');
    await page.getByTestId('seq-track-tab-kick').click();
    await expect(page.getByTestId('seq-track-tab-kick')).toHaveAttribute('aria-selected', 'true');
    await page.getByTestId('seq-track-tab-hat').click();
    await expect(page.getByTestId('seq-track-tab-hat')).toHaveAttribute('aria-selected', 'true');
    await page.getByTestId('seq-track-tab-tom').click();
    await expect(page.getByTestId('seq-track-tab-tom')).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByTestId('seq-play-mine')).toContainText('stop mine');
    await page.getByTestId('seq-play-mine').click();

    // 3. SandboxView (#/sandbox): 7-voice track chips switch and audition stopped + playing.
    await page.goto('/#/sandbox', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('sandbox-view')).toBeVisible();
    const sandboxMetrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(sandboxMetrics.scrollWidth, 'sandbox zero horizontal overflow').toBeLessThanOrEqual(
      sandboxMetrics.innerWidth,
    );

    await page.getByTestId('sandbox-track-clap').click();
    await expect(page.getByTestId('sandbox-track-clap')).toHaveAttribute('aria-pressed', 'true');

    await page.getByTestId('sandbox-play-toggle').click();
    await expect(page.getByTestId('sandbox-play-toggle')).toContainText('stop');
    for (const voice of ['kick', 'snare', 'hat', 'clap', 'open_hat', 'rim', 'tom']) {
      await page.getByTestId(`sandbox-track-${voice}`).click();
      await expect(page.getByTestId(`sandbox-track-${voice}`)).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    }
    await expect(page.getByTestId('sandbox-play-toggle')).toContainText('stop');
    await page.getByTestId('sandbox-play-toggle').click();

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('actions menu fits portrait viewports, clears track or all unlocked tracks preserving locked/bar1, and disables in terminal state', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/#/dev/playground?fixture=seq-2bar-fill&chrome=lesson', {
      waitUntil: 'domcontentloaded',
    });
    await expect(page.locator('[data-block-type="step_sequencer_16"]')).toBeVisible();
    await assertZeroOverflow(page);
    await assertMinTouchTarget(page, 'seq-actions-btn');

    const actionsBtn = page.getByTestId('seq-actions-btn');
    await expect(actionsBtn).toHaveAttribute('aria-haspopup', 'menu');
    await expect(actionsBtn).toHaveAttribute('aria-expanded', 'false');

    // Open menu on snare (unlocked), check layout + button sizes + labels.
    await page.getByTestId('seq-track-tab-snare').click();
    const snareBefore = await collectCellVelocities(page, 'seq-cell');
    expect(snareBefore).toContain('X');

    await actionsBtn.click();
    await expect(actionsBtn).toHaveAttribute('aria-expanded', 'true');
    const menu = page.getByTestId('seq-actions-menu');
    await expect(menu).toBeVisible();
    await assertZeroOverflow(page);
    await assertMinTouchTarget(page, 'seq-clear-track');
    await assertMinTouchTarget(page, 'seq-clear-all');
    await expect(page.getByTestId('seq-clear-track')).toHaveText('× clear snare');
    await expect(page.getByTestId('seq-clear-all')).toHaveText('× clear all');

    // Menu fits inside horizontal viewport bounds.
    const menuBox = await menu.boundingBox();
    const vpWidth = await page.evaluate(() => window.innerWidth);
    expect(menuBox).not.toBeNull();
    expect(menuBox!.x).toBeGreaterThanOrEqual(0);
    expect(menuBox!.x + menuBox!.width).toBeLessThanOrEqual(vpWidth);

    // Escape closes menu without clearing.
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(actionsBtn).toHaveAttribute('aria-expanded', 'false');
    expect(await collectCellVelocities(page, 'seq-cell')).toBe(snareBefore);

    // Tapping backdrop outside the menu dismisses it without clearing.
    await actionsBtn.click();
    await expect(menu).toBeVisible();
    await page.locator('.seq-popover-backdrop').click({ position: { x: 20, y: 400 } });
    await expect(menu).toBeHidden();
    expect(await collectCellVelocities(page, 'seq-cell')).toBe(snareBefore);

    // Android long-press contextmenu is prevented on the gear button.
    const contextMenuPrevented = await actionsBtn.evaluate((el) => {
      const evt = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
      el.dispatchEvent(evt);
      return evt.defaultPrevented;
    });
    expect(contextMenuPrevented).toBe(true);

    // Locked kick track disables clear-track but leaves clear-all enabled.
    await page.getByTestId('seq-track-tab-kick').click();
    const kickBefore = await collectCellVelocities(page, 'seq-cell');
    expect(kickBefore).toBe('X.......X.......');
    await actionsBtn.click();
    await expect(page.getByTestId('seq-clear-track')).toBeDisabled();
    await expect(page.getByTestId('seq-clear-all')).toBeEnabled();
    await page.keyboard.press('Escape');

    // Clear only snare while playing mine; hat stays populated and playback stays active.
    await page.getByTestId('seq-track-tab-snare').click();
    await page.getByTestId('seq-play-mine').click();
    await expect(page.getByTestId('seq-play-mine')).toContainText('stop mine');
    await actionsBtn.click();
    await page.getByTestId('seq-clear-track').click();
    await expect(menu).toBeHidden();
    expect(await collectCellVelocities(page, 'seq-cell')).toBe('................');
    await expect(page.getByTestId('seq-play-mine')).toContainText('stop mine');

    await page.getByTestId('seq-track-tab-hat').click();
    const hatBeforeAll = await collectCellVelocities(page, 'seq-cell');
    expect(hatBeforeAll).toContain('x');

    // Clear all resets unlocked tracks (hat/snare/tom) while preserving locked kick and bar1 context.
    const bar1DotsBefore = await page
      .locator('.seq-ov-bar1 .seq-ov-dot-X, .seq-ov-bar1 .seq-ov-dot-x')
      .count();
    await actionsBtn.click();
    await page.getByTestId('seq-clear-all').click();
    await expect(menu).toBeHidden();
    expect(await collectCellVelocities(page, 'seq-cell')).toBe('................');
    await expect(page.getByTestId('seq-play-mine')).toContainText('stop mine');

    const bar1DotsAfter = await page
      .locator('.seq-ov-bar1 .seq-ov-dot-X, .seq-ov-bar1 .seq-ov-dot-x')
      .count();
    expect(bar1DotsAfter).toBe(bar1DotsBefore);

    await page.getByTestId('seq-track-tab-kick').click();
    expect(await collectCellVelocities(page, 'seq-cell')).toBe(kickBefore);
    await page.getByTestId('seq-play-mine').click();

    // Terminal state (3 failed attempts -> revealed) disables actions button.
    await page.getByTestId('block-primary-cta').click();
    await page.getByTestId('block-primary-cta').click();
    await page.getByTestId('block-primary-cta').click();
    await expect(page.getByTestId('feedback-banner')).toContainText('answer revealed');
    await expect(actionsBtn).toBeDisabled();

    expect(pageErrors).toEqual([]);
  });
});
