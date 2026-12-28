import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { StepPatternSchema, parseStepPattern } from '../../src/contract/index.ts';
import { EMPTY_STEP_PATTERN } from '../../src/blocks/patternModel.ts';
import {
  SANDBOX_MAX_BPM,
  SANDBOX_MIN_BPM,
  SANDBOX_PRESETS,
  SANDBOX_SWING_PRESETS,
  SANDBOX_VOICES,
  buildPlayablePattern,
  clearAllInBar,
  clearTrackInBar,
  computeTapTempoBpm,
  copyBar1ToBar2,
  createEmptyPatterns,
  createStateFromPreset,
  deserializeSandboxState,
  hasTrackHits,
  serializeSandboxState,
} from '../../src/sandbox/presets.ts';

describe('sandbox presets', () => {
  it('includes all required starter grooves and valid 16-step patterns', () => {
    const ids = SANDBOX_PRESETS.map((p) => p.id);
    for (const required of ['blank', 'basic-rock', 'boom-bap', 'd-beat', 'tresillo', 'cumbia']) {
      assert.ok(ids.includes(required), `missing preset: ${required}`);
    }

    for (const preset of SANDBOX_PRESETS) {
      assert.ok(preset.bpm >= SANDBOX_MIN_BPM && preset.bpm <= SANDBOX_MAX_BPM);
      assert.ok(preset.swing >= 0 && preset.swing <= 1);
      assert.ok(preset.bars === 1 || preset.bars === 2);
      assert.equal(preset.label, preset.label.toLowerCase());

      for (const bar of [preset.bar1, preset.bar2].filter(Boolean)) {
        for (const [voice, pattern] of Object.entries(bar!)) {
          assert.ok(SANDBOX_VOICES.includes(voice as (typeof SANDBOX_VOICES)[number]));
          assert.equal(StepPatternSchema.safeParse(pattern).success, true, `${preset.id}.${voice}`);
          assert.equal(parseStepPattern(pattern!).length, 16);
        }
      }
    }
  });

  it('defines the 5 expected swing presets', () => {
    assert.deepEqual(
      SANDBOX_SWING_PRESETS.map((p) => p.pct),
      [0, 35, 55, 75, 95],
    );
  });

  it('copies bar1 to bar2 on 1-bar presets when initializing state', () => {
    const state = createStateFromPreset('cumbia');
    assert.equal(state.bars, 1);
    assert.equal(state.bar1.kick, state.bar2.kick);
    assert.equal(hasTrackHits(state.bar1.kick), true);
  });
});

describe('sandbox pattern helpers', () => {
  it('buildPlayablePattern strips muted and empty tracks', () => {
    const patterns = createEmptyPatterns();
    patterns.kick = 'X...|....|X...|....';
    patterns.snare = '....|X...|....|X...';
    patterns.rim = '....|....|..X.|....';

    const unmuted = buildPlayablePattern(patterns, {});
    assert.deepEqual(Object.keys(unmuted), ['kick', 'snare', 'rim']);

    const muted = buildPlayablePattern(patterns, { snare: true, rim: true });
    assert.deepEqual(Object.keys(muted), ['kick']);

    const allMuted = buildPlayablePattern(patterns, { kick: true, snare: true, rim: true });
    assert.deepEqual(allMuted, { kick: EMPTY_STEP_PATTERN });
  });

  it('copyBar1ToBar2 clones bar1 patterns without aliasing', () => {
    const state = createStateFromPreset('basic-rock');
    state.bar1.clap = 'X...|X...|X...|X...';
    const copied = copyBar1ToBar2(state);
    assert.equal(copied.bar2.clap, 'X...|X...|X...|X...');
    copied.bar2.clap = EMPTY_STEP_PATTERN;
    assert.equal(state.bar1.clap, 'X...|X...|X...|X...');
  });

  it('clearTrackInBar and clearAllInBar only mutate the selected bar', () => {
    const state = createStateFromPreset('basic-rock');
    const clearedTrack = clearTrackInBar(state, 'kick', 0);
    assert.equal(clearedTrack.bar1.kick, EMPTY_STEP_PATTERN);
    assert.equal(clearedTrack.bar2.kick, state.bar2.kick);
    assert.equal(clearedTrack.bar1.snare, state.bar1.snare);

    const clearedBar2 = clearAllInBar(state, 1);
    for (const voice of SANDBOX_VOICES) {
      assert.equal(clearedBar2.bar2[voice], EMPTY_STEP_PATTERN);
    }
    assert.equal(clearedBar2.bar1.kick, state.bar1.kick);
  });
});

describe('computeTapTempoBpm', () => {
  it('returns null when fewer than 2 taps exist', () => {
    assert.equal(computeTapTempoBpm([]), null);
    assert.equal(computeTapTempoBpm([1000]), null);
  });

  it('computes BPM from steady tap intervals', () => {
    assert.equal(computeTapTempoBpm([0, 500, 1000, 1500]), 120);
    assert.equal(computeTapTempoBpm([1000, 1600, 2200]), 100);
  });

  it('resets across long gaps and clamps to sandbox BPM bounds', () => {
    assert.equal(computeTapTempoBpm([0, 1000, 5000, 5500, 6000]), 120);
    assert.equal(computeTapTempoBpm([0, 5000]), null);
    assert.equal(computeTapTempoBpm([0, 100, 200]), SANDBOX_MAX_BPM);
    assert.equal(computeTapTempoBpm([0, 1500, 3000]), SANDBOX_MIN_BPM);
  });
});

describe('sandbox state serialization', () => {
  it('round-trips full sandbox state cleanly', () => {
    const initial = createStateFromPreset('boom-bap');
    initial.bpm = 94;
    initial.swing = 0.75;
    initial.activeBar = 1;
    initial.focusedTrack = 'hat';
    initial.brush = 'g';
    initial.mutedTracks = { rim: true };

    const restored = deserializeSandboxState(serializeSandboxState(initial));
    assert.deepEqual(restored, initial);
  });

  it('recovers gracefully from corrupt or invalid stored data', () => {
    const fallback = createStateFromPreset('basic-rock');
    assert.deepEqual(deserializeSandboxState(null), fallback);
    assert.deepEqual(deserializeSandboxState('{not-json'), fallback);

    const sanitized = deserializeSandboxState(
      JSON.stringify({
        presetId: 'unknown',
        bpm: 999,
        swing: -2,
        bars: 1,
        activeBar: 1,
        focusedTrack: 'cowbell',
        brush: 'z',
        mutedTracks: { kick: true, bogus: true },
        bar1: {
          kick: 'BAD!',
          snare: '....|X...|....|X...',
        },
      }),
    );

    assert.equal(sanitized.presetId, 'blank');
    assert.equal(sanitized.bpm, SANDBOX_MAX_BPM);
    assert.equal(sanitized.swing, 0);
    assert.equal(sanitized.bars, 1);
    assert.equal(sanitized.activeBar, 0);
    assert.equal(sanitized.focusedTrack, 'kick');
    assert.equal(sanitized.brush, 'x');
    assert.deepEqual(sanitized.mutedTracks, { kick: true });
    assert.equal(sanitized.bar1.kick, EMPTY_STEP_PATTERN);
    assert.equal(sanitized.bar1.snare, '....|X...|....|X...');
  });
});
