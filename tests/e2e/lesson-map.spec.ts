import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';

const MIN_TOUCH_TARGET_PX = 47.5;

interface CompiledMapCourse {
  id: string;
  units: Array<{ id: string; lessonIds: string[] }>;
  upcomingUnits: Array<{ id: string }>;
}

function loadPrimaryCourse(): CompiledMapCourse {
  const bundlePath = path.resolve(process.cwd(), 'src', 'generated', 'course.json');
  const parsed = JSON.parse(readFileSync(bundlePath, 'utf8')) as { courses: CompiledMapCourse[] };
  const course = parsed.courses[0];
  if (!course) {
    throw new Error('No compiled course found in src/generated/course.json.');
  }
  return course;
}

function getLocalToday(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getTomorrow4amIso(): string {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 4, 0, 0, 0).toISOString();
}

async function waitForInitialHydration(page: Page): Promise<void> {
  await page.waitForFunction(async () => {
    return await new Promise<boolean>((resolve) => {
      const req = indexedDB.open('learn-hub-db', 1);
      req.onerror = () => resolve(false);
      req.onsuccess = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('settings') || !db.objectStoreNames.contains('progress')) {
          db.close();
          resolve(false);
          return;
        }
        const tx = db.transaction(['progress', 'settings'], 'readonly');
        const pReq = tx.objectStore('progress').get('current');
        const sReq = tx.objectStore('settings').get('current');
        tx.oncomplete = () => {
          db.close();
          resolve(Boolean(pReq.result) && Boolean(sReq.result));
        };
        tx.onerror = () => {
          db.close();
          resolve(false);
        };
      };
    });
  });
}

async function putIdbRecord(
  page: Page,
  storeName: 'progress' | 'settings',
  data: Record<string, unknown>,
): Promise<void> {
  await waitForInitialHydration(page);
  await page.evaluate(
    async ({ store, payload }) => {
      await new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('learn-hub-db', 1);
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction(store, 'readwrite');
          tx.objectStore(store).put({ id: 'current', data: payload });
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => {
            db.close();
            reject(tx.error);
          };
        };
      });
    },
    { store: storeName, payload: data },
  );
}

async function assertMapErgonomics(page: Page): Promise<void> {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    scrollHeight: document.documentElement.scrollHeight,
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight,
    minSvgFontPx: (() => {
      const svg = document.querySelector<SVGSVGElement>('svg.course-map-svg');
      if (!svg) return 0;
      const scale = svg.getBoundingClientRect().width / 360;
      const texts = Array.from(svg.querySelectorAll('text'));
      let min = Infinity;
      for (const t of texts) {
        const raw = parseFloat(t.getAttribute('font-size') ?? '0');
        if (raw > 0) {
          min = Math.min(min, raw * scale);
        }
      }
      return min === Infinity ? 0 : min;
    })(),
  }));

  expect(metrics.scrollWidth, 'zero horizontal document overflow').toBeLessThanOrEqual(
    metrics.innerWidth,
  );
  expect(metrics.scrollHeight, 'zero vertical document overflow').toBeLessThanOrEqual(
    metrics.innerHeight,
  );
  expect(metrics.minSvgFontPx, 'SVG text must render >= 12 px').toBeGreaterThanOrEqual(11.9);

  const buttons = page.locator('button[data-testid]:visible');
  const count = await buttons.count();
  expect(count).toBeGreaterThan(0);
  for (let i = 0; i < count; i += 1) {
    const btn = buttons.nth(i);
    const box = await btn.boundingBox();
    if (!box) continue;
    const testId = await btn.getAttribute('data-testid');
    expect(box.height, `height of "${testId}"`).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
    expect(box.width, `width of "${testId}"`).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
  }
}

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

test.describe('2.5D synth-city lesson map on Home and #/dev/map gallery', () => {
  test('renders full-bleed Home map overlay, collapsible sector pill, non-occluding Peek Bar, focus chaining, and recenter', async ({
    page,
  }) => {
    await page.goto('/#/', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('home-screen')).toBeVisible();
    const viewport = page.getByTestId('course-map-viewport');
    await expect(viewport).toBeVisible();
    await expect(page.getByTestId('map-stats-pill')).toBeVisible();
    await expect(page.getByTestId('home-reviews-card')).toBeVisible();
    await expect(page.getByTestId('map-sector-toggle')).toBeVisible();
    await expect(page.getByTestId('map-sector-toggle')).toContainText('sec 01');
    await expect(page.getByTestId('map-sector-strip')).toHaveCount(0);
    await expect(page.getByTestId('home-lesson-dock')).toBeVisible();
    const course = loadPrimaryCourse();
    await expect(page.getByTestId('map-node-u2-kick-syncopation')).toBeAttached();
    const firstUpcoming = course.upcomingUnits[0];
    if (firstUpcoming) {
      await expect(page.getByTestId(`map-upcoming-${firstUpcoming.id}`)).toBeAttached();
    }

    const canvasFillRatio = await page.evaluate(() => {
      const vp = document.querySelector('[data-testid="course-map-viewport"]');
      return vp ? vp.getBoundingClientRect().height / window.innerHeight : 0;
    });
    expect(canvasFillRatio, 'full-bleed map viewport height ratio').toBeGreaterThanOrEqual(0.78);
    await assertMapErgonomics(page);

    // Top-left telemetry pill opens/closes stats popover with title and daily goal.
    await page.getByTestId('map-stats-pill').click();
    const statsPopover = page.getByTestId('map-stats-popover');
    await expect(statsPopover).toBeVisible();
    await expect(statsPopover).toContainText('ready to drum');
    await expect(statsPopover).toContainText('daily goal');
    await page.getByTestId('map-stats-pill').click();
    await expect(statsPopover).toHaveCount(0);

    // Resize to short 411x740 portrait viewport and verify zero overflow.
    await page.setViewportSize({ width: 411, height: 740 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight))
      .toBe(true);
    await assertMapErgonomics(page);

    // Open collapsible sector pill drawer, jump to the farthest sector, and recenter.
    const farthestSectorId =
      course.upcomingUnits.at(-1)?.id ?? course.units.at(-1)?.id ?? 'unit-1-grid-pulse';
    await page.getByTestId('map-sector-toggle').click();
    await expect(page.getByTestId('map-sector-strip')).toBeVisible();
    await assertMapErgonomics(page);
    await page.getByTestId(`map-sector-jump-${farthestSectorId}`).click();
    await expect(page.getByTestId('map-sector-strip')).toHaveCount(0);
    await expect(page.getByTestId('map-recenter-btn')).toBeVisible();
    await expect(page.getByTestId('map-recenter-btn')).toContainText('active');

    await page.getByTestId('map-recenter-btn').click();
    await expect(page.getByTestId('map-recenter-btn')).toBeHidden();

    // Tap u1-tempo-feel-framing: no dark scrim, auto-pans clear of Peek Bar & top pills, lights violet side-rail.
    const tempoNode = page.getByTestId('map-node-u1-tempo-feel-framing');
    await tempoNode.scrollIntoViewIfNeeded();
    await tempoNode.click();

    const sheet = page.getByTestId('map-node-sheet');
    await expect(sheet).toBeVisible();
    await expect(sheet).toHaveAttribute('role', 'dialog');
    await expect(sheet).toHaveAttribute('aria-modal', 'false');
    await expect(page.locator('.map-sheet-backdrop')).toHaveCount(0);
    await expect(page.getByTestId('map-node-u1-pulse-and-grid')).toHaveAttribute(
      'data-dimmed',
      'true',
    );
    await expect(
      page.getByTestId('map-siderail-active-u1-backbeat-gravity->u1-tempo-feel-framing'),
    ).toBeAttached();

    await expect
      .poll(async () => {
        const towerBox = await tempoNode.boundingBox();
        const peekBox = await sheet.boundingBox();
        const statsBox = await page.getByTestId('map-stats-pill').boundingBox();
        const revBox = await page.getByTestId('home-reviews-card').boundingBox();
        if (!towerBox || !peekBox || !statsBox || !revBox) return false;
        return (
          !boxesOverlap(towerBox, peekBox) &&
          !boxesOverlap(towerBox, statsBox) &&
          !boxesOverlap(towerBox, revBox)
        );
      })
      .toBe(true);

    // Stage 2 details drawer starts collapsed; expand and follow prerequisite jump chip.
    await expect(page.getByTestId('map-peek-details')).toHaveCount(0);
    await page.getByTestId('map-peek-details-toggle').click();
    await expect(page.getByTestId('map-peek-details')).toBeVisible();
    await page.getByTestId('map-prereq-jump-u1-backbeat-gravity').click();
    await expect(sheet).toContainText('backbeat gravity');
    await expect(page.getByTestId('map-peek-details')).toHaveCount(0);

    // Escape closes Peek Bar and restores keyboard focus to the newly active tower button.
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(page.getByTestId('map-node-u1-backbeat-gravity')).toBeFocused();

    // Reopen on pulse tower, chain directly to backbeat tower, then dismiss via empty city floor tap.
    await page.getByTestId('map-node-u1-pulse-and-grid').click();
    await expect(sheet).toContainText('pulse & the 4x4 grid');
    await page.getByTestId('map-node-u1-backbeat-gravity').click();
    await expect(sheet).toContainText('backbeat gravity');
    await viewport.click({ position: { x: 8, y: 220 } });
    await expect(sheet).toBeHidden();
    await expect(page.getByTestId('map-node-u1-backbeat-gravity')).toBeFocused();
  });

  test('renders consolidating-locked blocking road, drilled chip, scoped #/review?concepts=, and #/practice?concepts=', async ({
    page,
  }) => {
    const today = getLocalToday();
    const nowIso = new Date().toISOString();
    const tomorrow4am = getTomorrow4amIso();
    const overdueIso = new Date(Date.now() - 3_600_000).toISOString();

    await page.goto('/#/', { waitUntil: 'domcontentloaded' });
    await putIdbRecord(page, 'progress', {
      version: 1,
      concepts: {
        'quarter-note-pulse': {
          box: 1,
          dueAt: tomorrow4am,
          lastReviewedAt: nowIso,
          lastPracticedAt: nowIso,
          passCount: 0,
          failCount: 1,
        },
      },
      lessons: {
        'u1-pulse-and-grid': {
          completedAt: nowIso,
          completions: 1,
          hadFailures: true,
        },
      },
      items: {},
      xp: 10,
      hearts: 4,
      heartsRefilledDate: today,
      streakDays: 1,
      lastPracticeDate: today,
      dailyXp: 10,
      dailyXpDate: today,
    });

    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('map-node-u1-pulse-and-grid')).toHaveAttribute(
      'data-tower-state',
      'consolidating',
    );
    await expect(page.getByTestId('map-drilled-u1-pulse-and-grid')).toBeAttached();
    await expect(
      page.getByTestId('map-road-u1-pulse-and-grid->u1-backbeat-gravity'),
    ).toHaveAttribute('data-road-status', 'blocking');
    await expect(page.getByTestId('map-node-u1-backbeat-gravity')).toHaveAttribute(
      'data-tower-state',
      'locked',
    );
    await assertMapErgonomics(page);

    // Consolidating tower launches targeted #/practice?concepts=quarter-note-pulse.
    await page.getByTestId('map-node-u1-pulse-and-grid').click();
    await page.getByTestId('map-sheet-primary-cta').click();
    await expect(page).toHaveURL(/#\/practice\?concepts=quarter-note-pulse$/);
    await expect(page.getByTestId('review-screen')).toContainText('◇ practice 1 of 3');

    // Seed two due concepts and verify scoped #/review?concepts=backbeat-gravity runs ONLY 1 item.
    await page.goto('/#/', { waitUntil: 'domcontentloaded' });
    await putIdbRecord(page, 'progress', {
      version: 1,
      concepts: {
        'quarter-note-pulse': {
          box: 2,
          dueAt: overdueIso,
          lastReviewedAt: overdueIso,
          passCount: 1,
          failCount: 0,
        },
        'backbeat-gravity': {
          box: 2,
          dueAt: overdueIso,
          lastReviewedAt: overdueIso,
          passCount: 1,
          failCount: 0,
        },
      },
      lessons: {
        'u1-pulse-and-grid': {
          completedAt: overdueIso,
          completions: 1,
          hadFailures: false,
        },
        'u1-backbeat-gravity': {
          completedAt: overdueIso,
          completions: 1,
          hadFailures: false,
        },
      },
      items: {},
      xp: 20,
      hearts: 5,
      heartsRefilledDate: today,
      streakDays: 1,
      lastPracticeDate: today,
      dailyXp: 20,
      dailyXpDate: today,
    });

    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('home-reviews-card')).toContainText('reviews due (2)');
    await page.getByTestId('map-node-u1-backbeat-gravity').click();
    await expect(page.getByTestId('map-sheet-primary-cta')).toContainText('review this concept');
    await page.getByTestId('map-sheet-primary-cta').click();
    await expect(page).toHaveURL(/#\/review\?concepts=backbeat-gravity$/);
    await expect(page.getByTestId('review-screen')).toContainText('review 1 of 1');
  });

  test('supports zero-hearts state, light theme (bloom disabled), reduced motion, and #/dev/map gallery', async ({
    page,
  }) => {
    const today = getLocalToday();
    await page.goto('/#/', { waitUntil: 'domcontentloaded' });
    await putIdbRecord(page, 'progress', {
      version: 1,
      concepts: {},
      lessons: {},
      items: {},
      xp: 0,
      hearts: 0,
      heartsRefilledDate: today,
      streakDays: 0,
      dailyXp: 0,
      dailyXpDate: today,
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('map-node-u1-pulse-and-grid')).toHaveAttribute(
      'data-tower-state',
      'zeroHearts',
    );
    await assertMapErgonomics(page);

    // Reduced motion disables ambient animations on map towers/roads.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const animState = await page.evaluate(() => {
      const el = document.querySelector('.floor-pulse, .traffic-a, .beacon-float, .street-pulse');
      return el ? getComputedStyle(el).animationName : 'none';
    });
    expect(animState).toBe('none');

    // Light theme disables SVG bloom filters.
    await page.getByTestId('nav-settings').click();
    await page.getByTestId('settings-theme-light').click();
    await expect(page.getByTestId('settings-screen')).toContainText('✓ theme set to light');
    await page.getByTestId('nav-home').click();
    await expect(page.locator('svg.course-map-svg')).toHaveAttribute('data-bloom-enabled', 'false');

    // #/dev/map state gallery renders all presets cleanly with zero overflow.
    await page.goto('/#/dev/map', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('lesson-map-fixture-screen')).toBeVisible();
    await assertMapErgonomics(page);

    await page.getByTestId('map-fixture-preset-consolidating').click();
    await expect(page.getByTestId('map-node-demo-l1')).toHaveAttribute(
      'data-tower-state',
      'consolidating',
    );
    await page.getByTestId('map-fixture-preset-all-states').click();
    await page.getByTestId('map-node-demo-l3').click();
    await page.getByTestId('map-sheet-primary-cta').click();
    await expect(page.getByTestId('map-fixture-last-action')).toContainText(
      '#/review?concepts=demo-c3',
    );
  });
});
