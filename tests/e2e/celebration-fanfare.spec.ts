import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';

interface CompiledStep {
  id: string;
  blockType: string;
  judge?: string[];
  props: {
    correctChoice?: 'A' | 'B';
    correctOptionId?: string;
    targetTracks?: Record<string, string>;
    lockedTracks?: string[];
    bar2Starter?: string;
  };
}

interface CompiledLesson {
  id: string;
  steps: CompiledStep[];
}

function loadLesson(lessonId: string): CompiledLesson {
  const bundlePath = path.resolve(process.cwd(), 'src', 'generated', 'course.json');
  const bundle = JSON.parse(readFileSync(bundlePath, 'utf8')) as {
    courses: Array<{ lessons: Record<string, CompiledLesson> }>;
  };
  const lesson = bundle.courses[0]?.lessons[lessonId];
  if (!lesson) {
    throw new Error(`Lesson ${lessonId} not found in src/generated/course.json`);
  }
  return lesson;
}

function parseSteps(pattern: string): string[] {
  return pattern.replaceAll('|', '').split('');
}

async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
}

async function solveStepAndCheck(page: Page, step: CompiledStep): Promise<void> {
  if (step.blockType === 'audio_ab_compare') {
    const suffix = step.props.correctChoice === 'A' ? 'a' : 'b';
    await page.getByTestId(`choose-clip-${suffix}`).click();
    await page.getByTestId('block-primary-cta').click();
    return;
  }
  if (step.blockType === 'multiple_choice') {
    await page.getByTestId(`mc-option-${step.props.correctOptionId}`).click();
    await page.getByTestId('block-primary-cta').click();
    return;
  }
  if (step.blockType === 'step_sequencer_16') {
    const targetTracks = step.props.targetTracks ?? {};
    const locked = new Set(step.props.lockedTracks ?? []);
    for (const [track, pattern] of Object.entries(targetTracks)) {
      if (locked.has(track)) continue;
      const tab = page.getByTestId(`seq-track-tab-${track}`);
      if (await tab.isVisible()) {
        await tab.click();
      }
      const steps = parseSteps(pattern);
      for (let idx = 0; idx < steps.length; idx += 1) {
        if (steps[idx] !== '.') {
          const cell = page.getByTestId(`seq-cell-${idx}`);
          if ((await cell.getAttribute('data-velocity')) === '.') {
            await cell.click();
          }
        }
      }
    }
    await page.getByTestId('block-primary-cta').click();
  }
}

test.describe('drum-synth rave fanfare and neon celebration overlay', () => {
  test('shows non-blocking step and lesson overlays, skips callout/revealed, and clears on exit', async ({
    page,
  }) => {
    const lesson = loadLesson('u1-pulse-and-grid');
    await page.goto(`/#/lesson/${lesson.id}`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('lesson-screen')).toBeVisible();

    const overlay = page.getByTestId('celebration-overlay');

    // Step 1: audio_ab_compare pass triggers 'step' overlay with pointer-events: none and no overflow.
    await solveStepAndCheck(page, lesson.steps[0]!);
    await expect(overlay).toBeVisible();
    await expect(overlay).toHaveAttribute('data-celebration-kind', 'step');
    const pointerEvents = await overlay.evaluate((el) => getComputedStyle(el).pointerEvents);
    expect(pointerEvents).toBe('none');
    await expectNoHorizontalOverflow(page);

    // Overlay auto-clears cleanly.
    await expect(overlay).toHaveCount(0, { timeout: 2000 });

    // Clicking continue on the passed step must NOT re-trigger the celebration overlay.
    await page.getByTestId('block-primary-cta').click();

    // Step 2: markdown_callout continue must NOT trigger celebration overlay.
    expect(lesson.steps[1]!.blockType).toBe('markdown_callout');
    await page.getByTestId('block-primary-cta').click();
    await expect(overlay).toHaveCount(0);

    // Complete remaining steps through the final step to reach lesson complete.
    for (let i = 2; i < lesson.steps.length; i += 1) {
      const step = lesson.steps[i]!;
      await solveStepAndCheck(page, step);
      await expect(page.getByTestId('feedback-banner')).toContainText(/correct|match/);
      await expect(overlay).toHaveAttribute('data-celebration-kind', 'step');
      await page.getByTestId('block-primary-cta').click();
    }

    await expect(page.getByTestId('lesson-complete-screen')).toBeVisible();
    await expect(overlay).toBeVisible();
    await expect(overlay).toHaveAttribute('data-celebration-kind', 'lesson');
    const lessonOverlayStyle = await overlay.evaluate((el) => getComputedStyle(el).pointerEvents);
    expect(lessonOverlayStyle).toBe('none');
    await expectNoHorizontalOverflow(page);

    // Exiting lesson complete clears the celebration overlay immediately.
    await page.getByTestId('lesson-complete-home-cta').click();
    await expect(page.getByTestId('home-screen')).toBeVisible();
    await expect(overlay).toHaveCount(0);
  });

  test('does not celebrate on 3-try revealed answers', async ({ page }) => {
    const lesson = loadLesson('u1-pulse-and-grid');
    const first = lesson.steps[0]!;
    const wrongSuffix = first.props.correctChoice === 'A' ? 'b' : 'a';

    await page.goto(`/#/lesson/${lesson.id}`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('lesson-screen')).toBeVisible();

    for (let attempt = 0; attempt < 3; attempt += 1) {
      await page.getByTestId(`choose-clip-${wrongSuffix}`).click();
      await page.getByTestId('block-primary-cta').click();
    }
    await expect(page.getByTestId('feedback-banner')).toContainText('answer revealed');
    await expect(page.getByTestId('celebration-overlay')).toHaveCount(0);
  });

  test('honors prefers-reduced-motion with static neon glow and no beams/confetti', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const lesson = loadLesson('u1-pulse-and-grid');
    await page.goto(`/#/lesson/${lesson.id}`, { waitUntil: 'domcontentloaded' });
    await solveStepAndCheck(page, lesson.steps[0]!);

    const overlay = page.getByTestId('celebration-overlay');
    await expect(overlay).toBeVisible();
    const styles = await overlay.evaluate((el) => {
      const confetti = el.querySelector('.celebration-confetti');
      const pulse = el.querySelector('.celebration-pulse');
      const glow = el.querySelector('.celebration-glow');
      return {
        confettiDisplay: confetti ? getComputedStyle(confetti).display : null,
        pulseDisplay: pulse ? getComputedStyle(pulse).display : null,
        glowAnim: glow ? getComputedStyle(glow).animationName : null,
        glowOpacity: glow ? Number(getComputedStyle(glow).opacity) : 0,
      };
    });
    expect(styles.confettiDisplay).toBe('none');
    expect(styles.pulseDisplay).toBe('none');
    expect(styles.glowAnim).toBe('none');
    expect(styles.glowOpacity).toBeGreaterThan(0);
  });

  test('renders >=48px fanfare preview buttons in AudioEngineFixture without overflow', async ({
    page,
  }) => {
    await page.goto('/#/dev/playground?fixture=audio-engine', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('audio-engine-fixture')).toBeVisible();

    const stepBtn = page.getByTestId('audio-fixture-fanfare-step');
    const lessonBtn = page.getByTestId('audio-fixture-fanfare-lesson');
    await expect(stepBtn).toBeVisible();
    await expect(lessonBtn).toBeVisible();
    await expect(stepBtn).toHaveText('step fanfare');
    await expect(lessonBtn).toHaveText('lesson fanfare');

    for (const btn of [stepBtn, lessonBtn]) {
      const box = await btn.boundingBox();
      expect(box).not.toBeNull();
      if (box) {
        expect(box.height).toBeGreaterThanOrEqual(47.5);
        expect(box.width).toBeGreaterThanOrEqual(47.5);
      }
    }

    await stepBtn.click();
    await expect(page.getByTestId('audio-diag-audio-state')).toHaveText('running');
    await lessonBtn.click();
    await expect(page.getByTestId('audio-diag-audio-state')).toHaveText('running');
    await expectNoHorizontalOverflow(page);
  });
});
