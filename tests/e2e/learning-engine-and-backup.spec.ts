import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';

const MIN_TOUCH_TARGET_PX = 47.5;

interface CompiledE2eStep {
  id: string;
  blockType: string;
  judge?: string[];
  props: {
    prompt?: string;
    correctChoice?: 'A' | 'B';
    correctOptionId?: string;
    targetTracks?: Record<string, string>;
    lockedTracks?: string[];
  };
}

interface CompiledE2eLesson {
  id: string;
  teaches: string[];
  steps: CompiledE2eStep[];
}

interface CompiledE2eCourse {
  id: string;
  units: Array<{ lessonIds: string[] }>;
  lessons: Record<string, CompiledE2eLesson>;
  pools: Record<string, { conceptId: string; items: CompiledE2eStep[] }>;
}

let cachedCourseBundle: { courses: CompiledE2eCourse[] } | undefined;

function loadCompiledCourseBundle(): { courses: CompiledE2eCourse[] } {
  if (!cachedCourseBundle) {
    const bundlePath = path.resolve(process.cwd(), 'src', 'generated', 'course.json');
    cachedCourseBundle = JSON.parse(readFileSync(bundlePath, 'utf8')) as {
      courses: CompiledE2eCourse[];
    };
  }
  return cachedCourseBundle;
}

function getFirstActiveLessonAndConcept(): {
  lesson: CompiledE2eLesson;
  conceptId: string;
  poolItems: CompiledE2eStep[];
} {
  const course = loadCompiledCourseBundle().courses[0];
  if (!course) {
    throw new Error('No courses found in src/generated/course.json.');
  }
  const firstLessonId = course.units[0]?.lessonIds[0];
  const lesson = (firstLessonId ? course.lessons[firstLessonId] : undefined) ?? Object.values(course.lessons)[0];
  if (!lesson) {
    throw new Error('No lessons found in src/generated/course.json.');
  }
  const conceptId = lesson.teaches[0] ?? Object.keys(course.pools)[0];
  if (!conceptId || !course.pools[conceptId]) {
    throw new Error(`No review pool found for concept "${conceptId ?? 'unknown'}".`);
  }
  return {
    lesson,
    conceptId,
    poolItems: course.pools[conceptId]!.items,
  };
}

async function solveCompiledStep(page: Page, step: CompiledE2eStep): Promise<void> {
  const primaryCta = page.getByTestId('block-primary-cta');
  switch (step.blockType) {
    case 'markdown_callout': {
      await primaryCta.click();
      return;
    }
    case 'audio_ab_compare': {
      const suffix = step.props.correctChoice === 'B' ? 'b' : 'a';
      await page.getByTestId(`choose-clip-${suffix}`).click();
      await primaryCta.click();
      await expect(primaryCta).toHaveText(/continue/i);
      await primaryCta.click();
      return;
    }
    case 'multiple_choice': {
      if (!step.props.correctOptionId) {
        throw new Error(`multiple_choice step "${step.id}" missing correctOptionId`);
      }
      await page.getByTestId(`mc-option-${step.props.correctOptionId}`).click();
      await primaryCta.click();
      await expect(primaryCta).toHaveText(/continue/i);
      await primaryCta.click();
      return;
    }
    case 'step_sequencer_16': {
      const targetTracks = step.props.targetTracks ?? {};
      const locked = new Set(step.props.lockedTracks ?? []);
      const velocitySensitive = step.judge?.includes('velocity') ?? false;
      for (const [track, patternStr] of Object.entries(targetTracks)) {
        if (locked.has(track)) continue;
        const tab = page.getByTestId(`seq-track-tab-${track}`);
        if ((await tab.count()) > 0 && (await tab.isVisible())) {
          await tab.click();
        }
        const tokens = patternStr.replace(/\|/g, '').split('');
        for (let idx = 0; idx < tokens.length; idx += 1) {
          const targetToken = tokens[idx]!;
          const cell = page.getByTestId(`seq-cell-${idx}`);
          const current = (await cell.getAttribute('data-velocity')) ?? '.';
          if (targetToken === '.') {
            if (current !== '.') {
              await cell.click();
            }
          } else if (!velocitySensitive) {
            if (current === '.') {
              await cell.click();
            }
          } else if (current !== targetToken) {
            const box = await cell.boundingBox();
            if (!box) throw new Error(`seq-cell-${idx} missing bounding box`);
            const cx = box.x + box.width / 2;
            const cy = box.y + box.height / 2;
            await cell.dispatchEvent('pointerdown', {
              pointerId: 1,
              pointerType: 'touch',
              isPrimary: true,
              clientX: cx,
              clientY: cy,
              button: 0,
              buttons: 1,
            });
            await expect(page.getByTestId('seq-velocity-popover')).toBeVisible({ timeout: 1500 });
            await cell.dispatchEvent('pointerup', {
              pointerId: 1,
              pointerType: 'touch',
              isPrimary: true,
              clientX: cx,
              clientY: cy,
              button: 0,
              buttons: 0,
            });
            await page.getByTestId(`seq-vel-${targetToken}`).click();
          }
        }
      }
      await primaryCta.click();
      await expect(primaryCta).toHaveText(/continue/i);
      await primaryCta.click();
      return;
    }
    default:
      throw new Error(`Unsupported step blockType "${step.blockType}" in learning-engine e2e helper.`);
  }
}

function getLocalToday(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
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
        req.onupgradeneeded = () => {
          const db = req.result;
          for (const name of ['progress', 'settings', 'outbox']) {
            if (!db.objectStoreNames.contains(name)) {
              db.createObjectStore(name, { keyPath: 'id' });
            }
          }
        };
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

async function assertScreenZeroOverflow(page: Page): Promise<{
  innerWidth: number;
  innerHeight: number;
}> {
  const layout = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    scrollHeight: document.documentElement.scrollHeight,
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight,
  }));
  expect(layout.scrollWidth, 'zero horizontal overflow').toBeLessThanOrEqual(layout.innerWidth);
  expect(layout.scrollHeight, 'zero vertical overflow').toBeLessThanOrEqual(layout.innerHeight);

  const buttons = page.locator('button:visible');
  const count = await buttons.count();
  for (let i = 0; i < count; i += 1) {
    const box = await buttons.nth(i).boundingBox();
    if (!box) continue;
    expect(box.height).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
    expect(box.width).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
  }
  return { innerWidth: layout.innerWidth, innerHeight: layout.innerHeight };
}

test.describe('learning engine reviews, hearts, wrong-answer refund, and json backup', () => {
  test('keeps start-lesson-cta in lower half with zero overflow at 0 reviews due, blocks new lesson at 0 hearts, and earns heart back via #/review', async ({
    page,
  }, testInfo) => {
    await page.goto('/#/', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('home-screen')).toBeVisible();
    await expect(page.getByTestId('home-reviews-card')).toContainText('reviews due (0)');
    await expect(page.getByTestId('start-review-cta')).toHaveCount(0);

    const { innerHeight } = await assertScreenZeroOverflow(page);
    const startLesson = page.getByTestId('start-lesson-cta');
    await expect(startLesson).toBeEnabled();
    const ctaBox = await startLesson.boundingBox();
    expect(ctaBox).not.toBeNull();
    expect(ctaBox!.y).toBeGreaterThanOrEqual(innerHeight * 0.5);

    // Seed 0 hearts + 1 due review for the first active concept on an uncompleted lesson profile.
    const { conceptId, poolItems } = getFirstActiveLessonAndConcept();
    const today = getLocalToday();
    const pastIso = new Date(Date.now() - 3_600_000).toISOString();
    await putIdbRecord(page, 'progress', {
      version: 1,
      concepts: {
        [conceptId]: {
          box: 1,
          dueAt: pastIso,
          passCount: 0,
          failCount: 1,
        },
      },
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
    await expect(page.getByTestId('home-reviews-card')).toContainText('reviews due (1)');
    await expect(page.getByTestId('start-review-cta')).toBeEnabled();
    await expect(page.getByTestId('start-lesson-cta')).toBeDisabled();
    await expect(page.getByTestId('home-screen')).toContainText('0 hearts left');

    const brainDir = process.env.SAVE_BRAIN_SCREENSHOTS_DIR;
    if (brainDir) {
      await page.screenshot({
        path: path.join(brainDir, `home-reviews-due-${testInfo.project.name}.png`),
        fullPage: false,
      });
    }

    // Launch separate #/review session and pass the active review item to earn ♥ back.
    await page.getByTestId('start-review-cta').click();
    await expect(page.getByTestId('review-screen')).toBeVisible();
    await assertScreenZeroOverflow(page);

    const blockType = await page.locator('[data-block-type]').getAttribute('data-block-type');
    const reviewText = (await page.getByTestId('review-screen').innerText()).toLowerCase();
    const matchedItem =
      poolItems.find(
        (item) =>
          item.blockType === blockType &&
          Boolean(item.props.prompt) &&
          reviewText.includes(item.props.prompt!.toLowerCase()),
      ) ?? poolItems.find((item) => item.blockType === blockType);
    expect(matchedItem, `expected compiled review item for ${conceptId} (${blockType})`).toBeDefined();
    await solveCompiledStep(page, matchedItem!);

    await expect(page.getByTestId('review-complete-screen')).toBeVisible();
    await expect(page.getByTestId('review-complete-screen')).toContainText('1 passed');
    await expect(page.getByTestId('review-complete-screen')).toContainText('box 1 → 2');
    await expect(page.getByTestId('review-complete-screen')).toContainText('♥ 1');

    await page.getByTestId('review-complete-home-cta').click();
    await expect(page.getByTestId('home-screen')).toBeVisible();
    await expect(page.getByTestId('home-reviews-card')).toContainText('reviews due (0)');
    await expect(page.getByTestId('start-lesson-cta')).toBeEnabled();
  });

  test('flagging "answer seems wrong" refunds a heart and skips the item until contentHash changes', async ({
    page,
  }) => {
    await page.goto('/#/', { waitUntil: 'domcontentloaded' });
    const today = getLocalToday();
    await putIdbRecord(page, 'progress', {
      version: 1,
      concepts: {},
      lessons: {},
      items: {},
      xp: 0,
      hearts: 3,
      heartsRefilledDate: today,
      streakDays: 0,
      dailyXp: 0,
      dailyXpDate: today,
    });

    const { lesson } = getFirstActiveLessonAndConcept();
    const totalSteps = lesson.steps.length;
    expect(totalSteps).toBeGreaterThanOrEqual(2);
    const firstStep = lesson.steps[0]!;
    const secondStep = lesson.steps[1]!;

    await page.goto(`/#/lesson/${lesson.id}`, { waitUntil: 'domcontentloaded' });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('lesson-screen')).toContainText(`step 1 of ${totalSteps}`);
    await expect(page.getByTestId('lesson-screen')).toContainText('♥ 3/5');
    await expect(page.locator(`[data-block-type="${firstStep.blockType}"]`)).toBeVisible();

    // Flag "answer seems wrong" on step 1 to refund a heart and skip directly to step 2.
    await page.getByTestId('feedback-flag-button').click();
    await expect(page.getByTestId('feedback-sheet')).toBeVisible();
    await page.getByTestId('feedback-tag-answer_seems_wrong').click();
    await page.getByTestId('feedback-submit-button').click();

    await expect(page.getByTestId('feedback-sheet')).toBeHidden();
    // Heart refunded (3 -> 4) and step 1 immediately skipped to step 2.
    await expect(page.getByTestId('lesson-screen')).toContainText('♥ 4/5');
    await expect(page.locator(`[data-block-type="${secondStep.blockType}"]`)).toBeVisible();

    // Restarting lesson omits the skipped step because its contentHash matches.
    await page.goto('/#/', { waitUntil: 'domcontentloaded' });
    await page.goto(`/#/lesson/${lesson.id}`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('lesson-screen')).toContainText(`step 1 of ${totalSteps - 1}`);
  });

  test('supports weekly home backup nudge and 1-tap JSON export/import in #/settings', async ({
    page,
  }) => {
    await page.goto('/#/', { waitUntil: 'domcontentloaded' });
    const today = getLocalToday();
    const nineDaysAgoIso = new Date(Date.now() - 9 * 86_400_000).toISOString();

    const { lesson } = getFirstActiveLessonAndConcept();
    await putIdbRecord(page, 'progress', {
      version: 1,
      concepts: {},
      lessons: {
        [lesson.id]: {
          completedAt: nineDaysAgoIso,
          completions: 2,
          hadFailures: false,
        },
      },
      items: {},
      xp: 45,
      hearts: 4,
      heartsRefilledDate: today,
      streakDays: 3,
      lastPracticeDate: today,
      dailyXp: 15,
      dailyXpDate: today,
    });
    await putIdbRecord(page, 'settings', {
      version: 1,
      githubOwner: 'FiniteZombie',
      githubRepo: 'learn-hub',
      dailyGoalXp: 30,
      cropStatusBarDefault: false,
      lastExportedAt: nineDaysAgoIso,
    });

    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('home-backup-nudge')).toBeVisible();

    // Dismissing hides the nudge immediately.
    await page.getByTestId('home-backup-dismiss-btn').click();
    await expect(page.getByTestId('home-backup-nudge')).toHaveCount(0);

    // Clear dismissal to verify 1-tap JSON export in #/settings updates last exported date and clears nudge.
    await putIdbRecord(page, 'settings', {
      version: 1,
      githubOwner: 'FiniteZombie',
      githubRepo: 'learn-hub',
      dailyGoalXp: 30,
      cropStatusBarDefault: false,
      lastExportedAt: nineDaysAgoIso,
    });

    await page.goto('/#/settings', { waitUntil: 'domcontentloaded' });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('settings-last-exported')).toContainText(
      `last exported: ${nineDaysAgoIso.slice(0, 10)}`,
    );

    const downloadPromise = page.waitForEvent('download');
    await page.getByTestId('settings-export-json').click();
    const download = await downloadPromise;

    expect(download.suggestedFilename()).toMatch(/^learn-hub-progress-\d{4}-\d{2}-\d{2}\.json$/);
    const downloadPath = await download.path();
    expect(downloadPath).not.toBeNull();
    const exportedRaw = readFileSync(downloadPath!, 'utf8');
    const exportedParsed = JSON.parse(exportedRaw) as {
      app: string;
      formatVersion: number;
      exportedAt: string;
      progress: { xp: number; streakDays: number };
    };
    expect(exportedParsed.app).toBe('learn-hub');
    expect(exportedParsed.formatVersion).toBe(1);
    expect(exportedParsed.progress.xp).toBe(45);
    expect(exportedParsed.progress.streakDays).toBe(3);

    await expect(page.getByTestId('settings-backup-status')).toContainText('progress exported');
    await expect(page.getByTestId('settings-last-exported')).not.toContainText('no export recorded');

    // Home nudge is now cleared after fresh export.
    await page.getByTestId('nav-home').click();
    await expect(page.getByTestId('home-backup-nudge')).toHaveCount(0);

    // Wipe progress to 0 XP, then import the exported JSON backup in #/settings.
    await putIdbRecord(page, 'progress', {
      version: 1,
      concepts: {},
      lessons: {},
      items: {},
      xp: 0,
      hearts: 5,
      heartsRefilledDate: today,
      streakDays: 0,
      dailyXp: 0,
      dailyXpDate: today,
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('home-screen')).toContainText('xp (0/30)');

    await page.getByTestId('nav-settings').click();
    await page.getByTestId('settings-import-input').setInputFiles({
      name: 'learn-hub-progress.json',
      mimeType: 'application/json',
      buffer: Buffer.from(exportedRaw, 'utf8'),
    });
    await expect(page.getByTestId('settings-backup-status')).toContainText('progress imported');

    await page.getByTestId('nav-home').click();
    await expect(page.getByTestId('home-screen')).toContainText('45');
    await expect(page.getByTestId('home-daily-goal')).toContainText('15/30');
  });

  test('defaults crop status bar toggle off in feedback sheet and honors saved settings', async ({
    page,
  }) => {
    const { lesson } = getFirstActiveLessonAndConcept();
    await page.goto(`/#/lesson/${lesson.id}`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('lesson-screen')).toBeVisible();
    await page.getByTestId('feedback-flag-button').click();
    await expect(page.getByTestId('crop-status-bar-toggle')).toHaveAttribute(
      'aria-checked',
      'false',
    );
    await page.getByTestId('feedback-close-button').click();

    await page.goto('/#/settings/feedback', { waitUntil: 'domcontentloaded' });
    const settingsToggle = page.getByTestId('settings-crop-toggle');
    await expect(settingsToggle).toHaveAttribute('aria-checked', 'false');
    await settingsToggle.click();
    await expect(settingsToggle).toHaveAttribute('aria-checked', 'true');
    await page.getByTestId('settings-save-button').click();
    await expect(page.getByTestId('feedback-settings-screen')).toContainText('✓ saved');

    // Reload verifies saved true preference persists and is not overwritten on boot.
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('settings-crop-toggle')).toHaveAttribute('aria-checked', 'true');

    await page.goto(`/#/lesson/${lesson.id}`, { waitUntil: 'domcontentloaded' });
    await page.getByTestId('feedback-flag-button').click();
    await expect(page.getByTestId('crop-status-bar-toggle')).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await page.getByTestId('feedback-close-button').click();

    await page.goto('/#/settings/feedback', { waitUntil: 'domcontentloaded' });
    await page.getByTestId('settings-crop-toggle').click();
    await expect(page.getByTestId('settings-crop-toggle')).toHaveAttribute('aria-checked', 'false');
    await page.getByTestId('settings-save-button').click();
    await expect(page.getByTestId('feedback-settings-screen')).toContainText('✓ saved');

    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('settings-crop-toggle')).toHaveAttribute('aria-checked', 'false');
    await page.goto(`/#/lesson/${lesson.id}`, { waitUntil: 'domcontentloaded' });
    await page.getByTestId('feedback-flag-button').click();
    await expect(page.getByTestId('crop-status-bar-toggle')).toHaveAttribute(
      'aria-checked',
      'false',
    );
  });
});
