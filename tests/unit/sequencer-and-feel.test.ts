import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  FeelMatcherStepSchema,
  StepSequencer16StepSchema,
  normalizeStepPattern,
} from '../../src/contract/index.ts';
import type { FeelMatcherProps, StepSequencer16Props } from '../../src/contract/index.ts';
import { formatSwingChip } from '../../src/blocks/patternModel.ts';
import {
  clearSequencerAll,
  clearSequencerTrack,
  computePopoverPosition,
  createSequencerState,
  diagnoseSequencerFailure,
  editSequencerCell,
  gradeSequencer,
  resolveInitialEditableTracks,
  resolveInitialFocusTrack,
  sequencerToBlockResult,
  submitSequencerAttempt,
  tapCellToken,
} from '../../src/blocks/step_sequencer_16/model.ts';
import {
  applyBpmDelta,
  applyOctaveFlip,
  createFeelState,
  feelToBlockResult,
  gradeFeelMatcher,
  resolveBpmTolerance,
  submitFeelAttempt,
} from '../../src/blocks/feel_matcher/model.ts';
import { PLAYGROUND_FIXTURES } from '../../src/blocks/playground/fixtures.ts';

function makeSeqProps(overrides: Partial<StepSequencer16Props> = {}): StepSequencer16Props {
  return {
    prompt: 'build the groove.',
    bpm: 96,
    swing: 0,
    kit: '808',
    targetTracks: {
      kick: 'X...|....|X...|....',
      snare: '....|X...|....|X...',
      hat: 'x.x.|x.x.|x.x.|x.x.',
    },
    lockedTracks: [],
    bar2Starter: 'empty_unlocked',
    bar2Label: 'your variation',
    allowPlayTarget: true,
    explanation: 'kick on 1 and 3, snare on 2 and 4.',
    ...overrides,
  };
}

function makeFeelProps(overrides: Partial<FeelMatcherProps> = {}): FeelMatcherProps {
  return {
    prompt: 'match tempo and swing.',
    tracks: {
      kick: 'X...|...x|..x.|....',
      snare: '....|X..g|.g..|X..g',
      hat: 'X.x.|X.xg|X.x.|X.xg',
    },
    kit: '808',
    targetBpm: 92,
    initialBpm: 120,
    allowOctaveFlip: true,
    targetSwingPreset: 'pocket',
    initialSwingPreset: 'straight',
    swingPresets: ['straight', 'pocket', 'shuffle'],
    explanation: '92 bpm with 58% pocket swing.',
    ...overrides,
  };
}

describe('formatSwingChip', () => {
  it('formats MPC swing percentages matching RFC-001 and RFC-002', () => {
    assert.equal(formatSwingChip(0), 'straight');
    assert.equal(formatSwingChip(0.25), 'swing 54%');
    assert.equal(formatSwingChip(0.5), 'swing 58%');
    assert.equal(formatSwingChip(0.6), 'swing 60%');
    assert.equal(formatSwingChip(0.95), 'swing 66%');
  });
});

describe('step_sequencer_16 model', () => {
  it('resolves initial tracks for 1-bar, 2-bar copy_bar1, empty_unlocked, custom, and locked tracks', () => {
    const oneBar = resolveInitialEditableTracks(
      makeSeqProps({
        starterTracks: { snare: '....|....|....|....' },
        lockedTracks: ['kick'],
      }),
    );
    assert.equal(normalizeStepPattern(oneBar.kick!), 'X.......X.......');
    assert.equal(normalizeStepPattern(oneBar.snare!), '................');
    assert.equal(normalizeStepPattern(oneBar.hat!), '................');

    const twoBarCopy = resolveInitialEditableTracks(
      makeSeqProps({
        bar1Context: {
          kick: 'X...|....|X...|....',
          snare: '....|X...|....|X...',
          hat: 'x.x.|x.x.|x.x.|x.x.',
        },
        targetTracks: {
          kick: 'X...|....|X...|....',
          snare: '....|X...|....|Xx..',
          hat: 'x.x.|x.x.|x.x.|....',
        },
        bar2Starter: 'copy_bar1',
        lockedTracks: ['kick'],
      }),
    );
    assert.equal(normalizeStepPattern(twoBarCopy.kick!), 'X.......X.......');
    assert.equal(normalizeStepPattern(twoBarCopy.snare!), '....X.......X...');
    assert.equal(normalizeStepPattern(twoBarCopy.hat!), 'x.x.x.x.x.x.x.x.');

    const twoBarEmpty = resolveInitialEditableTracks(
      makeSeqProps({
        bar1Context: {
          kick: 'X...|....|X...|....',
          snare: '....|X...|....|X...',
          hat: 'x.x.|x.x.|x.x.|x.x.',
        },
        bar2Starter: 'empty_unlocked',
        lockedTracks: ['kick'],
      }),
    );
    assert.equal(normalizeStepPattern(twoBarEmpty.kick!), 'X.......X.......');
    assert.equal(normalizeStepPattern(twoBarEmpty.snare!), '................');
  });

  it('picks initial focus track respecting unlocked tracks and low-to-high order', () => {
    assert.equal(
      resolveInitialFocusTrack(makeSeqProps({ lockedTracks: ['kick'], initialFocusTrack: 'kick' })),
      'snare',
    );
    assert.equal(
      resolveInitialFocusTrack(makeSeqProps({ lockedTracks: ['kick'], initialFocusTrack: 'hat' })),
      'hat',
    );
  });

  it('toggles any active velocity token directly off on tap and rest to x', () => {
    assert.equal(tapCellToken('.'), 'x');
    assert.equal(tapCellToken('x'), '.');
    assert.equal(tapCellToken('X'), '.');
    assert.equal(tapCellToken('g'), '.');
  });

  it('grades hits vs hits+velocity deterministically and assigns track badges', () => {
    const props = makeSeqProps({
      targetTracks: {
        kick: 'X...|....|X...|....',
        snare: '....|X..g|....|X...',
        hat: 'X.x.|X.x.|X.x.|X.x.',
      },
    });
    const userFlat = {
      kick: 'x...|....|x...|....',
      snare: '....|x..x|....|x...',
      hat: 'x.x.|x.x.|x.x.|x.x.',
    };

    const hitsOnly = gradeSequencer(userFlat, props, ['hits']);
    assert.equal(hitsOnly.passed, true);
    assert.equal(hitsOnly.tracks.snare?.badge, null);

    const withVel = gradeSequencer(userFlat, props, ['hits', 'velocity']);
    assert.equal(withVel.passed, false);
    assert.equal(withVel.tracks.snare?.badge, '!');
    assert.equal(withVel.tracks.hat?.badge, '!');
    assert.equal(withVel.diagnosticTag, 'ghost_as_full_hit');
  });

  it('detects all 7 deterministic diagnosticTag priority branches', () => {
    // 1. backbeat_on_1_and_3
    assert.equal(
      diagnoseSequencerFailure(
        { kick: 'X...|....|X...|....', snare: 'X...|....|X...|....', hat: 'x.x.|x.x.|x.x.|x.x.' },
        makeSeqProps(),
        ['hits'],
      ),
      'backbeat_on_1_and_3',
    );

    // 2. ghost_as_full_hit
    assert.equal(
      diagnoseSequencerFailure(
        { kick: 'X...|....|X...|....', snare: '....|X..x|....|X...', hat: 'x.x.|x.x.|x.x.|x.x.' },
        makeSeqProps({
          targetTracks: {
            kick: 'X...|....|X...|....',
            snare: '....|X..g|....|X...',
            hat: 'x.x.|x.x.|x.x.|x.x.',
          },
        }),
        ['hits', 'velocity'],
      ),
      'ghost_as_full_hit',
    );

    // 3. accent_hierarchy_flat
    assert.equal(
      diagnoseSequencerFailure(
        { kick: 'X...|....|X...|....', snare: '....|X...|....|X...', hat: 'x.x.|x.x.|x.x.|x.x.' },
        makeSeqProps({
          targetTracks: {
            kick: 'X...|....|X...|....',
            snare: '....|X...|....|X...',
            hat: 'X.x.|X.x.|X.x.|X.x.',
          },
        }),
        ['hits', 'velocity'],
      ),
      'accent_hierarchy_flat',
    );

    // 4. open_hat_unchoked_bleed (1-bar wrap step 15 -> step 0)
    assert.equal(
      diagnoseSequencerFailure(
        {
          open_hat: '....|....|....|...x',
          hat: '....|x.x.|x.x.|x...',
        },
        makeSeqProps({
          targetTracks: {
            open_hat: '....|....|....|...x',
            hat: 'x...|x.x.|x.x.|x...',
          },
        }),
        ['hits'],
      ),
      'open_hat_unchoked_bleed',
    );

    // 4b. open_hat_unchoked_bleed (2-bar wrap bar1 step 15 -> bar2 step 0)
    assert.equal(
      diagnoseSequencerFailure(
        {
          open_hat: '....|....|....|....',
          hat: '....|x.x.|x.x.|x.x.',
        },
        makeSeqProps({
          bar1Context: {
            open_hat: '....|....|....|...x',
            hat: 'x.x.|x.x.|x.x.|x...',
          },
          targetTracks: {
            open_hat: '....|....|....|....',
            hat: 'x...|x.x.|x.x.|x.x.',
          },
        }),
        ['hits'],
      ),
      'open_hat_unchoked_bleed',
    );

    // 5. shift_off_by_one_16th
    assert.equal(
      diagnoseSequencerFailure(
        { kick: '.X..|....|.X..|....', snare: '....|X...|....|X...', hat: 'x.x.|x.x.|x.x.|x.x.' },
        makeSeqProps(),
        ['hits'],
      ),
      'shift_off_by_one_16th',
    );

    // 6. syncopated_kick_pulled_to_downbeat
    assert.equal(
      diagnoseSequencerFailure(
        { kick: 'X...|X...|X...|....', snare: '....|X...|....|X...', hat: 'x.x.|x.x.|x.x.|x.x.' },
        makeSeqProps({
          targetTracks: {
            kick: 'X...|..x.|X...|....',
            snare: '....|X...|....|X...',
            hat: 'x.x.|x.x.|x.x.|x.x.',
          },
        }),
        ['hits'],
      ),
      'syncopated_kick_pulled_to_downbeat',
    );

    // 7a. sequencer_velocity_mismatch (hits match, velocities differ, not flat/ghost)
    assert.equal(
      diagnoseSequencerFailure(
        { kick: 'X...|....|X...|....', snare: '....|x...|....|X...', hat: 'x.x.|x.x.|x.x.|x.x.' },
        makeSeqProps(),
        ['hits', 'velocity'],
      ),
      'sequencer_velocity_mismatch',
    );

    // 7b. sequencer_hit_mismatch fallback
    assert.equal(
      diagnoseSequencerFailure(
        { kick: 'X...|....|....|....', snare: '....|X...|....|X...', hat: 'x.x.|x.x.|x.x.|x.x.' },
        makeSeqProps(),
        ['hits'],
      ),
      'sequencer_hit_mismatch',
    );
  });

  it('runs the 3-try reveal state machine and clears stale cell diff on edit', () => {
    const props = makeSeqProps({ lockedTracks: ['kick', 'hat'] });
    let state = createSequencerState(props);

    state = submitSequencerAttempt(state, props, ['hits'], 'snare');
    assert.equal(state.phase, 'retry');
    assert.equal(state.attempts, 1);
    assert.equal(state.diffsByTrack.snare?.[4], 'missing');
    assert.match(state.feedbackText, /2 tries left/);

    state = editSequencerCell(state, 'snare', 4, 'x');
    assert.equal(state.diffsByTrack.snare?.[4], null);

    state = submitSequencerAttempt(state, props, ['hits'], 'snare');
    assert.equal(state.phase, 'retry');
    assert.equal(state.attempts, 2);
    assert.match(state.feedbackText, /1 try left/);

    state = submitSequencerAttempt(state, props, ['hits'], 'snare');
    assert.equal(state.phase, 'revealed');
    assert.equal(state.attempts, 3);
    assert.equal(normalizeStepPattern(state.userTracks.snare!), '....X.......X...');
    assert.deepEqual(sequencerToBlockResult(state), {
      passed: false,
      attempts: 3,
      diagnosticTag: 'sequencer_hit_mismatch',
    });
  });

  it('clears single unlocked track and all unlocked tracks while preserving lockedTracks and clearing stale diffs', () => {
    const props = makeSeqProps({
      starterTracks: {
        kick: 'X...|....|X...|....',
        snare: 'x...|X...|x...|X...',
        hat: 'x.x.|x.x.|x.x.|x.x.',
      },
      lockedTracks: ['kick'],
    });
    let state = createSequencerState(props);
    state = submitSequencerAttempt(state, props, ['hits'], 'snare');
    assert.equal(state.phase, 'retry');
    assert.equal(state.trackBadges.snare, '×');
    assert.equal(state.diffsByTrack.snare?.[0], 'extra');
    assert.equal(state.diffsByTrack.hat?.[0], 'match');

    // Absent track and locked track are strict no-ops.
    assert.equal(clearSequencerTrack(state, 'tom', props.lockedTracks), state);
    assert.equal(clearSequencerTrack(state, 'kick', props.lockedTracks), state);

    // Clearing snare resets only snare hits, diffs, and badge; leaves kick and hat intact.
    const clearedSnare = clearSequencerTrack(state, 'snare', props.lockedTracks);
    assert.equal(normalizeStepPattern(clearedSnare.userTracks.kick!), 'X.......X.......');
    assert.equal(normalizeStepPattern(clearedSnare.userTracks.snare!), '................');
    assert.equal(normalizeStepPattern(clearedSnare.userTracks.hat!), 'x.x.x.x.x.x.x.x.');
    assert.equal(clearedSnare.diffsByTrack.snare?.length, 16);
    assert.equal(clearedSnare.diffsByTrack.snare?.every((d) => d === null), true);
    assert.equal(clearedSnare.trackBadges.snare, null);
    assert.equal(clearedSnare.diffsByTrack.hat?.[0], 'match');

    // Clearing all resets every unlocked track and its diffs/badges while keeping locked kick untouched.
    const clearedAll = clearSequencerAll(state, props.lockedTracks);
    assert.equal(normalizeStepPattern(clearedAll.userTracks.kick!), 'X.......X.......');
    assert.equal(normalizeStepPattern(clearedAll.userTracks.snare!), '................');
    assert.equal(normalizeStepPattern(clearedAll.userTracks.hat!), '................');
    assert.equal(clearedAll.diffsByTrack.snare?.every((d) => d === null), true);
    assert.equal(clearedAll.diffsByTrack.hat?.every((d) => d === null), true);
    assert.equal(clearedAll.trackBadges.snare, null);
    assert.equal(clearedAll.trackBadges.hat, null);

    // All-locked clearSequencerAll is a no-op.
    assert.equal(clearSequencerAll(state, ['kick', 'snare', 'hat']), state);

    // Terminal phases (passed and revealed) are strict no-ops.
    const passedState = { ...state, phase: 'passed' as const };
    const revealedState = { ...state, phase: 'revealed' as const };
    assert.equal(clearSequencerTrack(passedState, 'snare', props.lockedTracks), passedState);
    assert.equal(clearSequencerAll(passedState, props.lockedTracks), passedState);
    assert.equal(clearSequencerTrack(revealedState, 'snare', props.lockedTracks), revealedState);
    assert.equal(clearSequencerAll(revealedState, props.lockedTracks), revealedState);
  });

  it('clamps velocity popover within 360px viewport and flips row 0 below', () => {
    const leftEdge = computePopoverPosition({ left: 16, top: 280, bottom: 334, width: 76 }, 360, 0);
    assert.equal(leftEdge.left, 16);
    assert.equal(leftEdge.top, 342);

    const rightEdge = computePopoverPosition(
      { left: 268, top: 400, bottom: 454, width: 76 },
      360,
      2,
    );
    assert.equal(rightEdge.left, 360 - 226 - 16);
    assert.equal(rightEdge.top, 400 - 64 - 8);
  });

  it('validates all step_sequencer_16 playground fixtures against schema', () => {
    const seqFixtures = PLAYGROUND_FIXTURES.filter((f) => f.step.blockType === 'step_sequencer_16');
    assert.equal(seqFixtures.length, 4);
    for (const fixture of seqFixtures) {
      const parsed = StepSequencer16StepSchema.safeParse(fixture.step);
      assert.equal(parsed.success, true, fixture.id);
    }
  });
});

describe('feel_matcher model', () => {
  it('resolves default JND tolerance and clamps BPM deltas and octave flips', () => {
    assert.equal(resolveBpmTolerance({ targetBpm: 92 }), 8);
    assert.equal(resolveBpmTolerance({ targetBpm: 150 }), 12);
    assert.equal(resolveBpmTolerance({ targetBpm: 92, bpmTolerance: 10 }), 10);

    assert.equal(applyBpmDelta(45, -10), 40);
    assert.equal(applyBpmDelta(215, 10), 220);
    assert.equal(applyOctaveFlip(70, 'half'), 40);
    assert.equal(applyOctaveFlip(140, 'double'), 220);
    assert.equal(applyOctaveFlip(148, 'half'), 74);
  });

  it('detects all 6 deterministic feel_matcher diagnosticTags', () => {
    const props = makeFeelProps({ targetBpm: 140, bpmTolerance: 10, targetSwingPreset: 'pocket' });

    assert.equal(
      gradeFeelMatcher(70, 'pocket', props, ['bpm', 'swing']).diagnosticTag,
      'tempo_half_time_octave',
    );
    assert.equal(
      gradeFeelMatcher(180, 'pocket', makeFeelProps({ targetBpm: 90, bpmTolerance: 8 }), ['bpm'])
        .diagnosticTag,
      'tempo_double_time_octave',
    );
    assert.equal(
      gradeFeelMatcher(115, 'pocket', props, ['bpm', 'swing']).diagnosticTag,
      'tempo_too_slow',
    );
    assert.equal(
      gradeFeelMatcher(165, 'pocket', props, ['bpm', 'swing']).diagnosticTag,
      'tempo_too_fast',
    );
    assert.equal(
      gradeFeelMatcher(140, 'straight', props, ['bpm', 'swing']).diagnosticTag,
      'straight_vs_swing_missed',
    );
    assert.equal(
      gradeFeelMatcher(140, 'shuffle', props, ['bpm', 'swing']).diagnosticTag,
      'swing_amount_mismatch',
    );
  });

  it('snaps controls to target on 3-try reveal and passes cleanly within tolerance', () => {
    const props = makeFeelProps({
      targetBpm: 92,
      initialBpm: 120,
      bpmTolerance: 8,
      targetSwingPreset: 'pocket',
      initialSwingPreset: 'straight',
    });

    // Pass within tolerance
    let okState = createFeelState(props);
    okState = { ...okState, bpm: 98, swingPreset: 'pocket' };
    okState = submitFeelAttempt(okState, props, ['bpm', 'swing']);
    assert.equal(okState.phase, 'passed');
    assert.deepEqual(feelToBlockResult(okState), { passed: true, attempts: 1 });

    // 3 failed attempts -> reveal & snap to exact target
    let failState = createFeelState(props);
    failState = submitFeelAttempt(failState, props, ['bpm', 'swing']);
    assert.equal(failState.phase, 'retry');
    assert.equal(failState.attempts, 1);

    failState = submitFeelAttempt(failState, props, ['bpm', 'swing']);
    assert.equal(failState.phase, 'retry');
    assert.equal(failState.attempts, 2);

    failState = submitFeelAttempt(failState, props, ['bpm', 'swing']);
    assert.equal(failState.phase, 'revealed');
    assert.equal(failState.attempts, 3);
    assert.equal(failState.bpm, 92);
    assert.equal(failState.swingPreset, 'pocket');
    assert.deepEqual(feelToBlockResult(failState), {
      passed: false,
      attempts: 3,
      diagnosticTag: 'tempo_too_fast',
    });
  });

  it('validates all feel_matcher playground fixtures against schema', () => {
    const feelFixtures = PLAYGROUND_FIXTURES.filter((f) => f.step.blockType === 'feel_matcher');
    assert.equal(feelFixtures.length, 3);
    for (const fixture of feelFixtures) {
      const parsed = FeelMatcherStepSchema.safeParse(fixture.step);
      assert.equal(parsed.success, true, fixture.id);
    }
  });
});
