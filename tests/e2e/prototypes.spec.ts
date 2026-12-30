import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';

const MIN_TOUCH_TARGET_PX = 47.5;
const BASE_PATH = '/prototypes/home-map-overlay';

const PROTOTYPE_PAGES = ['index.html', 'option-a.html', 'option-b.html', 'option-c.html'] as const;
const OPTION_PAGES = ['option-a.html', 'option-b.html', 'option-c.html'] as const;

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

function boxesOverlap(a: Box, b: Box): boolean {
  const overlapX = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const overlapY = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return overlapX > 2 && overlapY > 2;
}

async function assertNoOverflowAndTargets(page: Page, pageName: string): Promise<void> {
  const dims = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    scrollHeight: document.documentElement.scrollHeight,
    innerHeight: window.innerHeight,
  }));
  expect(dims.scrollWidth, `${pageName} horizontal overflow`).toBeLessThanOrEqual(dims.innerWidth);
  if (pageName !== 'index.html') {
    expect(dims.scrollHeight, `${pageName} vertical overflow`).toBeLessThanOrEqual(dims.innerHeight);
  }

  const controls = page.locator('button:visible, a[href]:visible');
  const count = await controls.count();
  expect(count, `${pageName} should expose interactive controls`).toBeGreaterThan(0);
  for (let i = 0; i < count; i += 1) {
    const el: Locator = controls.nth(i);
    const box = await el.boundingBox();
    if (!box) continue;
    const label = (await el.getAttribute('data-testid')) ?? (await el.textContent())?.trim() ?? `#${i}`;
    expect(box.height, `${pageName} height of "${label}"`).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
    expect(box.width, `${pageName} width of "${label}"`).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
  }
}

async function assertZeroErrors(page: Page, action: () => Promise<void>): Promise<void> {
  const errors: string[] = [];
  const onPageError = (err: Error) => errors.push(`pageerror: ${err.message}`);
  const onConsole = (msg: { type: () => string; text: () => string }) => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
  };
  page.on('pageerror', onPageError);
  page.on('console', onConsole);
  try {
    await action();
  } finally {
    page.off('pageerror', onPageError);
    page.off('console', onConsole);
  }
  expect(errors, 'unexpected browser errors').toEqual([]);
}

test.describe('design prototypes under public/prototypes/home-map-overlay/', () => {
  test('built dist/sw.js excludes prototypes/ from precache and navigateFallbackDenylist', async () => {
    const swPath = path.resolve(process.cwd(), 'dist/sw.js');
    expect(existsSync(swPath), 'dist/sw.js should exist after build').toBe(true);
    const sw = readFileSync(swPath, 'utf8');
    expect(sw).not.toContain('prototypes/home-map-overlay');
    expect(sw).not.toContain('prototypes/');
    expect(sw).toMatch(/denylist.*prototypes/i);
  });

  for (const file of PROTOTYPE_PAGES) {
    test(`${file} renders cleanly with zero overflow and >=48px controls`, async ({ page }) => {
      await assertZeroErrors(page, async () => {
        const query = file === 'index.html' ? '' : '?clean=1';
        await page.goto(`${BASE_PATH}/${file}${query}`, { waitUntil: 'networkidle' });
        await assertNoOverflowAndTargets(page, file);
        if (file !== 'index.html') {
          await expect(page.locator('.course-map-svg')).toBeVisible();
          await expect(page.getByTestId('bottom-nav')).toBeVisible();
        }
      });
    });
  }

  for (const file of OPTION_PAGES) {
    test(`${file} non-occluding node tap keeps tempo tower uncovered and lights violet side-rail`, async ({
      page,
    }) => {
      await assertZeroErrors(page, async () => {
        await page.goto(`${BASE_PATH}/${file}?clean=1`, { waitUntil: 'networkidle' });
        const towerBtn = page.getByTestId('map-node-u1-tempo-feel-framing');
        await expect(towerBtn).toBeVisible();
        await towerBtn.click();

        const inspector = page.getByTestId('node-inspector');
        await expect(inspector).toBeVisible();
        await page.waitForTimeout(450);

        const activeRails = page.locator('[data-siderail-active]');
        await expect(activeRails.first()).toBeVisible();

        const towerBox = await towerBtn.boundingBox();
        const inspBox = await inspector.boundingBox();
        expect(towerBox).not.toBeNull();
        expect(inspBox).not.toBeNull();
        expect(
          boxesOverlap(towerBox!, inspBox!),
          `${file} inspector (${JSON.stringify(inspBox)}) must not overlap tapped tower (${JSON.stringify(towerBox)})`,
        ).toBe(false);
        await assertNoOverflowAndTargets(page, file);

        await page.keyboard.press('Escape');
        await expect(inspector).toHaveCount(0);
      });
    });
  }

  test('option-b.html docks on opposite vertical half for both lower-half and upper-half towers', async ({
    page,
  }) => {
    await assertZeroErrors(page, async () => {
      await page.goto(`${BASE_PATH}/option-b.html?clean=1`, { waitUntil: 'networkidle' });
      // Tapping tempo (framed in lower half) should dock inspector at top.
      const lowerTower = page.getByTestId('map-node-u1-tempo-feel-framing');
      await lowerTower.click();
      const inspector = page.getByTestId('node-inspector');
      await expect(inspector).toHaveAttribute('data-dock-side', 'top');
      await page.waitForTimeout(400);
      const lowerBox = await lowerTower.boundingBox();
      const topInspBox = await inspector.boundingBox();
      expect(boxesOverlap(lowerBox!, topInspBox!), 'top inspector must not cover lower tower').toBe(
        false,
      );

      // Tapping an upper-half tower (hat subdivisions, already framed above midpoint) should flip inspector to bottom.
      await page.getByTestId('inspector-close').click();
      const upperTower = page.getByTestId('map-node-u1-hat-subdivisions');
      await page.evaluate(() => {
        const vp = document.getElementById('map-viewport');
        const el = document.querySelector('[data-testid="map-node-u1-hat-subdivisions"]');
        if (!vp || !el) return;
        const vpRect = vp.getBoundingClientRect();
        const elRect = el.getBoundingClientRect();
        vp.scrollTop += elRect.top - vpRect.top - 170;
      });
      await page.waitForTimeout(100);
      await upperTower.click();
      await expect(inspector).toHaveAttribute('data-dock-side', 'bottom');
      await page.waitForTimeout(400);
      const upperBox = await upperTower.boundingBox();
      const botInspBox = await inspector.boundingBox();
      expect(
        boxesOverlap(upperBox!, botInspBox!),
        'bottom inspector must not cover upper tower',
      ).toBe(false);
    });
  });

  test('demo toolbar toggles scenario and light theme without overflow', async ({ page }) => {
    await assertZeroErrors(page, async () => {
      await page.goto(`${BASE_PATH}/option-a.html`, { waitUntil: 'networkidle' });
      await page.locator('#demo-toggle').click();
      await page.locator('[data-scenario="due"]').click();
      await expect(page.locator('#review-pill')).toContainText('2 due');
      await page.locator('[data-theme-choice="light"]').click();
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
      await assertNoOverflowAndTargets(page, 'option-a.html');
    });
  });
});
