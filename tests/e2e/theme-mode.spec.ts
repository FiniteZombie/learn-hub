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

test.describe('OLED dark theme, neon tokens, and dark/light/system toggle', () => {
  test('defaults to OLED black dark theme, exposes neon tokens, persists light, and follows system preference', async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/#/', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('home-screen')).toBeVisible();

    // Fresh boot must default to OLED dark regardless of OS light preference.
    const initial = await page.evaluate(() => {
      const rootStyle = getComputedStyle(document.documentElement);
      const neonTokens = {
        cyan: rootStyle.getPropertyValue('--neon-cyan').trim(),
        blue: rootStyle.getPropertyValue('--neon-blue').trim(),
        magenta: rootStyle.getPropertyValue('--neon-magenta').trim(),
        amber: rootStyle.getPropertyValue('--neon-amber').trim(),
        violet: rootStyle.getPropertyValue('--neon-violet').trim(),
      };
      return {
        theme: document.documentElement.dataset.theme,
        bodyBg: getComputedStyle(document.body).backgroundColor,
        metaThemeColor: document
          .querySelector('meta[name="theme-color"]')
          ?.getAttribute('content'),
        neonTokens,
      };
    });

    expect(initial.theme).toBe('dark');
    expect(initial.bodyBg).toBe('rgb(0, 0, 0)');
    expect(initial.metaThemeColor).toBe('#000000');
    expect(initial.neonTokens.cyan.length).toBeGreaterThan(0);
    expect(initial.neonTokens.blue.length).toBeGreaterThan(0);
    expect(initial.neonTokens.magenta.length).toBeGreaterThan(0);
    expect(initial.neonTokens.amber.length).toBeGreaterThan(0);
    expect(initial.neonTokens.violet.length).toBeGreaterThan(0);

    await expectNoHorizontalOverflow(page);
    await expectMinTouchTargets(page, 'button, a.card-action-link');

    // Navigate to settings and verify the 3-way toggle ergonomics.
    await page.getByTestId('nav-settings').click();
    await expect(page.getByTestId('settings-screen')).toBeVisible();
    await expect(page.getByTestId('settings-theme-dark')).toHaveAttribute('aria-pressed', 'true');
    await expectNoHorizontalOverflow(page);
    await expectMinTouchTargets(page, 'button[data-testid^="settings-theme-"]');

    // Switch to light mode and verify immediate application + persistence across reload.
    await page.getByTestId('settings-theme-light').click();
    await expect(page.getByTestId('settings-theme-light')).toHaveAttribute('aria-pressed', 'true');
    await expect
      .poll(async () =>
        page.evaluate(() => ({
          theme: document.documentElement.dataset.theme,
          bodyBg: getComputedStyle(document.body).backgroundColor,
          metaThemeColor: document
            .querySelector('meta[name="theme-color"]')
            ?.getAttribute('content'),
        })),
      )
      .toEqual({
        theme: 'light',
        bodyBg: 'rgb(248, 250, 252)',
        metaThemeColor: '#f8fafc',
      });

    await expect(page.getByTestId('settings-screen')).toContainText('✓ theme set to light');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('settings-screen')).toBeVisible();
    await expect(page.getByTestId('settings-theme-light')).toHaveAttribute('aria-pressed', 'true');
    const afterReloadLight = await page.evaluate(() => ({
      theme: document.documentElement.dataset.theme,
      bodyBg: getComputedStyle(document.body).backgroundColor,
      metaThemeColor: document.querySelector('meta[name="theme-color"]')?.getAttribute('content'),
      neonCyan: getComputedStyle(document.documentElement).getPropertyValue('--neon-cyan').trim(),
    }));
    expect(afterReloadLight.theme).toBe('light');
    expect(afterReloadLight.bodyBg).toBe('rgb(248, 250, 252)');
    expect(afterReloadLight.metaThemeColor).toBe('#f8fafc');
    expect(afterReloadLight.neonCyan.length).toBeGreaterThan(0);

    // Switch to system mode and verify live prefers-color-scheme tracking.
    await page.emulateMedia({ colorScheme: 'light' });
    await page.getByTestId('settings-theme-system').click();
    await expect(page.getByTestId('settings-theme-system')).toHaveAttribute('aria-pressed', 'true');
    await expect
      .poll(async () => page.evaluate(() => document.documentElement.dataset.theme))
      .toBe('light');

    await page.emulateMedia({ colorScheme: 'dark' });
    await expect
      .poll(async () =>
        page.evaluate(() => ({
          theme: document.documentElement.dataset.theme,
          bodyBg: getComputedStyle(document.body).backgroundColor,
          metaThemeColor: document
            .querySelector('meta[name="theme-color"]')
            ?.getAttribute('content'),
        })),
      )
      .toEqual({
        theme: 'dark',
        bodyBg: 'rgb(0, 0, 0)',
        metaThemeColor: '#000000',
      });

    await page.emulateMedia({ colorScheme: 'light' });
    await expect
      .poll(async () => page.evaluate(() => document.documentElement.dataset.theme))
      .toBe('light');

    await expectNoHorizontalOverflow(page);
    await expectMinTouchTargets(page, 'button, a.card-action-link');
  });
});
