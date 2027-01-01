import { expect, test, type Page } from '@playwright/test';

const MIN_TOUCH_TARGET_PX = 47.5;
const CITY_THEMES = [
  'circuitry',
  'jungle-canopy',
  'neon-zen-creek',
  'eurorack',
  'vinyl-metro',
] as const;

async function assertMultiCourseErgonomics(page: Page): Promise<void> {
  const layout = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    scrollHeight: document.documentElement.scrollHeight,
    innerHeight: window.innerHeight,
  }));
  expect(layout.scrollWidth, 'zero horizontal doc overflow').toBeLessThanOrEqual(layout.innerWidth);
  expect(layout.scrollHeight, 'zero vertical doc overflow').toBeLessThanOrEqual(layout.innerHeight);

  const buttons = page.locator('button[data-testid]:visible');
  const count = await buttons.count();
  for (let i = 0; i < count; i += 1) {
    const btn = buttons.nth(i);
    const box = await btn.boundingBox();
    if (!box) continue;
    const id = await btn.getAttribute('data-testid');
    expect(box.height, `height of "${id}"`).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
    expect(box.width, `width of "${id}"`).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
  }

  // Visual glass strip inside the split bar stays ultra-slim (~29 px) inside >= 48 px buttons.
  const visualHeights = await page.evaluate(() =>
    Array.from(document.querySelectorAll('.city-seg-visual')).map(
      (el) => el.getBoundingClientRect().height,
    ),
  );
  for (const h of visualHeights) {
    expect(h, 'split-bar visual strip should remain ultra-slim').toBeLessThanOrEqual(34);
  }
}

test.describe('multi-course UX, 5 neon-city themes, Metro DAG, and cross-course jumps', () => {
  test('switches 5 city lanes via split bar, persists activeCourseId across reload, opens Metro DAG, and toggles review scope', async ({
    page,
  }) => {
    await page.goto('/#/', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('multi-course-track')).toBeVisible();
    await expect(page.getByTestId('city-split-bar')).toBeVisible();
    await expect(page.getByTestId('sector-vertical-rail')).toBeVisible();
    await assertMultiCourseErgonomics(page);

    // Tapping active city segment toggles the Metro DAG drawer (5 stations, no central hub).
    await page.getByTestId('city-split-seg-drum-sequencing').click();
    const drawer = page.getByTestId('metro-dag-drawer');
    await expect(drawer).toBeVisible();
    await expect(drawer).toHaveAttribute('role', 'dialog');
    await expect(drawer).toHaveAttribute('aria-modal', 'false');
    await assertMultiCourseErgonomics(page);

    await expect(page.getByTestId('metro-dag-station-drum-sequencing')).toBeVisible();
    await expect(page.getByTestId('metro-dag-station-keys-scales-and-ear')).toBeVisible();
    await expect(page.getByTestId('metro-dag-station-chords-and-progressions')).toBeVisible();
    await expect(page.getByTestId('metro-dag-station-melody-and-lead')).toBeVisible();
    await expect(page.getByTestId('metro-dag-station-loop-to-track-arrangement')).toBeVisible();

    // Selecting keys station glides to keys lane and closes drawer.
    await page.getByTestId('metro-dag-station-keys-scales-and-ear').click();
    await expect(drawer).toHaveCount(0);
    await expect(page.getByTestId('city-split-seg-keys-scales-and-ear')).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(page.locator('svg.course-map-svg[data-active-lane="true"]')).toHaveAttribute(
      'data-city-theme',
      'jungle-canopy',
    );

    // Reload preserves activeCourseId in IndexedDB settings.
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('city-split-seg-keys-scales-and-ear')).toHaveAttribute(
      'aria-selected',
      'true',
    );

    // Split bar tap switches to chords (neon-zen-creek).
    await page.getByTestId('city-split-seg-chords-and-progressions').click();
    await expect(page.locator('svg.course-map-svg[data-active-lane="true"]')).toHaveAttribute(
      'data-city-theme',
      'neon-zen-creek',
    );

    // Review scope toggle inside stats popover persists across reload.
    await page.getByTestId('map-stats-pill').click();
    await expect(page.getByTestId('map-stats-popover')).toBeVisible();
    await page.getByTestId('stats-review-scope-course').click();
    await expect(page.getByTestId('stats-review-scope-course')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await page.getByTestId('map-stats-pill').click();

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByTestId('map-stats-pill').click();
    await expect(page.getByTestId('stats-review-scope-course')).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    // Return to drums and verify vertical rail jump works.
    await page.getByTestId('map-stats-pill').click();
    await page.getByTestId('city-split-seg-drum-sequencing').click();
    await expect(page.getByTestId('city-split-seg-drum-sequencing')).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await page.setViewportSize({ width: 411, height: 740 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight))
      .toBe(true);
    await assertMultiCourseErgonomics(page);
  });

  test('renders all 5 city themes in dark/light mode and verifies Metro DAG barrier jump + return ticket on #/dev/map', async ({
    page,
  }) => {
    await page.goto('/#/dev/map', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('lesson-map-fixture-screen')).toBeVisible();

    // Verify each of the 5 locked themes renders cleanly with zero overflow in dark mode.
    for (const theme of CITY_THEMES) {
      await page.getByTestId(`map-fixture-theme-${theme}`).click();
      await expect(page.locator('svg.course-map-svg')).toHaveAttribute('data-city-theme', theme);
      await assertMultiCourseErgonomics(page);
    }

    // Verify light theme disables bloom filters across themes.
    await page.goto('/#/settings', { waitUntil: 'domcontentloaded' });
    await page.getByTestId('settings-theme-light').click();
    await page.goto('/#/dev/map', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('svg.course-map-svg')).toHaveAttribute('data-bloom-enabled', 'false');

    // Switch back to dark OLED and open 5-city multi-course fixture.
    await page.goto('/#/settings', { waitUntil: 'domcontentloaded' });
    await page.getByTestId('settings-theme-dark').click();
    await page.goto('/#/dev/map', { waitUntil: 'domcontentloaded' });
    await page.getByTestId('map-fixture-preset-multi-course').click();
    await expect(page.getByTestId('multi-course-track')).toBeVisible();
    await assertMultiCourseErgonomics(page);

    // Review scope popover switches between global interleaved (2) and per-course (1).
    await page.getByTestId('review-scope-toggle-pill').click();
    await expect(page.getByTestId('review-scope-popover')).toBeVisible();
    await expect(page.getByTestId('review-scope-all')).toContainText('(2)');
    await expect(page.getByTestId('review-scope-course')).toContainText('(1)');
    await page.getByTestId('review-scope-course').click();
    await expect(page.getByTestId('start-review-cta')).toContainText('(1)');
    await page.getByTestId('review-scope-all').click();
    await page.getByTestId('review-scope-toggle-pill').click();

    // Open Metro DAG and tap the blocking ! b2 gate on keys->chords.
    await page.getByTestId('city-split-seg-drum-sequencing').click();
    await expect(page.getByTestId('metro-dag-drawer')).toBeVisible();
    await page.getByTestId('metro-dag-gate-keys->chords').click();

    // Jumps to keys lane, opens blocking tower Peek Bar, and pins cross-course return ticket.
    await expect(page.getByTestId('city-split-seg-keys-scales-and-ear')).toHaveCount(0); // replaced by Peek Bar
    await expect(page.getByTestId('map-node-sheet')).toContainText('major vs minor 3rd');
    await expect(page.getByTestId('cross-course-return-pill')).toBeVisible();
    await expect(page.getByTestId('cross-course-return-pill')).toContainText('chords');

    // Return ticket jumps right back to chords origin tower and clears ticket.
    await page.getByTestId('cross-course-return-go').click();
    await expect(page.getByTestId('map-node-sheet')).toContainText('triad shapes');
    await expect(page.getByTestId('cross-course-return-pill')).toHaveCount(0);

    // Peek Bar cross-course chip jumps back to keys.
    await page.getByTestId('map-peek-details-toggle').click();
    await page.getByTestId('map-cross-prereq-jump-fx-k2').click();
    await expect(page.getByTestId('map-node-sheet')).toContainText('major vs minor 3rd');
    await expect(page.getByTestId('cross-course-return-pill')).toBeVisible();
    await page.getByTestId('cross-course-return-close').click();
    await expect(page.getByTestId('cross-course-return-pill')).toHaveCount(0);

    // Verify reduced motion disables animations cleanly.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const animName = await page.evaluate(() => {
      const el = document.querySelector('.floor-pulse, .traffic-a, .beacon-float, .street-pulse');
      return el ? getComputedStyle(el).animationName : 'none';
    });
    expect(animName).toBe('none');
  });
});
