import { expect, test } from '@playwright/test';

const MIN_TOUCH_TARGET_PX = 47.5; // allows high-DPR fractional rounding of 48 CSS px

test('home fits viewport without overflow and pins bottom-nav flush at bottom', async ({ page }) => {
  await page.goto('/#/', { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('home-screen')).toBeVisible();
  const nav = page.getByTestId('bottom-nav');
  await expect(nav).toBeVisible();

  const metrics = await page.evaluate(() => ({
    appHeight: document.documentElement.style.getPropertyValue('--app-height'),
    innerHeight: window.innerHeight,
    innerWidth: window.innerWidth,
    scrollHeight: document.documentElement.scrollHeight,
    scrollWidth: document.documentElement.scrollWidth,
  }));

  expect(metrics.appHeight).toBe(`${metrics.innerHeight}px`);
  expect(metrics.scrollHeight).toBeLessThanOrEqual(metrics.innerHeight);
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);

  const navBox = await nav.boundingBox();
  expect(navBox).not.toBeNull();
  expect(Math.abs(navBox!.y + navBox!.height - metrics.innerHeight)).toBeLessThanOrEqual(1);

  const buttons = nav.locator('button');
  await expect(buttons).toHaveCount(4);
  for (let i = 0; i < 4; i += 1) {
    const box = await buttons.nth(i).boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
    expect(box!.height).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
    expect(box!.x).toBeGreaterThanOrEqual(-0.5);
    expect(box!.y).toBeGreaterThanOrEqual(-0.5);
    expect(box!.x + box!.width).toBeLessThanOrEqual(metrics.innerWidth + 0.5);
    expect(box!.y + box!.height).toBeLessThanOrEqual(metrics.innerHeight + 0.5);
  }

  const ctaBox = await page.getByTestId('start-lesson-cta').boundingBox();
  expect(ctaBox).not.toBeNull();
  expect(ctaBox!.y + ctaBox!.height).toBeLessThanOrEqual(navBox!.y + 0.5);
});

test('what\'s new scrolls independently while bottom-nav stays locked', async ({ page }) => {
  await page.goto('/#/', { waitUntil: 'domcontentloaded' });
  await page.getByTestId('nav-whats-new').click();
  const main = page.getByTestId('whats-new-screen');
  await expect(main).toBeVisible();
  const nav = page.getByTestId('bottom-nav');
  await expect(nav).toBeVisible();

  const navBefore = await nav.boundingBox();
  expect(navBefore).not.toBeNull();

  const scrollCheck = await main.evaluate((el) => {
    const before = {
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
    };
    el.scrollTop = el.scrollHeight;
    return {
      ...before,
      scrollTop: el.scrollTop,
      docScrollHeight: document.documentElement.scrollHeight,
      innerHeight: window.innerHeight,
    };
  });

  expect(scrollCheck.scrollHeight).toBeGreaterThan(scrollCheck.clientHeight);
  expect(scrollCheck.scrollTop).toBeGreaterThan(0);
  expect(scrollCheck.docScrollHeight).toBeLessThanOrEqual(scrollCheck.innerHeight);

  const navAfter = await nav.boundingBox();
  expect(navAfter).not.toBeNull();
  expect(Math.abs(navAfter!.y - navBefore!.y)).toBeLessThanOrEqual(0.5);
  expect(Math.abs(navAfter!.height - navBefore!.height)).toBeLessThanOrEqual(0.5);
  expect(Math.abs(navAfter!.y + navAfter!.height - scrollCheck.innerHeight)).toBeLessThanOrEqual(
    1,
  );

  const lastEntry = main.locator('.change-list article').last();
  await expect(lastEntry).toBeVisible();
  const lastBox = await lastEntry.boundingBox();
  expect(lastBox).not.toBeNull();
  expect(lastBox!.y + lastBox!.height).toBeLessThanOrEqual(navAfter!.y + 0.5);
});

test('settings scrolls bottom links cleanly above locked bottom-nav', async ({ page }) => {
  await page.goto('/#/', { waitUntil: 'domcontentloaded' });
  await page.getByTestId('nav-settings').click();
  const main = page.getByTestId('settings-screen');
  await expect(main).toBeVisible();
  const nav = page.getByTestId('bottom-nav');
  await expect(nav).toBeVisible();

  const navBefore = await nav.boundingBox();
  expect(navBefore).not.toBeNull();

  const scrollCheck = await main.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
    return {
      scrollTop: el.scrollTop,
      docScrollHeight: document.documentElement.scrollHeight,
      innerHeight: window.innerHeight,
    };
  });

  expect(scrollCheck.scrollTop).toBeGreaterThan(0);
  expect(scrollCheck.docScrollHeight).toBeLessThanOrEqual(scrollCheck.innerHeight);

  const navAfter = await nav.boundingBox();
  expect(navAfter).not.toBeNull();
  expect(Math.abs(navAfter!.y - navBefore!.y)).toBeLessThanOrEqual(0.5);
  expect(Math.abs(navAfter!.y + navAfter!.height - scrollCheck.innerHeight)).toBeLessThanOrEqual(
    1,
  );

  for (const locator of [
    page.getByTestId('settings-open-playbook'),
    page.getByRole('button', { name: /open block playground/i }),
  ]) {
    await expect(locator).toBeVisible();
    const box = await locator.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.y).toBeGreaterThanOrEqual(-0.5);
    expect(box!.y + box!.height).toBeLessThanOrEqual(navAfter!.y + 0.5);
  }
});

test('dynamic viewport resize updates --app-height and keeps bottom-nav flush', async ({ page }) => {
  await page.goto('/#/', { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('home-screen')).toBeVisible();
  const nav = page.getByTestId('bottom-nav');
  await expect(nav).toBeVisible();

  await page.setViewportSize({ width: 411, height: 740 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.style.getPropertyValue('--app-height')))
    .toBe('740px');

  const docHeight = await page.evaluate(() => document.documentElement.scrollHeight);
  expect(docHeight).toBeLessThanOrEqual(740);

  const navBox = await nav.boundingBox();
  expect(navBox).not.toBeNull();
  expect(Math.abs(navBox!.y + navBox!.height - 740)).toBeLessThanOrEqual(1);
});

test('feedback sheet opened from settings fits within window height', async ({ page }) => {
  await page.goto('/#/settings', { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('settings-screen')).toBeVisible();
  await page.getByTestId('settings-send-feedback-button').click();

  const sheet = page.getByTestId('feedback-sheet');
  await expect(sheet).toBeVisible();
  const innerHeight = await page.evaluate(() => window.innerHeight);
  const box = await sheet.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.y).toBeGreaterThanOrEqual(-0.5);
  expect(box!.height).toBeLessThanOrEqual(innerHeight + 0.5);
  expect(box!.y + box!.height).toBeLessThanOrEqual(innerHeight + 0.5);
});
