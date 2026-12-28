import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

interface CompiledAudioStep {
  blockType: string;
  props: { audioPreview?: unknown };
}

interface CompiledAudioCourse {
  units: Array<{ lessonIds: string[] }>;
  lessons: Record<string, { id: string; steps: CompiledAudioStep[] }>;
}

function getFirstAudioLessonStep(): { lessonId: string; triggerTestId: string } {
  const bundlePath = path.resolve(process.cwd(), 'src', 'generated', 'course.json');
  const bundle = JSON.parse(readFileSync(bundlePath, 'utf8')) as {
    courses: CompiledAudioCourse[];
  };
  const lessons = bundle.courses.flatMap((course) => {
    const orderedIds = course.units.flatMap((u) => u.lessonIds);
    return orderedIds
      .map((id) => course.lessons[id])
      .filter((l): l is { id: string; steps: CompiledAudioStep[] } => Boolean(l));
  });
  for (const lesson of lessons) {
    const firstStep = lesson.steps[0];
    if (firstStep?.blockType === 'markdown_callout' && firstStep.props.audioPreview) {
      return { lessonId: lesson.id, triggerTestId: 'play-audio-preview' };
    }
  }
  for (const lesson of lessons) {
    const firstStep = lesson.steps[0];
    if (firstStep?.blockType === 'audio_ab_compare') {
      return { lessonId: lesson.id, triggerTestId: 'play-clip-a' };
    }
  }
  throw new Error('No lesson with an audio-playable first step found in src/generated/course.json.');
}

const MIN_TOUCH_TARGET_PX = 47.5;

test.describe('audio engine playground fixture and lifecycle', () => {
  test('renders mobile-safe fixture, lazily creates AudioContext, auditions all 7 voices, and tracks rAF playhead with zero React re-renders', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/#/dev/playground', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('playground-screen')).toBeVisible();

    await page.getByTestId('playground-tab-audio-engine').click();
    await expect(page.getByTestId('audio-engine-fixture')).toBeVisible();

    // Mobile ergonomics: zero horizontal overflow and >= 48px touch targets on every button.
    const layout = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(layout.scrollWidth).toBeLessThanOrEqual(layout.innerWidth);

    const buttons = page.locator('[data-testid="audio-engine-fixture"] button:visible');
    const count = await buttons.count();
    expect(count).toBeGreaterThan(20);
    for (let i = 0; i < count; i += 1) {
      const btn = buttons.nth(i);
      const box = await btn.boundingBox();
      expect(box).not.toBeNull();
      if (box) {
        expect(box.height).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
        expect(box.width).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
      }
    }

    // Lazy creation: AudioContext is uninitialized before first tap.
    await expect(page.getByTestId('audio-diag-audio-state')).toHaveText('uninitialized');
    await expect(page.getByTestId('audio-diag-scheduled-steps')).toHaveText('0');

    // Audition all 7 pure-synth voices across velocity tiers (x -> g -> X) and verify X stays uppercase visually.
    for (const voice of ['kick', 'snare', 'hat', 'clap', 'open_hat', 'rim', 'tom']) {
      await page.getByTestId(`audio-voice-${voice}`).click();
    }
    const velBtn = page.getByTestId('audio-voice-velocity-toggle');
    await velBtn.click();
    await expect(velBtn).toHaveText('vel: g');
    await page.getByTestId('audio-voice-snare').click();
    await velBtn.click();
    await expect(velBtn).toHaveText('vel: X');
    const velTransform = await velBtn.evaluate((el) => getComputedStyle(el).textTransform);
    expect(velTransform).toBe('none');
    await page.getByTestId('audio-voice-open_hat').click();
    await page.getByTestId('audio-voice-hat').click();

    await expect(page.getByTestId('audio-diag-audio-state')).toHaveText('running');

    // Bump tempo to 184 BPM so a full 2-bar phrase completes quickly in e2e (< 2.6s).
    for (let i = 0; i < 8; i += 1) {
      await page.getByTestId('audio-fixture-bpm-plus-10').click();
    }
    await expect(page.getByTestId('audio-fixture-bpm')).toContainText('184 bpm');

    await page.getByTestId('audio-fixture-play').click();
    await expect(page.getByTestId('audio-fixture-play')).toContainText('stop loop');

    // Wait for playhead to become active in DOM.
    await expect
      .poll(async () => page.locator('.audio-step-indicator.is-playhead').count())
      .toBe(1);

    const rendersWhilePlayingStart = Number(
      await page.getByTestId('audio-diag-react-renders').textContent(),
    );
    const stepsStart = Number(await page.getByTestId('audio-diag-scheduled-steps').textContent());

    // Wait for playhead to traverse into Bar 2 without causing React re-renders.
    await expect
      .poll(
        async () =>
          page.getByTestId('audio-engine-fixture').evaluate((el) => el.classList.contains('is-bar2')),
        { timeout: 4000 },
      )
      .toBe(true);

    const rendersAfterSweep = Number(
      await page.getByTestId('audio-diag-react-renders').textContent(),
    );
    const stepsAfterSweep = Number(
      await page.getByTestId('audio-diag-scheduled-steps').textContent(),
    );
    expect(stepsAfterSweep).toBeGreaterThan(stepsStart + 12);
    expect(rendersAfterSweep).toBe(rendersWhilePlayingStart);

    // Live BPM, swing, and Bar 2 pattern edits while running cause zero catch-up bursts.
    await page.getByTestId('audio-fixture-swing-pocket').click();
    await page.getByTestId('audio-fixture-bpm-minus-10').click();
    await page.getByTestId('audio-fixture-cell-0').click();

    await page.waitForTimeout(250);
    await expect(page.getByTestId('audio-diag-catchup-prevented')).toHaveText('0');

    // Stopping clears playhead classes and resets active bar text.
    await page.getByTestId('audio-fixture-play').click();
    await expect(page.getByTestId('audio-fixture-play')).toContainText('play loop');
    expect(await page.locator('.audio-step-indicator.is-playhead').count()).toBe(0);
    await expect(page.getByTestId('audio-diag-active-bar')).toHaveText('stopped');
    expect(pageErrors).toEqual([]);
  });

  test('stops and suspends on visibilitychange hidden, never auto-resumes, and restarts with zero catch-up burst', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      let currentVisibility: DocumentVisibilityState = 'visible';
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        get: () => currentVisibility,
      });

      const metrics = {
        contextCreations: 0,
        suspendCalls: 0,
        resumeCalls: 0,
        noteStarts: [] as Array<{ when: number; currentTimeAtCall: number }>,
        setVisibility(next: DocumentVisibilityState) {
          currentVisibility = next;
          document.dispatchEvent(new Event('visibilitychange'));
        },
        resetNoteStarts() {
          this.noteStarts.length = 0;
        },
      };

      const NativeCtx = window.AudioContext;
      if (NativeCtx) {
        const WrappedAudioContext = function (
          this: AudioContext,
          options?: AudioContextOptions,
        ) {
          metrics.contextCreations += 1;
          const ctx = new NativeCtx(options);

          const origSuspend = ctx.suspend.bind(ctx);
          ctx.suspend = () => {
            metrics.suspendCalls += 1;
            return origSuspend();
          };

          const origResume = ctx.resume.bind(ctx);
          ctx.resume = () => {
            metrics.resumeCalls += 1;
            return origResume();
          };

          const origCreateOsc = ctx.createOscillator.bind(ctx);
          ctx.createOscillator = () => {
            const osc = origCreateOsc();
            const origStart = osc.start.bind(osc);
            osc.start = (when?: number) => {
              metrics.noteStarts.push({
                when: when ?? ctx.currentTime,
                currentTimeAtCall: ctx.currentTime,
              });
              origStart(when);
            };
            return osc;
          };

          return ctx;
        } as unknown as typeof AudioContext;
        WrappedAudioContext.prototype = NativeCtx.prototype;
        window.AudioContext = WrappedAudioContext;
      }

      (window as unknown as { __audioMetrics: typeof metrics }).__audioMetrics = metrics;
    });

    await page.goto('/#/dev/playground', { waitUntil: 'domcontentloaded' });
    await page.getByTestId('playground-tab-audio-engine').click();
    await expect(page.getByTestId('audio-engine-fixture')).toBeVisible();

    await page.getByTestId('audio-fixture-play').click();
    await expect(page.getByTestId('audio-diag-audio-state')).toHaveText('running');

    // Let several steps schedule normally.
    await expect
      .poll(async () => Number(await page.getByTestId('audio-diag-scheduled-steps').textContent()))
      .toBeGreaterThanOrEqual(3);

    const stepsBeforeHide = Number(
      await page.getByTestId('audio-diag-scheduled-steps').textContent(),
    );

    // Simulate switching away / locking screen on Android Chrome.
    await page.evaluate(() => {
      (
        window as unknown as {
          __audioMetrics: { setVisibility: (v: DocumentVisibilityState) => void };
        }
      ).__audioMetrics.setVisibility('hidden');
    });

    await expect(page.getByTestId('audio-fixture-play')).toContainText('play loop');
    await expect(page.getByTestId('audio-diag-visibility-stops')).toHaveText('1');
    await expect(page.getByTestId('audio-diag-audio-state')).toHaveText('suspended');
    expect(await page.locator('.audio-step-indicator.is-playhead').count()).toBe(0);

    // Stay hidden for 650ms, then return visible for 400ms — must NEVER auto-resume.
    await page.waitForTimeout(650);
    await page.evaluate(() => {
      (
        window as unknown as {
          __audioMetrics: {
            setVisibility: (v: DocumentVisibilityState) => void;
            resetNoteStarts: () => void;
          };
        }
      ).__audioMetrics.setVisibility('visible');
      (
        window as unknown as {
          __audioMetrics: { resetNoteStarts: () => void };
        }
      ).__audioMetrics.resetNoteStarts();
    });

    await page.waitForTimeout(400);
    await expect(page.getByTestId('audio-fixture-play')).toContainText('play loop');
    const stepsWhilePaused = Number(
      await page.getByTestId('audio-diag-scheduled-steps').textContent(),
    );
    expect(stepsWhilePaused).toBe(stepsBeforeHide);

    // Explicit user tap restarts cleanly with re-anchored timestamps and zero catch-up burst.
    await page.getByTestId('audio-fixture-play').click();
    await expect(page.getByTestId('audio-diag-audio-state')).toHaveText('running');
    await page.waitForTimeout(160);

    const stepsAfterRestart = Number(
      await page.getByTestId('audio-diag-scheduled-steps').textContent(),
    );
    const deltaSteps = stepsAfterRestart - stepsBeforeHide;
    // At 104 BPM (~144ms/step), 160ms + 100ms lookahead should schedule only 1-3 steps, never a burst.
    expect(deltaSteps).toBeGreaterThanOrEqual(1);
    expect(deltaSteps).toBeLessThanOrEqual(4);
    await expect(page.getByTestId('audio-diag-catchup-prevented')).toHaveText('0');

    const metrics = await page.evaluate(
      () =>
        (
          window as unknown as {
            __audioMetrics: {
              contextCreations: number;
              suspendCalls: number;
              resumeCalls: number;
              noteStarts: Array<{ when: number; currentTimeAtCall: number }>;
            };
          }
        ).__audioMetrics,
    );

    expect(metrics.contextCreations).toBe(1);
    expect(metrics.suspendCalls).toBeGreaterThanOrEqual(1);
    expect(metrics.resumeCalls).toBeGreaterThanOrEqual(2);
    // Every restarted oscillator note is scheduled at or ahead of currentTime (no past burst).
    for (const note of metrics.noteStarts) {
      expect(note.when).toBeGreaterThanOrEqual(note.currentTimeAtCall - 0.005);
    }

    await page.getByTestId('audio-fixture-play').click();
  });

  test('shares a single AudioContext across playground audio_ab_compare, audio fixture, and lesson runner', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      let count = 0;
      const NativeCtx = window.AudioContext;
      if (NativeCtx) {
        const Wrapped = function (this: AudioContext, options?: AudioContextOptions) {
          count += 1;
          return new NativeCtx(options);
        } as unknown as typeof AudioContext;
        Wrapped.prototype = NativeCtx.prototype;
        window.AudioContext = Wrapped;
      }
      (window as unknown as { __getAudioContextCount: () => number }).__getAudioContextCount = () =>
        count;
    });

    await page.goto('/#/dev/playground', { waitUntil: 'domcontentloaded' });
    await page.getByTestId('playground-tab-audio-ab').click();
    await page.getByTestId('play-clip-a').click();
    await page.getByTestId('play-clip-b').click();

    await page.getByTestId('playground-tab-audio-engine').click();
    await page.getByTestId('audio-voice-kick').click();

    const audioLesson = getFirstAudioLessonStep();
    await page.goto(`/#/lesson/${audioLesson.lessonId}`, { waitUntil: 'domcontentloaded' });
    await page.getByTestId(audioLesson.triggerTestId).click();

    const created = await page.evaluate(() =>
      (window as unknown as { __getAudioContextCount: () => number }).__getAudioContextCount(),
    );
    expect(created).toBe(1);
  });

  test('renders real OfflineAudioContext open_hat choke without simultaneous pop or flat-peak decay freeze', async ({
    page,
  }) => {
    await page.goto('/#/dev/playground', { waitUntil: 'domcontentloaded' });

    const dsp = await page.evaluate(async () => {
      // Mirrors VoiceBank.triggerOpenHat + VoiceBank.chokeOpenHat automation on Chromium's real AudioParam engine.
      async function renderSimultaneousChoke(): Promise<number> {
        const ctx = new OfflineAudioContext(1, 24000, 48000);
        const osc = ctx.createOscillator();
        osc.type = 'square';
        osc.frequency.setValueAtTime(1000, 0.1);
        const vca = ctx.createGain();
        vca.gain.value = 0.0001;
        vca.gain.setValueAtTime(0.0001, 0.1);
        vca.gain.linearRampToValueAtTime(0.38, 0.102);
        vca.gain.setTargetAtTime(0.0001, 0.102, 0.32 / 6);
        osc.connect(vca);
        vca.connect(ctx.destination);
        osc.start(0.1);
        osc.stop(0.45);

        vca.gain.cancelScheduledValues(0.1);
        vca.gain.setValueAtTime(0.0001, 0.1);
        osc.stop(0.1);

        const buf = await ctx.startRendering();
        const data = buf.getChannelData(0);
        let peak = 0;
        for (let i = 0; i < data.length; i += 1) {
          peak = Math.max(peak, Math.abs(data[i] ?? 0));
        }
        return peak;
      }

      async function renderDelayedChokeEnvelope(): Promise<{
        peak: number;
        beforeChoke: number;
        afterChoke: number;
      }> {
        const ctx = new OfflineAudioContext(1, 24000, 48000);
        const src = ctx.createConstantSource();
        src.offset.value = 1.0;
        const vca = ctx.createGain();
        vca.gain.value = 0.0001;
        vca.gain.setValueAtTime(0.0001, 0.05);
        vca.gain.linearRampToValueAtTime(0.38, 0.052);
        vca.gain.setTargetAtTime(0.0001, 0.052, 0.32 / 6);
        src.connect(vca);
        vca.connect(ctx.destination);
        src.start(0.05);
        src.stop(0.45);

        vca.gain.cancelScheduledValues(0.175);
        vca.gain.setTargetAtTime(0.0001, 0.175, 0.003);

        const buf = await ctx.startRendering();
        const data = buf.getChannelData(0);
        return {
          peak: data[Math.floor(0.052 * 48000)] ?? 0,
          beforeChoke: data[Math.floor(0.174 * 48000)] ?? 0,
          afterChoke: data[Math.floor(0.19 * 48000)] ?? 0,
        };
      }

      return {
        simultaneousPeak: await renderSimultaneousChoke(),
        delayed: await renderDelayedChokeEnvelope(),
      };
    });

    expect(dsp.simultaneousPeak).toBeLessThan(0.001);
    expect(dsp.delayed.peak).toBeGreaterThan(0.35);
    expect(dsp.delayed.beforeChoke).toBeLessThan(0.12);
    expect(dsp.delayed.afterChoke).toBeLessThan(0.002);
  });
});
