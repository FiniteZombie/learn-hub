import {
  checkPlompLeveltLils,
  midiToNoteName,
  midiToPitchClass,
  midiToScaleDegree,
  noteNameToMidi,
  pitchClassToSemitone,
} from '../../contract/index.ts';
import type {
  BlockResult,
  KeyboardMatchMode,
  KeyboardRange,
  KeyboardSelectionMode,
  PianoKeyboardProps,
} from '../../contract/index.ts';
import { MAX_ATTEMPTS } from '../grading.ts';

export const WHITE_SEMITONES = [0, 2, 4, 5, 7, 9, 11] as const;

// Asymmetric real-piano black-key center positions in fractions of white-key width W across [0, 7W].
export const BLACK_KEY_SPECS: ReadonlyArray<{ semitone: number; centerFrac: number }> = [
  { semitone: 1, centerFrac: 0.92 },
  { semitone: 3, centerFrac: 2.08 },
  { semitone: 6, centerFrac: 3.9 },
  { semitone: 8, centerFrac: 5.0 },
  { semitone: 10, centerFrac: 6.1 },
];

const BLACK_SEMITONE_SET = new Set<number>([1, 3, 6, 8, 10]);

export const AMBER_WARN_DIAGNOSTIC_TAGS = new Set<string>([
  'keyboard_octave_mismatch',
  'stacks_chord_in_bass_mud',
  'jumps_to_root_position',
  'mistakes_bass_note_for_chord_root',
]);

export type KeyboardPhase = 'idle' | 'retry' | 'passed' | 'revealed';

export interface KeyboardState {
  phase: KeyboardPhase;
  attempts: number;
  selectedMidi: number[];
  wrongMidi: number[];
  warnMidi: number[];
  missingMidi: number[];
  matchedMidi: number[];
  capWarning: boolean;
  lastDiagnosticTag: string | undefined;
  feedbackText: string;
}

export function isBlackMidi(midi: number): boolean {
  return BLACK_SEMITONE_SET.has(midiToPitchClass(midi));
}

export function sortUniqueMidi(values: readonly number[]): number[] {
  return [...new Set(values)].sort((a, b) => a - b);
}

export function getVisibleMidiWindow(
  baseOctave: 3 | 4,
  range: KeyboardRange,
): { baseMidi: number; maxMidi: number } {
  const baseMidi = (baseOctave + 1) * 12;
  return {
    baseMidi,
    maxMidi: baseMidi + (range === '1oct' ? 11 : 23),
  };
}

export function voiceDistance(a: readonly number[], b: readonly number[]): number {
  const sa = [...a].sort((x, y) => x - y);
  const sb = [...b].sort((x, y) => x - y);
  if (sa.length === 0 || sb.length === 0) return 0;
  if (sa.length === sb.length) {
    let total = 0;
    for (let i = 0; i < sa.length; i += 1) {
      total += Math.abs(sa[i]! - sb[i]!);
    }
    return total;
  }
  let total = 0;
  for (const x of sb) {
    let best = Number.POSITIVE_INFINITY;
    for (const y of sa) best = Math.min(best, Math.abs(x - y));
    total += best;
  }
  for (const y of sa) {
    let best = Number.POSITIVE_INFINITY;
    for (const x of sb) best = Math.min(best, Math.abs(y - x));
    total += best;
  }
  return total;
}

export function parseMidiList(notes: readonly string[] | undefined): number[] {
  if (!notes) return [];
  const out: number[] = [];
  for (const note of notes) {
    const midi = noteNameToMidi(note);
    if (Number.isFinite(midi)) {
      out.push(midi);
    }
  }
  return sortUniqueMidi(out);
}

export function createKeyboardState(props: PianoKeyboardProps): KeyboardState {
  const lockedSet = new Set(parseMidiList(props.lockedNotes));
  const starterMidi = parseMidiList(props.starterNotes).filter((m) => !lockedSet.has(m));
  return {
    phase: 'idle',
    attempts: 0,
    selectedMidi: starterMidi,
    wrongMidi: [],
    warnMidi: [],
    missingMidi: [],
    matchedMidi: [],
    capWarning: false,
    lastDiagnosticTag: undefined,
    feedbackText: '',
  };
}

export function getActiveMidi(state: KeyboardState, props: PianoKeyboardProps): number[] {
  return sortUniqueMidi([...parseMidiList(props.lockedNotes), ...state.selectedMidi]);
}

export function toggleKeyboardKey(
  state: KeyboardState,
  midi: number,
  props: PianoKeyboardProps,
): { nextState: KeyboardState; action: 'selected' | 'deselected' | 'reaudition' | 'locked' | 'cap_hit' } {
  if (state.phase === 'passed' || state.phase === 'revealed') {
    return { nextState: state, action: 'locked' };
  }

  const lockedMidi = parseMidiList(props.lockedNotes);
  if (lockedMidi.includes(midi)) {
    return { nextState: state, action: 'locked' };
  }

  const baseCleared: KeyboardState = {
    ...state,
    wrongMidi: [],
    warnMidi: [],
    capWarning: false,
  };

  if (props.selectionMode === 'single_note') {
    const alreadySelected = state.selectedMidi.length === 1 && state.selectedMidi[0] === midi;
    if (alreadySelected) {
      return { nextState: baseCleared, action: 'reaudition' };
    }
    return {
      nextState: {
        ...baseCleared,
        selectedMidi: [midi],
      },
      action: 'selected',
    };
  }

  // pitch_set mode
  if (state.selectedMidi.includes(midi)) {
    return {
      nextState: {
        ...baseCleared,
        selectedMidi: state.selectedMidi.filter((m) => m !== midi),
      },
      action: 'deselected',
    };
  }

  const activeCount = lockedMidi.length + state.selectedMidi.length;
  if (props.maxSelected !== undefined && activeCount >= props.maxSelected) {
    return {
      nextState: {
        ...state,
        capWarning: true,
      },
      action: 'cap_hit',
    };
  }

  return {
    nextState: {
      ...baseCleared,
      selectedMidi: sortUniqueMidi([...state.selectedMidi, midi]),
    },
    action: 'selected',
  };
}

export function clearKeyboardSelection(state: KeyboardState): KeyboardState {
  if (state.phase === 'passed' || state.phase === 'revealed') {
    return state;
  }
  return {
    ...state,
    selectedMidi: [],
    wrongMidi: [],
    warnMidi: [],
    missingMidi: [],
    capWarning: false,
  };
}

export function matchesKeyboardTarget(
  userMidi: readonly number[],
  targetMidi: readonly number[],
  matchMode: KeyboardMatchMode,
  selectionMode: KeyboardSelectionMode,
): boolean {
  if (userMidi.length === 0 || targetMidi.length === 0) return false;
  const sortedUser = sortUniqueMidi(userMidi);
  const sortedTarget = sortUniqueMidi(targetMidi);

  if (matchMode === 'exact_midi') {
    return (
      sortedUser.length === sortedTarget.length &&
      sortedUser.every((m, i) => m === sortedTarget[i])
    );
  }

  const userPcs = sortUniqueMidi(sortedUser.map(midiToPitchClass));
  const targetPcs = sortUniqueMidi(sortedTarget.map(midiToPitchClass));
  const pcMatch =
    userPcs.length === targetPcs.length && userPcs.every((pc, i) => pc === targetPcs[i]);
  if (!pcMatch) return false;

  if (selectionMode === 'pitch_set' && sortedUser.length !== sortedTarget.length) {
    return false;
  }

  if (matchMode === 'pitch_class_with_bass') {
    return midiToPitchClass(sortedUser[0]!) === midiToPitchClass(sortedTarget[0]!);
  }

  return true;
}

function findChordRootWithFifth(
  sortedTarget: readonly number[],
  targetPcs: readonly number[],
  props: PianoKeyboardProps,
): number | null {
  const targetPcSet = new Set(targetPcs);
  const candidates: number[] = [];
  if (props.lockedBassNote) {
    const bassMidi = noteNameToMidi(props.lockedBassNote);
    if (Number.isFinite(bassMidi)) candidates.push(midiToPitchClass(bassMidi));
  }
  if (sortedTarget.length > 0) {
    candidates.push(midiToPitchClass(sortedTarget[0]!));
  }
  candidates.push(pitchClassToSemitone(props.keyContext.tonic));
  for (const pc of targetPcs) {
    candidates.push(pc);
  }

  for (const rootPc of candidates) {
    if (targetPcSet.has(rootPc) && targetPcSet.has(midiToPitchClass(rootPc + 7))) {
      return rootPc;
    }
  }
  return null;
}

function setsEqual(a: ReadonlySet<number>, b: ReadonlySet<number>): boolean {
  if (a.size !== b.size) return false;
  for (const value of a) {
    if (!b.has(value)) return false;
  }
  return true;
}

function differsOnlyBySemitoneSwap(
  userRel: ReadonlySet<number>,
  targetRel: ReadonlySet<number>,
  expected: number,
  chosen: number,
): boolean {
  if (!targetRel.has(expected) || targetRel.has(chosen)) return false;
  if (!userRel.has(chosen) || userRel.has(expected)) return false;
  if (userRel.size !== targetRel.size) return false;
  for (const val of targetRel) {
    if (val === expected) continue;
    if (!userRel.has(val)) return false;
  }
  return true;
}

export function classifyKeyboardFailure(
  userMidi: readonly number[],
  targetMidi: readonly number[],
  props: PianoKeyboardProps,
): string {
  const sortedUser = sortUniqueMidi(userMidi);
  const sortedTarget = sortUniqueMidi(targetMidi);

  if (sortedUser.length === 0) {
    return 'keyboard_no_selection';
  }

  const tonicPc = pitchClassToSemitone(props.keyContext.tonic);

  if (props.selectionMode === 'single_note') {
    const user = sortedUser[0]!;
    const target = sortedTarget[0]!;
    const userPc = midiToPitchClass(user);
    const targetPc = midiToPitchClass(target);
    const userDeg = midiToPitchClass(user - tonicPc);
    const targetDeg = midiToPitchClass(target - tonicPc);

    // 1. Wrong octave on exact pitch class.
    if (userPc === targetPc) {
      return 'keyboard_octave_mismatch';
    }
    // 2. Mistakes 5 for tonic 1.
    if (targetDeg === 0 && userDeg === 7) {
      return 'mistakes_fifth_for_tonic';
    }
    // 3. Swaps 4 and 5.
    if ((targetDeg === 7 && userDeg === 5) || (targetDeg === 5 && userDeg === 7)) {
      return 'mistakes_fourth_for_fifth';
    }
    // 4. Swaps 3 and b3.
    if ((targetDeg === 4 && userDeg === 3) || (targetDeg === 3 && userDeg === 4)) {
      return 'confuses_major_and_minor_third';
    }
    // 5. Dorian 6 vs natural minor b6 and Mixolydian b7 vs major 7 (before generic 7/b7).
    if (props.keyContext.mode === 'dorian' && targetDeg === 9 && userDeg === 8) {
      return 'confuses_dorian_with_natural_minor';
    }
    if (props.keyContext.mode === 'mixolydian' && targetDeg === 10 && userDeg === 11) {
      return 'confuses_mixolydian_with_major';
    }
    // 6. Swaps 7 and b7.
    if ((targetDeg === 11 && userDeg === 10) || (targetDeg === 10 && userDeg === 11)) {
      return 'confuses_leading_tone_and_flat_seventh';
    }
    // 8. Off by one semitone.
    if (Math.abs(user - target) === 1) {
      return 'keyboard_off_by_one_semitone';
    }
    // 9. Fallback single-note ear mismatch.
    return 'confuses_pitch_height_with_degree';
  }

  // pitch_set priority classifier
  const userPcs = sortUniqueMidi(sortedUser.map(midiToPitchClass));
  const targetPcs = sortUniqueMidi(sortedTarget.map(midiToPitchClass));
  const samePcSet =
    userPcs.length === targetPcs.length && userPcs.every((pc, i) => pc === targetPcs[i]);

  // 1. Bass mud / LIL violation with matching pitch classes.
  if (
    samePcSet &&
    props.matchMode === 'exact_midi' &&
    (sortedUser[0]! < 48 || checkPlompLeveltLils(sortedUser).errors.length > 0)
  ) {
    return 'stacks_chord_in_bass_mud';
  }

  // 2. Jumps away from minimal motion relative to previousVoicing.
  if (props.previousVoicing && props.previousVoicing.length > 0 && samePcSet && props.matchMode === 'exact_midi') {
    const prevMidi = parseMidiList(props.previousVoicing);
    if (voiceDistance(prevMidi, sortedUser) > voiceDistance(prevMidi, sortedTarget)) {
      return 'jumps_to_root_position';
    }
  }

  // 3. Wrong lowest bass pitch class on slash/inversion check.
  if (
    props.matchMode === 'pitch_class_with_bass' &&
    samePcSet &&
    sortedUser.length === sortedTarget.length &&
    midiToPitchClass(sortedUser[0]!) !== midiToPitchClass(sortedTarget[0]!)
  ) {
    return 'mistakes_bass_note_for_chord_root';
  }

  // 4. Exact-midi octave mismatch (exact same cardinality & pitch-class set).
  if (
    props.matchMode === 'exact_midi' &&
    samePcSet &&
    sortedUser.length === sortedTarget.length
  ) {
    return 'keyboard_octave_mismatch';
  }

  // 5. Overcrowded / doubled extension voicing.
  const userPcSet = new Set(userPcs);
  if (sortedUser.length > sortedTarget.length && targetPcs.every((pc) => userPcSet.has(pc))) {
    return 'overcrowds_extension_voicing';
  }

  // 6-10. Chord-quality & sus/extension comparisons anchored on a root with {1, 5}.
  const chordRoot = findChordRootWithFifth(sortedTarget, targetPcs, props);
  if (chordRoot !== null) {
    const targetRel = new Set(targetPcs.map((pc) => midiToPitchClass(pc - chordRoot)));
    const userRel = new Set(userPcs.map((pc) => midiToPitchClass(pc - chordRoot)));
    const userHas15 = userRel.has(0) && userRel.has(7);

    // 6. confuses_add9_with_sus2
    if (
      targetRel.has(0) &&
      targetRel.has(2) &&
      targetRel.has(7) &&
      (targetRel.has(3) || targetRel.has(4)) &&
      setsEqual(userRel, new Set([0, 2, 7]))
    ) {
      return 'confuses_add9_with_sus2';
    }

    if (userHas15) {
      const targetHasThird = targetRel.has(3) || targetRel.has(4);
      const userHasThird = userRel.has(3) || userRel.has(4);
      const targetIsSus2 = !targetHasThird && targetRel.has(2) && !targetRel.has(5);
      const targetIsSus4 = !targetHasThird && targetRel.has(5) && !targetRel.has(2);
      const userIsSus2 = !userHasThird && userRel.has(2) && !userRel.has(5);
      const userIsSus4 = !userHasThird && userRel.has(5) && !userRel.has(2);

      // 7. confuses_sus2_and_sus4
      if ((targetIsSus2 && userIsSus4) || (targetIsSus4 && userIsSus2)) {
        return 'confuses_sus2_and_sus4';
      }

      // 8. confuses_sus_with_minor_or_major
      if (
        ((targetIsSus2 || targetIsSus4) && userHasThird) ||
        (targetHasThird && (userIsSus2 || userIsSus4))
      ) {
        return 'confuses_sus_with_minor_or_major';
      }

      // 9. confuses_major_and_minor_triad
      if (
        (targetRel.has(4) && !targetRel.has(3) && userRel.has(3) && !userRel.has(4)) ||
        (targetRel.has(3) && !targetRel.has(4) && userRel.has(4) && !userRel.has(3))
      ) {
        return 'confuses_major_and_minor_triad';
      }

      // 10. confuses_maj7_with_dom7 (chord-sized sets so 7-note Mixolydian scales hit rule 12).
      if (
        targetRel.size <= 5 &&
        targetRel.has(4) &&
        userRel.has(4) &&
        (differsOnlyBySemitoneSwap(userRel, targetRel, 11, 10) ||
          differsOnlyBySemitoneSwap(userRel, targetRel, 10, 11))
      ) {
        return 'confuses_maj7_with_dom7';
      }
    }
  }

  // 11. Parallel modal b6<->6 (Dorian) or 7<->b7 (Mixolydian) swap (before white-key fallback so C Mixolydian vs C Major diagnoses accurately).
  const targetRelTonic = new Set(targetPcs.map((pc) => midiToPitchClass(pc - tonicPc)));
  const userRelTonic = new Set(userPcs.map((pc) => midiToPitchClass(pc - tonicPc)));
  if (
    props.keyContext.mode === 'dorian' &&
    differsOnlyBySemitoneSwap(userRelTonic, targetRelTonic, 9, 8)
  ) {
    return 'confuses_dorian_with_natural_minor';
  }
  if (
    props.keyContext.mode === 'mixolydian' &&
    differsOnlyBySemitoneSwap(userRelTonic, targetRelTonic, 10, 11)
  ) {
    return 'confuses_mixolydian_with_major';
  }

  // 12. White-key shape bias (chords) / white-keys-only habit (scales/tentpoles).
  if (sortedTarget.some(isBlackMidi) && sortedUser.every((m) => !isBlackMidi(m))) {
    return props.playbackStyle !== 'arpeggio'
      ? 'white_key_shape_bias'
      : 'treats_white_keys_as_only_key';
  }

  // 13. Catch-all pitch-set mismatch.
  return 'keyboard_pitch_set_mismatch';
}

function computeMissingAndExtraCounts(
  userMidi: readonly number[],
  targetMidi: readonly number[],
  matchMode: KeyboardMatchMode,
): { missing: number; extra: number } {
  if (matchMode === 'exact_midi') {
    const userSet = new Set(userMidi);
    const targetSet = new Set(targetMidi);
    let missing = 0;
    let extra = 0;
    for (const m of targetSet) {
      if (!userSet.has(m)) missing += 1;
    }
    for (const m of userSet) {
      if (!targetSet.has(m)) extra += 1;
    }
    return { missing, extra };
  }

  const userPcs = new Map<number, number>();
  for (const m of userMidi) {
    const pc = midiToPitchClass(m);
    userPcs.set(pc, (userPcs.get(pc) ?? 0) + 1);
  }
  const targetPcSet = new Set(targetMidi.map(midiToPitchClass));
  let missing = 0;
  for (const pc of targetPcSet) {
    if (!userPcs.has(pc)) missing += 1;
  }
  let extra = 0;
  for (const [pc, count] of userPcs.entries()) {
    if (!targetPcSet.has(pc)) {
      extra += count;
    } else if (count > 1) {
      extra += count - 1;
    }
  }
  return { missing, extra };
}

export function formatKeyboardRetryFeedback(
  diagnosticTag: string,
  userMidi: readonly number[],
  targetMidi: readonly number[],
  props: PianoKeyboardProps,
  attemptsLeft: number,
): string {
  const triesLabel = attemptsLeft === 1 ? '1 try left' : `${attemptsLeft} tries left`;

  if (diagnosticTag === 'keyboard_no_selection') {
    return `× tap at least one key first (${triesLabel})`;
  }

  if (props.selectionMode === 'single_note') {
    const user = userMidi[0]!;
    const target = targetMidi[0]!;
    const dir = user < target ? 'try higher' : 'try lower';

    switch (diagnosticTag) {
      case 'keyboard_octave_mismatch':
        return `! right note, wrong octave — ${dir} (${triesLabel})`;
      case 'mistakes_fifth_for_tonic':
        return `× that sounds like the 5th — listen for resting home (${triesLabel})`;
      case 'mistakes_fourth_for_fifth':
        return `× close anchor — 4 leans down, 5 feels hollow (${triesLabel})`;
      case 'confuses_major_and_minor_third':
        return `× flipped major/minor 3rd — check bright vs dark (${triesLabel})`;
      case 'confuses_leading_tone_and_flat_seventh':
        return `× flipped 7 vs b7 — check tight vs relaxed pull (${triesLabel})`;
      case 'confuses_dorian_with_natural_minor':
        return `× that is natural minor b6 — try raised 6 (${triesLabel})`;
      case 'confuses_mixolydian_with_major':
        return `× that is major 7 — try lowered b7 (${triesLabel})`;
      case 'keyboard_off_by_one_semitone':
        return `× off by 1 semitone — compare against play target (${triesLabel})`;
      default:
        return props.allowPlayTarget
          ? `× not quite — compare against play target (${triesLabel})`
          : `× not quite — check key landmarks (${triesLabel})`;
    }
  }

  // pitch_set feedback
  const { missing, extra } = computeMissingAndExtraCounts(userMidi, targetMidi, props.matchMode);
  const countParts: string[] = [];
  if (missing > 0) countParts.push(`${missing} missing`);
  if (extra > 0) countParts.push(`${extra} extra`);
  const countSummary = countParts.join(', ');

  switch (diagnosticTag) {
    case 'stacks_chord_in_bass_mud':
      return `! too low / muddy — voice higher (${triesLabel})`;
    case 'jumps_to_root_position':
      return `! hand jumped — keep shared tones glued (${triesLabel})`;
    case 'mistakes_bass_note_for_chord_root':
      return `! right chord, wrong lowest bass note (${triesLabel})`;
    case 'keyboard_octave_mismatch':
      return `! right notes, wrong octave — shift manual (${triesLabel})`;
    case 'overcrowds_extension_voicing':
      return `× too many keys (${countSummary}) (${triesLabel})`;
    case 'confuses_add9_with_sus2':
      return `× sus2 omits the 3rd — keep the 3rd (${triesLabel})`;
    case 'confuses_sus2_and_sus4':
      return `× swapped sus2 and sus4 (${triesLabel})`;
    case 'confuses_sus_with_minor_or_major':
      return `× check 3rd vs sus2/sus4 (${triesLabel})`;
    case 'confuses_major_and_minor_triad':
      return `× flipped major/minor 3rd (${triesLabel})`;
    case 'confuses_maj7_with_dom7':
      return `× check 7 vs b7 on top (${triesLabel})`;
    case 'white_key_shape_bias':
    case 'treats_white_keys_as_only_key':
      return `× needs black-key landmark(s) (${countSummary || 'check shape'}) (${triesLabel})`;
    case 'confuses_dorian_with_natural_minor':
      return `× swap b6 for raised dorian 6 (${triesLabel})`;
    case 'confuses_mixolydian_with_major':
      return `× swap 7 for lowered mixolydian b7 (${triesLabel})`;
    default:
      return countSummary
        ? `× ${countSummary} (${triesLabel})`
        : `× check your notes (${triesLabel})`;
  }
}

export function submitKeyboardAttempt(
  state: KeyboardState,
  props: PianoKeyboardProps,
): KeyboardState {
  if (state.phase === 'passed' || state.phase === 'revealed') {
    return state;
  }

  const attempts = state.attempts + 1;
  const targetMidi = parseMidiList(props.targetNotes);
  const lockedMidi = parseMidiList(props.lockedNotes);
  const lockedSet = new Set(lockedMidi);
  const userMidi = getActiveMidi(state, props);
  const passed = matchesKeyboardTarget(
    userMidi,
    targetMidi,
    props.matchMode,
    props.selectionMode,
  );

  if (passed) {
    return {
      ...state,
      phase: 'passed',
      attempts,
      wrongMidi: [],
      warnMidi: [],
      missingMidi: [],
      matchedMidi: targetMidi,
      capWarning: false,
      lastDiagnosticTag: undefined,
      feedbackText: props.explanation,
    };
  }

  const diagnosticTag = classifyKeyboardFailure(userMidi, targetMidi, props);

  if (attempts >= MAX_ATTEMPTS) {
    const userSet = new Set(userMidi);
    const userPcSet = new Set(userMidi.map(midiToPitchClass));
    const matchedMidi = targetMidi.filter((m) =>
      props.matchMode === 'exact_midi'
        ? userSet.has(m)
        : userPcSet.has(midiToPitchClass(m)),
    );
    const matchedSet = new Set(matchedMidi);
    const missingMidi = targetMidi.filter((m) => !matchedSet.has(m));

    return {
      ...state,
      phase: 'revealed',
      attempts,
      selectedMidi: targetMidi.filter((m) => !lockedSet.has(m)),
      wrongMidi: [],
      warnMidi: [],
      matchedMidi,
      missingMidi,
      capWarning: false,
      lastDiagnosticTag: diagnosticTag,
      feedbackText: props.explanation,
    };
  }

  const isAmberWarn = AMBER_WARN_DIAGNOSTIC_TAGS.has(diagnosticTag);
  let wrongMidi: number[] = [];
  let warnMidi: number[] = [];
  let missingMidi: number[] = [];

  if (isAmberWarn) {
    if (diagnosticTag === 'mistakes_bass_note_for_chord_root' && userMidi.length > 0) {
      warnMidi = [userMidi[0]!];
    } else {
      warnMidi = userMidi.filter((m) => !lockedSet.has(m));
    }
  } else if (props.selectionMode === 'single_note') {
    wrongMidi = userMidi.filter((m) => !lockedSet.has(m));
  } else {
    const targetSet = new Set(targetMidi);
    const targetPcSet = new Set(targetMidi.map(midiToPitchClass));
    const seenPc = new Set<number>();
    wrongMidi = userMidi.filter((m) => {
      if (lockedSet.has(m)) return false;
      if (props.matchMode === 'exact_midi') {
        return !targetSet.has(m);
      }
      const pc = midiToPitchClass(m);
      if (!targetPcSet.has(pc)) return true;
      if (seenPc.has(pc)) return true;
      seenPc.add(pc);
      return false;
    });
  }

  // In pitch_set mode, show missing target dashed outlines only on try 2 (avoid full spoiler on try 1).
  if (props.selectionMode === 'pitch_set' && attempts >= 2 && !isAmberWarn) {
    const userSet = new Set(userMidi);
    const userPcSet = new Set(userMidi.map(midiToPitchClass));
    missingMidi = targetMidi.filter((m) =>
      props.matchMode === 'exact_midi'
        ? !userSet.has(m)
        : !userPcSet.has(midiToPitchClass(m)),
    );
  }

  const left = Math.max(0, MAX_ATTEMPTS - attempts);
  return {
    ...state,
    phase: 'retry',
    attempts,
    wrongMidi,
    warnMidi,
    missingMidi,
    matchedMidi: [],
    capWarning: false,
    lastDiagnosticTag: diagnosticTag,
    feedbackText: formatKeyboardRetryFeedback(
      diagnosticTag,
      userMidi,
      targetMidi,
      props,
      left,
    ),
  };
}

export function keyboardToBlockResult(state: KeyboardState): BlockResult {
  if (state.phase === 'passed') {
    return {
      passed: true,
      attempts: state.attempts,
    };
  }
  return {
    passed: false,
    attempts: state.attempts,
    ...(state.lastDiagnosticTag ? { diagnosticTag: state.lastDiagnosticTag } : {}),
  };
}

export function formatKeyboardKeyLabel(
  midi: number,
  props: PianoKeyboardProps,
  options: { isTonic: boolean; showRevealedLabel: boolean; referenceMidi: number },
): string | null {
  const effectiveMode = options.showRevealedLabel && props.labelMode === 'none'
    ? 'degrees'
    : props.labelMode;

  if (effectiveMode === 'none') return null;
  if (effectiveMode === 'tonic_only') {
    return options.isTonic ? '1' : null;
  }
  if (effectiveMode === 'degrees') {
    return midiToScaleDegree(midi, props.keyContext, { referenceMidi: options.referenceMidi });
  }
  return midiToNoteName(midi, props.keyContext).replace(/[2-6]$/, '').toLowerCase();
}

export interface TrackedNoteWindow {
  readonly midi: number;
  readonly startTime: number;
  readonly endTime: number;
  readonly clock: 'visual' | 'raw';
}

export interface SoundingNoteEvaluation {
  readonly soundingMidi: Set<number>;
  readonly hasRemaining: boolean;
}

// Sequence playback windows use latency-compensated visual audio time; direct key taps use raw clock for zero input lag.
export function evaluateSoundingNoteWindows(
  windows: readonly TrackedNoteWindow[],
  rawNow: number | null,
  visualNow: number | null,
): SoundingNoteEvaluation {
  const soundingMidi = new Set<number>();
  let hasRemaining = false;

  for (const w of windows) {
    const now = w.clock === 'visual' ? visualNow : rawNow;
    if (now === null) {
      continue;
    }
    if (now >= w.startTime && now < w.endTime) {
      soundingMidi.add(w.midi);
    }
    if (now <= w.endTime + 0.05) {
      hasRemaining = true;
    }
  }

  return { soundingMidi, hasRemaining };
}
