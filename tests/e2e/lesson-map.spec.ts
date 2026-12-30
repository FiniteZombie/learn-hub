import { expect, test, type Page } from '@playwright/test';

const MIN_TOUCH_TARGET_PX = 47.5;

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

test.describe('2.5D synth-city lesson map on Home and #/dev/map gallery', () => {
  test('renders map-first Home, handles inspector spotlight, violet side-rail, prereq jump, Escape close, and recenter', async ({
    page,
  }) => {
    await page.goto('/#/', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('home-screen')).toBeVisible();
    await expect(page.getByTestId('course-map-viewport')).toBeVisible();
    await expect(page.getByTestId('map-sector-strip')).toBeVisible();
    await expect(page.getByTestId('home-lesson-dock')).toBeVisible();
    await expect(page.getByTestId('map-node-u2-kick-syncopation')).toBeAttached();
    await expect(page.getByTestId('map-upcoming-unit-3-phrasing-fills')).toBeAttached();
    await assertMapErgonomics(page);

    // Resize to short 411x740 portrait viewport and verify zero overflow.
    await page.setViewportSize({ width: 411, height: 740 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight))
      .toBe(true);
    await assertMapErgonomics(page);

    // Tap Sector Jump Strip to scroll to Unit 5 horizon block and reveal floating recenter button.
    await page.getByTestId('map-sector-jump-unit-5-latin-live-remix').click();
    await expect(page.getByTestId('map-recenter-btn')).toBeVisible();
    await expect(page.getByTestId('map-recenter-btn')).toContainText('active');

    await page.getByTestId('map-recenter-btn').click();
    await expect(page.getByTestId('map-recenter-btn')).toBeHidden();

    // Tap u1-tempo-feel-framing to inspect: unrelated towers dim and violet side-rail ignites.
    const tempoNode = page.getByTestId('map-node-u1-tempo-feel-framing');
    await tempoNode.scrollIntoViewIfNeeded();
    await tempoNode.click();

    const sheet = page.getByTestId('map-node-sheet');
    await expect(sheet).toBeVisible();
    await expect(sheet).toHaveAttribute('role', 'dialog');
    await expect(page.getByTestId('map-node-u1-pulse-and-grid')).toHaveAttribute(
      'data-dimmed',
      'true',
    );
    await expect(
      page.getByTestId('map-siderail-active-u1-backbeat-gravity->u1-tempo-feel-framing'),
    ).toBeAttached();

    // Prerequisite jump chip switches inspector to u1-backbeat-gravity and scrolls viewport.
    await page.getByTestId('map-prereq-jump-u1-backbeat-gravity').click();
    await expect(sheet).toContainText('backbeat gravity');

    // Escape closes dialog and restores keyboard focus to the newly active tower button.
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(page.getByTestId('map-node-u1-backbeat-gravity')).toBeFocused();

    // Reopen and close via backdrop tap, confirming focus restoration.
    await page.getByTestId('map-node-u1-pulse-and-grid').click();
    await expect(sheet).toBeVisible();
    await page.locator('.map-sheet-backdrop').click({ position: { x: 16, y: 16 } });
    await expect(sheet).toBeHidden();
    await expect(page.getByTestId('map-node-u1-pulse-and-grid')).toBeFocused();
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
