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
    options?: Array<{ id: string }>;
    targetTracks?: Record<string, string>;
    lockedTracks?: string[];
  };
}

interface CompiledE2eLesson {
  id: string;
  title: string;
  teaches: string[];
  uses: string[];
  steps: CompiledE2eStep[];
}

interface CompiledE2eCourse {
  id: string;
  concepts: Array<{ id: string; title: string }>;
  units: Array<{ lessonIds: string[] }>;
  lessons: Record<string, CompiledE2eLesson>;
  pools: Record<string, { conceptId: string; items: CompiledE2eStep[] }>;
}

let cachedCourseBundle: { courses: CompiledE2eCourse[] } | undefined;

function loadCompiledCourse(): CompiledE2eCourse {
  if (!cachedCourseBundle) {
    const bundlePath = path.resolve(process.cwd(), 'src', 'generated', 'course.json');
    cachedCourseBundle = JSON.parse(readFileSync(bundlePath, 'utf8')) as {
      courses: CompiledE2eCourse[];
    };
  }
  const course = cachedCourseBundle.courses[0];
  if (!course) {
    throw new Error('No courses found in src/generated/course.json.');
  }
  return course;
}

function getLessonPairFixture(): {
  course: CompiledE2eCourse;
  lesson1: CompiledE2eLesson;
  lesson2: CompiledE2eLesson;
  conceptId: string;
  conceptTitle: string;
  poolItems: CompiledE2eStep[];
} {
  const course = loadCompiledCourse();
  const lessonIds = course.units[0]?.lessonIds ?? [];
  const lesson1 = lessonIds[0] ? course.lessons[lessonIds[0]] : undefined;
  const lesson2 = lessonIds[1] ? course.lessons[lessonIds[1]] : undefined;
  if (!lesson1 || !lesson2) {
    throw new Error('Expected at least two ordered lessons in primary course.');
  }
  const conceptId = lesson2.uses[0] ?? lesson1.teaches[0];
  if (!conceptId || !course.pools[conceptId]) {
    throw new Error(`Missing review pool for concept "${conceptId ?? 'unknown'}".`);
  }
  const conceptTitle =
    course.concepts.find((c) => c.id === conceptId)?.title.toLowerCase() ?? conceptId;
  return {
    course,
    lesson1,
    lesson2,
    conceptId,
    conceptTitle,
    poolItems: course.pools[conceptId]!.items,
  };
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

async function putProgressRecord(page: Page, data: Record<string, unknown>): Promise<void> {
  await waitForInitialHydration(page);
  await page.evaluate(async (payload) => {
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open('learn-hub-db', 1);
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction('progress', 'readwrite');
        tx.objectStore('progress').put({ id: 'current', data: payload });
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
  }, data);
}

async function readProgressRecord(page: Page): Promise<Record<string, unknown>> {
  return await page.evaluate(async () => {
    return await new Promise<Record<string, unknown>>((resolve, reject) => {
      const req = indexedDB.open('learn-hub-db', 1);
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction('progress', 'readonly');
        const getReq = tx.objectStore('progress').get('current');
        tx.oncomplete = () => {
          db.close();
          resolve(((getReq.result as { data?: Record<string, unknown> } | undefined)?.data) ?? {});
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error);
        };
      };
    });
  });
}

async function assertScreenZeroOverflow(page: Page): Promise<void> {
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
}

async function findActivePoolItem(page: Page, poolItems: CompiledE2eStep[]): Promise<CompiledE2eStep> {
  const blockType = await page.locator('[data-block-type]').getAttribute('data-block-type');
  const screenText = (await page.getByTestId('review-screen').innerText()).toLowerCase();
  const matched =
    poolItems.find(
      (item) =>
        item.blockType === blockType &&
        Boolean(item.props.prompt) &&
        screenText.includes(item.props.prompt!.toLowerCase()),
    ) ?? poolItems.find((item) => item.blockType === blockType);
  expect(matched, `expected compiled item for blockType "${blockType ?? 'unknown'}"`).toBeDefined();
  return matched!;
}

async function solveCompiledStep(page: Page, step: CompiledE2eStep): Promise<void> {
  const primaryCta = page.getByTestId('block-primary-cta');
  switch (step.blockType) {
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
          if (targetToken === '.' && current !== '.') {
            await cell.click();
          } else if (targetToken !== '.' && current === '.') {
            await cell.click();
          }
        }
      }
      await primaryCta.click();
      await expect(primaryCta).toHaveText(/continue/i);
      await primaryCta.click();
      return;
    }
    default:
      throw new Error(`Unsupported step blockType "${step.blockType}" in rollover e2e test.`);
  }
}

async function failCompiledStep(page: Page, step: CompiledE2eStep): Promise<void> {
  const primaryCta = page.getByTestId('block-primary-cta');
  const selectWrong = async () => {
    switch (step.blockType) {
      case 'audio_ab_compare': {
        const wrong = step.props.correctChoice === 'B' ? 'a' : 'b';
        await page.getByTestId(`choose-clip-${wrong}`).click();
        return;
      }
      case 'multiple_choice': {
        const wrongOpt = step.props.options?.find((opt) => opt.id !== step.props.correctOptionId);
        if (!wrongOpt) {
          throw new Error(`multiple_choice step "${step.id}" has no wrong option`);
        }
        await page.getByTestId(`mc-option-${wrongOpt.id}`).click();
        return;
      }
      case 'step_sequencer_16': {
        const targetTracks = step.props.targetTracks ?? {};
        const locked = new Set(step.props.lockedTracks ?? []);
        const editableTrack = Object.keys(targetTracks).find((track) => !locked.has(track));
        if (!editableTrack) {
          throw new Error(`step_sequencer_16 step "${step.id}" has no editable track`);
        }
        const tab = page.getByTestId(`seq-track-tab-${editableTrack}`);
        if ((await tab.count()) > 0 && (await tab.isVisible())) {
          await tab.click();
        }
        const tokens = targetTracks[editableTrack]!.replace(/\|/g, '').split('');
        const targetAt0 = tokens[0]!;
        const cell0 = page.getByTestId('seq-cell-0');
        const current0 = (await cell0.getAttribute('data-velocity')) ?? '.';
        if ((targetAt0 === '.' && current0 === '.') || (targetAt0 !== '.' && current0 !== '.')) {
          await cell0.click();
        }
        // Clear another hit so a single-cell match cannot accidentally pass.
        const hitIdx = tokens.findIndex((t, idx) => idx > 0 && t !== '.');
        if (hitIdx > 0) {
          const hitCell = page.getByTestId(`seq-cell-${hitIdx}`);
          if (((await hitCell.getAttribute('data-velocity')) ?? '.') !== '.') {
            await hitCell.click();
          }
        }
        return;
      }
      default:
        throw new Error(`Unsupported step blockType "${step.blockType}" in failCompiledStep.`);
    }
  };

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const label = ((await primaryCta.textContent()) ?? '').trim().toLowerCase();
    if (label.includes('continue') && (await primaryCta.isEnabled())) {
      await primaryCta.click();
      return;
    }
    if (!(await primaryCta.isEnabled()) || attempt === 0) {
      await selectWrong();
    }
    await primaryCta.click();
  }
  throw new Error(`Failed to exhaust attempts on step "${step.id}" (${step.blockType}).`);
}

test.describe('study-day rollover, transparent locks, and unscheduled practice drills', () => {
  test('shows blocker details and next review window when locked, runs unscheduled drill without changing boxes or losing hearts', async ({
    page,
  }, testInfo) => {
    const { lesson1, conceptId, conceptTitle, poolItems } = getLessonPairFixture();
    const today = getLocalToday();
    const futureDueAt = getTomorrow4amIso();
    const nowIso = new Date().toISOString();

    await page.goto('/#/', { waitUntil: 'domcontentloaded' });
    await putProgressRecord(page, {
      version: 1,
      concepts: {
        [conceptId]: {
          box: 1,
          dueAt: futureDueAt,
          lastReviewedAt: nowIso,
          passCount: 0,
          failCount: 1,
        },
      },
      lessons: {
        [lesson1.id]: {
          completedAt: nowIso,
          completions: 1,
          hadFailures: true,
        },
      },
      items: {},
      xp: 10,
      hearts: 3,
      heartsRefilledDate: today,
      streakDays: 1,
      lastPracticeDate: today,
      dailyXp: 10,
      dailyXpDate: today,
    });

    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('home-screen')).toBeVisible();
    await assertScreenZeroOverflow(page);

    const navBox = await page.getByTestId('bottom-nav').boundingBox();
    const innerHeight = await page.evaluate(() => window.innerHeight);
    expect(navBox).not.toBeNull();
    expect(Math.abs(navBox!.y + navBox!.height - innerHeight)).toBeLessThanOrEqual(1);

    await expect(page.getByTestId('home-reviews-card')).toContainText('reviews due (0)');
    await expect(page.getByTestId('home-reviews-card')).toContainText('tomorrow 4:00 am');
    await expect(page.getByTestId('start-review-cta')).toHaveCount(0);
    await expect(page.getByTestId('start-practice-cta')).toBeEnabled();
    await expect(page.getByTestId('home-prereq-list')).toContainText(conceptTitle);
    await expect(page.getByTestId('home-prereq-list')).toContainText('box 1/2');
    await expect(page.getByTestId('home-lock-reason')).toContainText(conceptTitle);
    const startLesson = page.getByTestId('start-lesson-cta');
    await expect(startLesson).toBeDisabled();
    const startLessonBox = await startLesson.boundingBox();
    expect(startLessonBox).not.toBeNull();
    expect(startLessonBox!.y + startLessonBox!.height).toBeLessThanOrEqual(navBox!.y + 0.5);

    const brainDir = process.env.SAVE_BRAIN_SCREENSHOTS_DIR;
    if (brainDir) {
      await page.screenshot({
        path: path.join(brainDir, `home-locked-practice-${testInfo.project.name}.png`),
        fullPage: false,
      });
    }

    await page.getByTestId('start-practice-cta').click();
    await expect(page.getByTestId('review-screen')).toBeVisible();
    expect(new URL(page.url()).hash).toBe(`#/practice?concepts=${conceptId}`);
    await expect(page.getByTestId('review-screen')).toContainText('◇ practice 1 of 3');
    await expect(page.getByTestId('review-screen')).toContainText('unscheduled');
    await assertScreenZeroOverflow(page);

    // Miss item 1 intentionally (0 heart penalty), then pass items 2 and 3.
    const item1 = await findActivePoolItem(page, poolItems);
    await failCompiledStep(page, item1);
    await expect(page.getByTestId('review-screen')).toContainText('◇ practice 2 of 3');
    await assertScreenZeroOverflow(page);

    const item2 = await findActivePoolItem(page, poolItems);
    await solveCompiledStep(page, item2);
    await expect(page.getByTestId('review-screen')).toContainText('◇ practice 3 of 3');

    const item3 = await findActivePoolItem(page, poolItems);
    await solveCompiledStep(page, item3);

    await expect(page.getByTestId('review-complete-screen')).toBeVisible();
    await expect(page.getByTestId('review-complete-screen')).toContainText('practice complete');
    await expect(page.getByTestId('review-complete-screen')).toContainText('2 passed · 1 missed');
    await expect(page.getByTestId('review-complete-screen')).toContainText('unchanged');
    await expect(page.getByTestId('practice-schedule-note')).toContainText(conceptTitle);
    await assertScreenZeroOverflow(page);

    if (brainDir) {
      await page.screenshot({
        path: path.join(brainDir, `practice-complete-${testInfo.project.name}.png`),
        fullPage: false,
      });
    }

    await page.getByTestId('review-complete-home-cta').click();
    await expect(page.getByTestId('home-screen')).toBeVisible();
    await expect(page.getByTestId('home-prereq-list')).toContainText('drilled today');
    await expect(page.getByTestId('start-lesson-cta')).toBeDisabled();

    const stored = await readProgressRecord(page);
    const concepts = stored.concepts as Record<
      string,
      { box: number; dueAt: string; lastPracticedAt?: string; failCount: number; passCount: number }
    >;
    expect(concepts[conceptId]?.box).toBe(1);
    expect(concepts[conceptId]?.dueAt).toBe(futureDueAt);
    expect(typeof concepts[conceptId]?.lastPracticedAt).toBe('string');
    expect(concepts[conceptId]?.failCount).toBe(1);
    expect(concepts[conceptId]?.passCount).toBe(0);
    expect(stored.xp).toBe(14);
    expect(stored.hearts).toBe(4);
  });

  test('unlocks next lesson after overdue Box 1 concept passes spaced review', async ({ page }) => {
    const { lesson1, conceptId, conceptTitle, poolItems } = getLessonPairFixture();
    const today = getLocalToday();
    const overdueIso = new Date(Date.now() - 3_600_000).toISOString();

    await page.goto('/#/', { waitUntil: 'domcontentloaded' });
    await putProgressRecord(page, {
      version: 1,
      concepts: {
        [conceptId]: {
          box: 1,
          dueAt: overdueIso,
          lastReviewedAt: new Date(Date.now() - 86_400_000).toISOString(),
          passCount: 0,
          failCount: 1,
        },
      },
      lessons: {
        [lesson1.id]: {
          completedAt: new Date(Date.now() - 86_400_000).toISOString(),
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
      dailyXp: 0,
      dailyXpDate: today,
    });

    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('home-reviews-card')).toContainText('reviews due (1)');
    await expect(page.getByTestId('start-review-cta')).toBeEnabled();
    await expect(page.getByTestId('home-prereq-list')).toContainText(conceptTitle);
    await expect(page.getByTestId('home-prereq-list')).toContainText('due now');
    await expect(page.getByTestId('start-lesson-cta')).toBeDisabled();

    await page.getByTestId('start-review-cta').click();
    await expect(page.getByTestId('review-screen')).toBeVisible();
    const item = await findActivePoolItem(page, poolItems);
    await solveCompiledStep(page, item);

    await expect(page.getByTestId('review-complete-screen')).toBeVisible();
    await expect(page.getByTestId('review-complete-screen')).toContainText('box 1 → 2');
    await page.getByTestId('review-complete-home-cta').click();

    await expect(page.getByTestId('home-reviews-card')).toContainText('reviews due (0)');
    await expect(page.getByTestId('start-lesson-cta')).toBeEnabled();
  });

  test('recovers 1 heart via unscheduled practice drill when at 0 hearts and 0 due reviews', async ({
    page,
  }) => {
    const { lesson1, conceptId, poolItems } = getLessonPairFixture();
    const today = getLocalToday();
    const futureDueAt = getTomorrow4amIso();

    await page.goto('/#/', { waitUntil: 'domcontentloaded' });
    await putProgressRecord(page, {
      version: 1,
      concepts: {
        [conceptId]: {
          box: 2,
          dueAt: futureDueAt,
          lastReviewedAt: new Date().toISOString(),
          passCount: 1,
          failCount: 0,
        },
      },
      lessons: {
        [lesson1.id]: {
          completedAt: new Date().toISOString(),
          completions: 1,
          hadFailures: false,
        },
      },
      items: {},
      xp: 10,
      hearts: 0,
      heartsRefilledDate: today,
      streakDays: 1,
      lastPracticeDate: today,
      dailyXp: 10,
      dailyXpDate: today,
    });

    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('home-reviews-card')).toContainText('reviews due (0)');
    await expect(page.getByTestId('start-practice-cta')).toBeEnabled();
    await expect(page.getByTestId('start-practice-cta')).toContainText('earn ♥');
    await expect(page.getByTestId('start-lesson-cta')).toBeDisabled();
    await expect(page.getByTestId('home-screen')).toContainText('0 hearts left');

    await page.getByTestId('start-practice-cta').click();
    await expect(page.getByTestId('review-screen')).toBeVisible();

    for (let i = 0; i < 3; i += 1) {
      const item = await findActivePoolItem(page, poolItems);
      await solveCompiledStep(page, item);
    }

    await expect(page.getByTestId('review-complete-screen')).toBeVisible();
    await expect(page.getByTestId('review-complete-screen')).toContainText('+1');
    await page.getByTestId('review-complete-home-cta').click();

    await expect(page.getByTestId('start-lesson-cta')).toBeEnabled();

    const stored = await readProgressRecord(page);
    const concepts = stored.concepts as Record<string, { box: number; dueAt: string }>;
    expect(concepts[conceptId]?.box).toBe(2);
    expect(concepts[conceptId]?.dueAt).toBe(futureDueAt);
    expect(stored.hearts).toBe(1);
  });
});
