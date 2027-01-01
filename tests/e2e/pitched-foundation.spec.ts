import { expect, test, type Page } from '@playwright/test';

const MIN_TOUCH_TARGET_PX = 47.5;

async function assertNoOverflowAndTargets(page: Page): Promise<void> {
  const layout = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(layout.scrollWidth, 'page should not overflow horizontally').toBeLessThanOrEqual(
    layout.innerWidth,
  );

  const buttons = page.locator('button:visible');
  const count = await buttons.count();
  for (let i = 0; i < count; i += 1) {
    const button = buttons.nth(i);
    const box = await button.boundingBox();
    if (!box) continue;
    const label = (await button.getAttribute('data-testid')) ?? (await button.textContent()) ?? 'button';
    expect(box.height, `${label} height`).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
  }
}

test('pitched callout, multiple choice keyboardPreview, and audio A/B fixtures work cleanly', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(String(err)));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  // 1. Pitched markdown_callout
  await page.goto('/#/dev/playground?fixture=callout-pitched&chrome=lesson', {
    waitUntil: 'domcontentloaded',
  });
  await expect(page.getByTestId('keyboard-preview')).toBeVisible();
  await assertNoOverflowAndTargets(page);
  await page.getByTestId('play-audio-preview').click();
  await page.getByTestId('block-primary-cta').click();
  await expect(page.getByTestId('playground-last-result')).toContainText('"passed": true');

  // 2. Pitched multiple_choice with 2oct_stacked keyboardPreview
  await page.goto('/#/dev/playground?fixture=mc-pitched-kb&chrome=lesson', {
    waitUntil: 'domcontentloaded',
  });
  await expect(page.getByTestId('keyboard-preview')).toBeVisible();
  await assertNoOverflowAndTargets(page);
  await page.getByTestId('play-question-audio').click();
  await page.getByTestId('mc-option-minor-triad').click();
  await page.getByTestId('block-primary-cta').click();
  await expect(page.getByTestId('block-primary-cta')).toHaveText(/continue/i);

  // 3. Pitched audio_ab_compare
  await page.goto('/#/dev/playground?fixture=ab-pitched&chrome=lesson', {
    waitUntil: 'domcontentloaded',
  });
  await assertNoOverflowAndTargets(page);
  await page.getByTestId('play-clip-a').click();
  await page.getByTestId('play-clip-b').click();
  await page.getByTestId('choose-clip-b').click();
  await page.getByTestId('block-primary-cta').click();
  await expect(page.getByTestId('block-primary-cta')).toHaveText(/continue/i);

  expect(errors).toEqual([]);
});

test('keyboardPreview renders cleanly in light theme without overflow', async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem('learn-hub-theme', 'light');
    document.documentElement.dataset.theme = 'light';
  });
  await page.goto('/#/dev/playground?fixture=mc-pitched-kb&chrome=lesson', {
    waitUntil: 'domcontentloaded',
  });
  await expect(page.getByTestId('keyboard-preview')).toBeVisible();
  await assertNoOverflowAndTargets(page);
});
