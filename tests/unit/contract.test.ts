import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  BLOCK_CATALOG,
  BlockResultSchema,
  BlockTypeSchema,
  ChangeEntryYamlSchema,
  DRUM_TRACK_NAMES,
  DrumKitSchema,
  DrumPatternSchema,
  DrumTrackNameSchema,
  FeedbackPayloadSchema,
  FeelMatcherJudgeSchema,
  FeelMatcherPropsSchema,
  FeelMatcherStepSchema,
  InteractiveStepSchema,
  JudgeCriterionSchema,
  MAX_ACTIVE_TRACKS,
  PatternAudioSpecSchema,
  ProgressBackupEnvelopeSchema,
  ProgressBackupInputSchema,
  ProgressStateSchema,
  ReviewPoolItemSchema,
  STEP_COUNT,
  SWING_PRESET_IDS,
  SWING_PRESET_LABELS,
  SWING_PRESET_VALUES,
  SettingsSchema,
  StepPatternSchema,
  StepSchema,
  StepSequencer16JudgeSchema,
  StepSequencer16PropsSchema,
  StepSequencer16StepSchema,
  SwingPresetIdSchema,
  VariationRangeSchema,
  normalizeStepPattern,
  patternHasGhost,
  patternHasHit,
  patternHasOddStepHit,
  patternsEqual,
} from '../../src/contract/index.ts';

describe('StepPatternSchema, DrumPatternSchema, PatternAudioSpecSchema, and helpers', () => {
  it('locks core pattern constants and 7-voice palette', () => {
    assert.equal(STEP_COUNT, 16);
    assert.equal(MAX_ACTIVE_TRACKS, 4);
    assert.deepEqual(DRUM_TRACK_NAMES, [
      'kick',
      'snare',
      'hat',
      'clap',
      'open_hat',
      'rim',
      'tom',
    ]);
    for (const voice of DRUM_TRACK_NAMES) {
      assert.equal(DrumTrackNameSchema.safeParse(voice).success, true);
    }
    assert.equal(DrumTrackNameSchema.safeParse('cowbell').success, false);
    assert.equal(DrumKitSchema.safeParse('808').success, true);
    assert.equal(DrumKitSchema.safeParse('909').success, false);
  });

  it('accepts valid 16-step patterns with and without beat separators', () => {
    assert.equal(StepPatternSchema.safeParse('X.x.|x.x.|X.x.|x.x.').success, true);
    assert.equal(StepPatternSchema.safeParse('X.x.x.x.X.x.x.x.').success, true);
    assert.equal(StepPatternSchema.safeParse('....|X...|..g.|X...').success, true);
    assert.equal(normalizeStepPattern('X...|X...|X...|X...'), 'X...X...X...X...');
    assert.equal(patternsEqual('X...|X...|X...|X...', 'X...X...X...X...'), true);
    assert.equal(patternHasGhost('....|X...|..g.|X...'), true);
    assert.equal(patternHasGhost('....|X...|..x.|X...'), false);
    assert.equal(patternHasHit('....|....|....|....'), false);
    assert.equal(patternHasHit('....|....|..g.|....'), true);
  });

  it('detects odd 0-based index hits (1,3,5,7,9,11,13,15) for swing audibility', () => {
    assert.equal(patternHasOddStepHit('....|....|....|....'), false);
    assert.equal(patternHasOddStepHit('X.x.|X.x.|X.x.|X.x.'), false);
    assert.equal(patternHasOddStepHit('X...|....|g...|..x.'), false);
    assert.equal(patternHasOddStepHit('.x..|....|....|....'), true);
    assert.equal(patternHasOddStepHit('....|...g|....|....'), true);
    assert.equal(patternHasOddStepHit('....|....|.X..|....'), true);
    assert.equal(patternHasOddStepHit('....|....|....|...x'), true);
    assert.equal(patternHasOddStepHit('...............g'), true);
  });

  it('rejects patterns with fewer or more than 16 steps or invalid characters', () => {
    assert.equal(StepPatternSchema.safeParse('X...|X...|X...|X..').success, false);
    assert.equal(StepPatternSchema.safeParse('X...|X...|X...|X....').success, false);
    assert.equal(StepPatternSchema.safeParse('X...|o...|X...|X...').success, false);
    assert.equal(StepPatternSchema.safeParse('').success, false);
  });

  it('enforces DrumPatternSchema strict 7-voice keys and 1..4 active-track bounds', () => {
    assert.equal(
      DrumPatternSchema.safeParse({
        kick: 'X...|....|X...|....',
        snare: '....|X...|....|X...',
        open_hat: '..x.|....|..x.|....',
        hat: 'x...|x...|x...|x...',
      }).success,
      true,
    );
    assert.equal(
      DrumPatternSchema.safeParse({
        rim: '..x.|.x..|..x.|....',
        tom: '....|....|....|..xX',
      }).success,
      true,
    );
    // Rejects 0 tracks
    assert.equal(DrumPatternSchema.safeParse({}).success, false);
    // Rejects > 4 active tracks
    assert.equal(
      DrumPatternSchema.safeParse({
        kick: 'X...|....|X...|....',
        snare: '....|X...|....|X...',
        hat: 'x.x.|x.x.|x.x.|x.x.',
        open_hat: '..x.|....|..x.|....',
        tom: '....|....|....|..xX',
      }).success,
      false,
    );
    // Rejects unknown voice keys via strictObject
    assert.equal(
      DrumPatternSchema.safeParse({
        kick: 'X...|....|X...|....',
        cowbell: 'x...|x...|x...|x...',
      }).success,
      false,
    );
  });

  it('validates PatternAudioSpecSchema defaults, 2-bar fields, and bounds', () => {
    const parsed = PatternAudioSpecSchema.parse({
      tracks: { kick: 'X...|....|X...|....' },
    });
    assert.equal(parsed.bpm, 100);
    assert.equal(parsed.swing, 0);
    assert.equal(parsed.bars, 1);
    assert.equal(parsed.kit, '808');
    assert.equal(parsed.resolveDownbeat, true);
    assert.equal(parsed.bar2Tracks, undefined);

    const twoBar = PatternAudioSpecSchema.parse({
      tracks: { kick: 'X...|....|X...|....' },
      bar2Tracks: {
        kick: 'X...|....|X...|....',
        tom: '....|....|....|..xX',
      },
      resolveDownbeat: false,
      bpm: 96,
      swing: 0.5,
      bars: 2,
    });
    assert.equal(twoBar.resolveDownbeat, false);
    assert.equal(twoBar.bars, 2);

    assert.equal(
      PatternAudioSpecSchema.safeParse({
        tracks: { kick: 'X...|....|X...|....' },
        bpm: 39,
      }).success,
      false,
    );
    assert.equal(
      PatternAudioSpecSchema.safeParse({
        tracks: { kick: 'X...|....|X...|....' },
        bpm: 221,
      }).success,
      false,
    );
    assert.equal(
      PatternAudioSpecSchema.safeParse({
        tracks: { kick: 'X...|....|X...|....' },
        swing: 1.1,
      }).success,
      false,
    );
    assert.equal(
      PatternAudioSpecSchema.safeParse({
        tracks: { kick: 'X...|....|X...|....' },
        bars: 5,
      }).success,
      false,
    );
  });

  it('validates VariationRangeSchema bounds', () => {
    assert.equal(
      VariationRangeSchema.safeParse({
        bpm: [80, 112],
        swing: [0, 0.6],
        kits: ['808'],
      }).success,
      true,
    );
    // Rejects inverted ranges or out-of-range bounds
    assert.equal(VariationRangeSchema.safeParse({ bpm: [120, 90] }).success, false);
    assert.equal(VariationRangeSchema.safeParse({ bpm: [35, 90] }).success, false);
    assert.equal(VariationRangeSchema.safeParse({ bpm: [90, 225] }).success, false);
    assert.equal(VariationRangeSchema.safeParse({ swing: [-0.1, 0.5] }).success, false);
    assert.equal(VariationRangeSchema.safeParse({ swing: [0, 1.2] }).success, false);
    assert.equal(VariationRangeSchema.safeParse({ kits: [] }).success, false);
  });
});

describe('BlockResultSchema, JudgeCriterionSchema, and BLOCK_CATALOG', () => {
  it('validates uniform block result payload', () => {
    assert.equal(
      BlockResultSchema.safeParse({ passed: true, attempts: 1 }).success,
      true,
    );
    assert.equal(
      BlockResultSchema.safeParse({
        passed: false,
        attempts: 3,
        diagnosticTag: 'missed_ghost_note',
      }).success,
      true,
    );
    assert.equal(
      BlockResultSchema.safeParse({ passed: true, attempts: -1 }).success,
      false,
    );
  });

  it('supports unified Wave 1 judge criteria', () => {
    for (const criterion of [
      'hits',
      'velocity',
      'swing',
      'bpm',
      'pitch',
      'chord_slots',
      'sustain',
    ]) {
      assert.equal(JudgeCriterionSchema.safeParse(criterion).success, true);
    }
    assert.equal(JudgeCriterionSchema.safeParse('notation').success, false);
  });

  it('registers all 6 blocks with interactive flags and plain-English .describe() notes', () => {
    assert.deepEqual(BlockTypeSchema.options, [
      'markdown_callout',
      'multiple_choice',
      'audio_ab_compare',
      'step_sequencer_16',
      'feel_matcher',
      'piano_keyboard',
    ]);
    assert.equal(BLOCK_CATALOG.markdown_callout.interactive, false);
    assert.equal(BLOCK_CATALOG.multiple_choice.interactive, true);
    assert.equal(BLOCK_CATALOG.audio_ab_compare.interactive, true);
    assert.equal(BLOCK_CATALOG.step_sequencer_16.interactive, true);
    assert.equal(BLOCK_CATALOG.feel_matcher.interactive, true);
    assert.equal(BLOCK_CATALOG.piano_keyboard.interactive, true);

    for (const [blockType, meta] of Object.entries(BLOCK_CATALOG)) {
      assert.ok(meta.description.length > 20, `Missing description for ${blockType}`);
    }
  });
});

describe('step_sequencer_16, feel_matcher, and ReviewPoolItemSchema', () => {
  it('validates step_sequencer_16 1-bar defaults, 2-bar props, strict keys, and bounds', () => {
    const oneBar = StepSequencer16StepSchema.parse({
      id: 'u1-backbeat-place-snare',
      blockType: 'step_sequencer_16',
      props: {
        prompt: 'place the backbeat snare on beats 2 and 4.',
        bpm: 100,
        targetTracks: {
          kick: 'X...|....|X...|....',
          snare: '....|X...|....|X...',
          hat: 'x.x.|x.x.|x.x.|x.x.',
        },
        explanation: 'snare hits on beats 2 and 4 answer the 1 and 3 kick anchor.',
      },
    });

    assert.deepEqual(oneBar.judge, ['hits']);
    assert.equal(oneBar.props.swing, 0);
    assert.equal(oneBar.props.kit, '808');
    assert.deepEqual(oneBar.props.lockedTracks, []);
    assert.equal(oneBar.props.bar2Starter, 'empty_unlocked');
    assert.equal(oneBar.props.bar2Label, 'your variation');
    assert.equal(oneBar.props.allowPlayTarget, true);

    const twoBarRaw = {
      id: 'u3-fill-beat4-snare-tom',
      blockType: 'step_sequencer_16' as const,
      judge: ['hits', 'velocity'] as const,
      hints: ['listen through bar 1, then focus on beat 4 of bar 2.'],
      props: {
        prompt: 'match the bar 2 beat-4 snare-to-tom turnaround fill.',
        bpm: 104,
        swing: 0,
        kit: '808' as const,
        bar1Context: {
          kick: 'X...|....|X...|....',
          snare: '....|X...|....|X...',
          hat: 'x.x.|x.x.|x.x.|x.x.',
          tom: '....|....|....|....',
        },
        targetTracks: {
          kick: 'X...|....|X...|....',
          snare: '....|X...|....|Xx..',
          hat: 'x.x.|x.x.|x.x.|....',
          tom: '....|....|....|..xX',
        },
        bar2Starter: 'copy_bar1' as const,
        bar2Label: 'your fill' as const,
        lockedTracks: ['kick'] as const,
        initialFocusTrack: 'tom' as const,
        allowPlayTarget: true,
        explanation: 'dropping beat 4 hat and rising into tom resolves back into bar 1 beat 1.',
      },
    };
    assert.equal(StepSchema.safeParse(twoBarRaw).success, true);
    assert.equal(InteractiveStepSchema.safeParse(twoBarRaw).success, true);
    assert.equal(
      ReviewPoolItemSchema.safeParse({
        ...twoBarRaw,
        variation: { bpm: [96, 112] },
      }).success,
      true,
    );

    // Rejects bpm/swing in StepSequencer16JudgeSchema and empty judge arrays
    assert.equal(StepSequencer16JudgeSchema.safeParse([]).success, false);
    assert.equal(StepSequencer16JudgeSchema.safeParse(['bpm']).success, false);
    assert.equal(StepSequencer16JudgeSchema.safeParse(['swing']).success, false);

    // Rejects > 3 lockedTracks, out-of-range bpm/swing, and unknown prop keys
    assert.equal(
      StepSequencer16PropsSchema.safeParse({
        ...oneBar.props,
        lockedTracks: ['kick', 'snare', 'hat', 'clap'],
      }).success,
      false,
    );
    assert.equal(
      StepSequencer16PropsSchema.safeParse({
        ...oneBar.props,
        bpm: 35,
      }).success,
      false,
    );
    assert.equal(
      StepSequencer16PropsSchema.safeParse({
        ...oneBar.props,
        swing: 1.5,
      }).success,
      false,
    );
    assert.equal(
      StepSequencer16PropsSchema.safeParse({
        ...oneBar.props,
        unknownSlider: true,
      }).success,
      false,
    );
  });

  it('locks discrete swing preset constants and validates feel_matcher props and bounds', () => {
    assert.deepEqual(SWING_PRESET_IDS, ['straight', 'light', 'pocket', 'shuffle']);
    assert.deepEqual(SWING_PRESET_VALUES, {
      straight: 0.0,
      light: 0.25,
      pocket: 0.5,
      shuffle: 0.95,
    });
    assert.deepEqual(SWING_PRESET_LABELS, {
      straight: 'straight 50%',
      light: 'light 54%',
      pocket: 'pocket 58%',
      shuffle: 'shuffle 66%',
    });
    for (const preset of SWING_PRESET_IDS) {
      assert.equal(SwingPresetIdSchema.safeParse(preset).success, true);
    }
    assert.equal(SwingPresetIdSchema.safeParse('triplet').success, false);

    const feelStep = FeelMatcherStepSchema.parse({
      id: 'u3-stage1-feel-swung-funk',
      blockType: 'feel_matcher',
      judge: ['bpm', 'swing'],
      props: {
        prompt: "match the target groove's tempo and swing pocket.",
        tracks: {
          kick: 'X...|...x|..x.|....',
          snare: '....|X..g|.g..|X..g',
          hat: 'X.x.|X.xg|X.x.|X.xg',
        },
        targetBpm: 92,
        initialBpm: 120,
        explanation: '92 bpm with 58% pocket swing delays the e and a ghost snares.',
      },
    });

    assert.equal(feelStep.props.kit, '808');
    assert.equal(feelStep.props.allowOctaveFlip, false);
    assert.equal(feelStep.props.targetSwingPreset, 'straight');
    assert.equal(feelStep.props.initialSwingPreset, 'straight');
    assert.deepEqual(feelStep.props.swingPresets, ['straight', 'pocket', 'shuffle']);
    assert.equal(feelStep.props.bpmTolerance, undefined);

    assert.equal(StepSchema.safeParse(feelStep).success, true);
    assert.equal(InteractiveStepSchema.safeParse(feelStep).success, true);
    assert.equal(
      ReviewPoolItemSchema.safeParse({
        ...feelStep,
        judge: ['bpm'],
        variation: { kits: ['808'] },
      }).success,
      true,
    );

    // Rejects non-interactive markdown_callout inside ReviewPoolItemSchema
    assert.equal(
      ReviewPoolItemSchema.safeParse({
        id: 'bad-pool-callout',
        blockType: 'markdown_callout',
        props: { body: 'not interactive' },
      }).success,
      false,
    );

    // Rejects hits/velocity or empty judge array on FeelMatcherJudgeSchema
    assert.equal(FeelMatcherJudgeSchema.safeParse([]).success, false);
    assert.equal(FeelMatcherJudgeSchema.safeParse(['hits']).success, false);
    assert.equal(FeelMatcherJudgeSchema.safeParse(['velocity']).success, false);

    // Rejects out-of-range targetBpm/initialBpm (50..210), bpmTolerance (5..25 int), swingPresets (2..4), and unknown keys
    assert.equal(
      FeelMatcherPropsSchema.safeParse({ ...feelStep.props, targetBpm: 49 }).success,
      false,
    );
    assert.equal(
      FeelMatcherPropsSchema.safeParse({ ...feelStep.props, initialBpm: 211 }).success,
      false,
    );
    assert.equal(
      FeelMatcherPropsSchema.safeParse({ ...feelStep.props, bpmTolerance: 4 }).success,
      false,
    );
    assert.equal(
      FeelMatcherPropsSchema.safeParse({ ...feelStep.props, bpmTolerance: 26 }).success,
      false,
    );
    assert.equal(
      FeelMatcherPropsSchema.safeParse({ ...feelStep.props, bpmTolerance: 7.5 }).success,
      false,
    );
    assert.equal(
      FeelMatcherPropsSchema.safeParse({
        ...feelStep.props,
        swingPresets: ['straight'],
      }).success,
      false,
    );
    assert.equal(
      FeelMatcherPropsSchema.safeParse({
        ...feelStep.props,
        swingPresets: ['straight', 'light', 'pocket', 'shuffle', 'straight'],
      }).success,
      false,
    );
    assert.equal(
      FeelMatcherPropsSchema.safeParse({
        ...feelStep.props,
        extraProp: 'nope',
      }).success,
      false,
    );
  });
});

describe('storage, backup envelope, feedback, and changes schemas', () => {
  it('validates progress, settings defaults, and optional backupNudgeDismissedAt', () => {
    const progress = ProgressStateSchema.parse({ version: 1 });
    assert.equal(progress.hearts, 5);
    assert.equal(progress.xp, 0);

    const settings = SettingsSchema.parse({ version: 1 });
    assert.equal(settings.cropStatusBarDefault, false);
    assert.equal(settings.githubRepo, 'learn-hub');
    assert.equal(settings.themeMode, 'dark');
    assert.equal(settings.audioLatencyMode, 'auto');
    assert.equal(settings.manualAudioLatencyMs, 0);
    assert.equal(settings.backupNudgeDismissedAt, undefined);

    assert.equal(SettingsSchema.parse({ version: 1, themeMode: 'light' }).themeMode, 'light');
    assert.equal(SettingsSchema.parse({ version: 1, themeMode: 'system' }).themeMode, 'system');
    assert.equal(SettingsSchema.safeParse({ version: 1, themeMode: 'sepia' }).success, false);

    assert.equal(
      SettingsSchema.parse({ version: 1, audioLatencyMode: 'manual', manualAudioLatencyMs: 185 })
        .audioLatencyMode,
      'manual',
    );
    assert.equal(
      SettingsSchema.parse({ version: 1, manualAudioLatencyMs: 185.6 }).manualAudioLatencyMs,
      186,
    );
    assert.equal(
      SettingsSchema.parse({ version: 1, manualAudioLatencyMs: -40 }).manualAudioLatencyMs,
      0,
    );
    assert.equal(
      SettingsSchema.parse({ version: 1, manualAudioLatencyMs: 950 }).manualAudioLatencyMs,
      600,
    );
    assert.equal(
      SettingsSchema.safeParse({ version: 1, audioLatencyMode: 'bluetooth' }).success,
      false,
    );
    assert.equal(
      SettingsSchema.safeParse({ version: 1, manualAudioLatencyMs: Number.NaN }).success,
      false,
    );

    const dismissedSettings = SettingsSchema.parse({
      version: 1,
      backupNudgeDismissedAt: '2026-12-28T19:00:00Z',
    });
    assert.equal(dismissedSettings.backupNudgeDismissedAt, '2026-12-28T19:00:00Z');
  });

  it('validates ProgressBackupEnvelopeSchema and ProgressBackupInputSchema', () => {
    const rawProgress = ProgressStateSchema.parse({
      version: 1,
      xp: 120,
      streakDays: 4,
    });
    const envelope = {
      app: 'learn-hub' as const,
      formatVersion: 1 as const,
      exportedAt: '2026-12-28T19:15:00Z',
      progress: rawProgress,
    };

    const parsedEnvelope = ProgressBackupEnvelopeSchema.parse(envelope);
    assert.equal(parsedEnvelope.app, 'learn-hub');
    assert.equal(parsedEnvelope.formatVersion, 1);
    assert.equal(parsedEnvelope.progress.xp, 120);

    assert.equal(ProgressBackupInputSchema.safeParse(envelope).success, true);
    assert.equal(ProgressBackupInputSchema.safeParse(rawProgress).success, true);

    assert.equal(
      ProgressBackupEnvelopeSchema.safeParse({ ...envelope, app: 'other-app' }).success,
      false,
    );
    assert.equal(
      ProgressBackupEnvelopeSchema.safeParse({ ...envelope, formatVersion: 2 }).success,
      false,
    );
    assert.equal(
      ProgressBackupInputSchema.safeParse({ version: 2 }).success,
      false,
    );
  });

  it('requires feedback to include at least one tag, note, or attachment', () => {
    const base = {
      id: 'fb-001',
      createdAt: '2026-12-27T19:00:00Z',
      source: 'flag_button' as const,
      diagnostics: {
        appVersion: '0.1.0',
        route: '#/lesson/placeholder-loop',
        itemAttempts: {},
        viewport: { width: 410, height: 914 },
        dpr: 3.125,
        safeAreaInsets: { top: 44, right: 0, bottom: 24, left: 0 },
      },
    };

    assert.equal(FeedbackPayloadSchema.safeParse({ ...base, tags: [], note: '   ' }).success, false);
    assert.equal(
      FeedbackPayloadSchema.safeParse({ ...base, tags: ['confusing'], note: '' }).success,
      true,
    );
  });

  it('validates change entry dates and defaults', () => {
    const parsed = ChangeEntryYamlSchema.parse({
      date: '2026-12-27',
      summary: 'initial setup',
    });
    assert.deepEqual(parsed.feedbackIds, []);
    assert.deepEqual(parsed.placeholders, []);
    assert.equal(
      ChangeEntryYamlSchema.safeParse({ date: '27-12-2026', summary: 'bad date' }).success,
      false,
    );
  });
});
