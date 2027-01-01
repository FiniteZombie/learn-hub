import {
  DRONE_TONIC_MIDI_RANGE,
  MAX_MIDI,
  MIN_MIDI,
  SWING_PRESET_IDS,
  SWING_PRESET_VALUES,
  TRANSPOSE_MAX_SEMITONES,
  TRANSPOSE_MIN_SEMITONES,
  VOICE_REGISTER_BOUNDS,
  checkBassChordClearance,
  checkPlompLeveltLils,
  isPitchedAudioSpec,
  midiToPitchClass,
  noteNameToMidi,
  pitchClassNameForKey,
  pitchClassToSemitone,
  transposeNoteName,
} from '../contract/index.ts';
import type {
  AudioSpec,
  BlockResult,
  CompiledCourse,
  CompiledReviewPool,
  CompiledReviewPoolItem,
  ConceptProgress,
  DrumKit,
  ItemProgress,
  KeyContext,
  KeyboardBackingContext,
  KeyboardPreview,
  KeysTimbrePreset,
  LeadTimbrePreset,
  PatternAudioSpec,
  PianoKeyboardProps,
  PitchClassName,
  PitchedAudioSpec,
  PitchedEvent,
  ProgressState,
  SwingPresetId,
} from '../contract/index.ts';
import {
  HEART_EARNED_PER_PASSED_REVIEW,
  LEITNER_BOX_DAYS,
  MAX_HEARTS,
  MAX_REVIEW_SESSION_ITEMS,
  PRACTICE_COMPLETION_HEART_GAIN,
  PRACTICE_PASS_XP,
  PRACTICE_SESSION_MAX_ITEMS,
  PRACTICE_TARGET_ITEMS_PER_CONCEPT,
  REVIEW_PASS_XP,
} from './config.ts';
import { getPreviousDateString, toLocalDateString } from './runner.ts';
import { scheduleStudyDayDueAt } from './schedule.ts';

export type ReviewSessionMode = 'due' | 'practice';

export interface ReviewSessionItem {
  conceptId: string;
  item: CompiledReviewPoolItem;
  originalItemId: string;
  contentHash: string;
}

export interface ReviewOutcome {
  conceptId: string;
  itemId: string;
  passed: boolean;
  skipped: boolean;
  fromBox: number;
  toBox: number;
  nextDueAt: string;
  diagnosticTag?: string;
}

export interface ReviewSession {
  mode: ReviewSessionMode;
  targetConceptIds?: string[];
  items: ReviewSessionItem[];
  index: number;
  completed: boolean;
  outcomes: ReviewOutcome[];
  passedCount: number;
  failedCount: number;
  skippedCount: number;
  xpEarned: number;
  heartsEarned: number;
}

export interface CreateReviewSessionOptions {
  conceptIds?: string[];
  courseId?: string;
  nowIso?: string;
  rng?: () => number;
  maxItems?: number;
}

export interface CreatePracticeSessionOptions {
  conceptIds?: string[];
  courseId?: string;
  nowIso?: string;
  rng?: () => number;
  maxItems?: number;
  itemsPerConcept?: number;
}

function clampRng(rng: () => number): number {
  const val = rng();
  if (!Number.isFinite(val)) {
    return 0;
  }
  return Math.min(0.999999, Math.max(0, val));
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function sampleInt(min: number, max: number, rng: () => number): number {
  return clamp(Math.round(min + clampRng(rng) * (max - min)), min, max);
}

function sampleSwing(min: number, max: number, rng: () => number): number {
  const raw = min + clampRng(rng) * (max - min);
  return clamp(Math.round(raw * 100) / 100, 0, 1);
}

function sampleKit(kits: readonly DrumKit[], rng: () => number): DrumKit {
  const idx = Math.floor(clampRng(rng) * kits.length);
  return kits[Math.min(kits.length - 1, idx)]!;
}

function sampleFrom<T>(list: readonly T[], rng: () => number): T {
  const idx = Math.floor(clampRng(rng) * list.length);
  return list[Math.min(list.length - 1, idx)]!;
}

function shortestSignedSemitoneOffset(fromTonic: PitchClassName, toTonic: PitchClassName): number {
  const fromPc = pitchClassToSemitone(fromTonic);
  const toPc = pitchClassToSemitone(toTonic);
  const raw = ((toPc - fromPc) % 12 + 12) % 12;
  return raw > 6 ? raw - 12 : raw;
}

interface TranspositionCandidate {
  semitones: number;
  targetTonic?: PitchClassName;
}

function resolveCandidateTranspositions(
  variation: NonNullable<CompiledReviewPoolItem['variation']>,
  baseKey: KeyContext | undefined,
): TranspositionCandidate[] {
  const candidates: TranspositionCandidate[] = [];
  const seen = new Set<string>();

  if (variation.keys && variation.keys.length > 0 && baseKey) {
    for (const targetTonic of variation.keys) {
      const signed = shortestSignedSemitoneOffset(baseKey.tonic, targetTonic);
      if (signed < TRANSPOSE_MIN_SEMITONES || signed > TRANSPOSE_MAX_SEMITONES) {
        continue;
      }
      const key = `${signed}:${targetTonic}`;
      if (!seen.has(key)) {
        seen.add(key);
        candidates.push({ semitones: signed, targetTonic });
      }
    }
    return candidates;
  }

  if (variation.transposeSemitones) {
    const min = Math.max(TRANSPOSE_MIN_SEMITONES, Math.round(variation.transposeSemitones[0]));
    const max = Math.min(TRANSPOSE_MAX_SEMITONES, Math.round(variation.transposeSemitones[1]));
    for (let s = min; s <= max; s += 1) {
      const key = `${s}:`;
      if (!seen.has(key)) {
        seen.add(key);
        candidates.push({ semitones: s });
      }
    }
  }

  return candidates;
}

function transposePitchedEvents(
  events: readonly PitchedEvent[],
  semitones: number,
  targetKey: KeyContext | undefined,
  skipLilCheck: boolean,
): PitchedEvent[] | null {
  const bassByStep = new Map<number, number[]>();
  const chordByStep = new Map<number, number[]>();
  const out: PitchedEvent[] = [];

  for (const ev of events) {
    const bounds = VOICE_REGISTER_BOUNDS[ev.voice];
    const shiftedNotes: string[] = [];
    const shiftedMidi: number[] = [];

    for (const note of ev.notes) {
      const midi = noteNameToMidi(note);
      if (!Number.isFinite(midi)) return null;
      const targetMidi = midi + semitones;
      if (targetMidi < MIN_MIDI || targetMidi > MAX_MIDI) return null;
      if (targetMidi < bounds.min || targetMidi > bounds.max) return null;
      const transposed = transposeNoteName(note, semitones, targetKey);
      if (!transposed) return null;
      shiftedNotes.push(transposed);
      shiftedMidi.push(targetMidi);
    }

    if (!skipLilCheck && (ev.voice === 'keys' || ev.voice === 'pad') && shiftedMidi.length >= 2) {
      if (checkPlompLeveltLils(shiftedMidi).errors.length > 0) {
        return null;
      }
    }

    if (ev.voice === 'bass') {
      const list = bassByStep.get(ev.step) ?? [];
      list.push(...shiftedMidi);
      bassByStep.set(ev.step, list);
    } else if (ev.voice === 'keys' || ev.voice === 'pad') {
      const list = chordByStep.get(ev.step) ?? [];
      list.push(...shiftedMidi);
      chordByStep.set(ev.step, list);
    }

    out.push({ ...ev, notes: shiftedNotes });
  }

  if (!skipLilCheck) {
    for (const [step, bassNotes] of bassByStep.entries()) {
      const chordNotes = chordByStep.get(step);
      if (!chordNotes || chordNotes.length === 0) continue;
      for (const bassMidi of bassNotes) {
        if (checkBassChordClearance(bassMidi, chordNotes) !== null) {
          return null;
        }
      }
    }
  }

  return out;
}

function transposePitchedAudioSpec(
  spec: PitchedAudioSpec,
  semitones: number,
  options: { targetTonic?: PitchClassName; skipLilCheck?: boolean } = {},
): PitchedAudioSpec | null {
  const skipLilCheck = options.skipLilCheck ?? false;
  const nextKeyContext: KeyContext | undefined = spec.keyContext
    ? {
        tonic:
          options.targetTonic ??
          pitchClassNameForKey(
            midiToPitchClass(pitchClassToSemitone(spec.keyContext.tonic) + semitones),
          ),
        mode: spec.keyContext.mode,
      }
    : undefined;

  if (semitones === 0) {
    return nextKeyContext ? { ...spec, keyContext: nextKeyContext } : { ...spec };
  }

  const nextEvents = transposePitchedEvents(spec.events, semitones, nextKeyContext, skipLilCheck);
  if (!nextEvents) return null;

  const nextBar2Events = spec.bar2Events
    ? transposePitchedEvents(spec.bar2Events, semitones, nextKeyContext, skipLilCheck)
    : undefined;
  if (spec.bar2Events && !nextBar2Events) return null;

  let nextIntro = spec.contextIntro;
  if (spec.contextIntro?.type === 'drone') {
    const droneMidi = noteNameToMidi(spec.contextIntro.tonicNote);
    const shiftedDrone = droneMidi + semitones;
    if (shiftedDrone < DRONE_TONIC_MIDI_RANGE.min || shiftedDrone > DRONE_TONIC_MIDI_RANGE.max) {
      return null;
    }
    const nextDroneNote = transposeNoteName(spec.contextIntro.tonicNote, semitones, nextKeyContext);
    if (!nextDroneNote) return null;
    nextIntro = { ...spec.contextIntro, tonicNote: nextDroneNote };
  } else if (spec.contextIntro?.type === 'cadence') {
    const keysBounds = VOICE_REGISTER_BOUNDS.keys;
    const nextChords: string[][] = [];
    for (const chord of spec.contextIntro.chords) {
      const shiftedChord: string[] = [];
      const shiftedMidi: number[] = [];
      for (const note of chord) {
        const midi = noteNameToMidi(note);
        const targetMidi = midi + semitones;
        if (!Number.isFinite(midi) || targetMidi < keysBounds.min || targetMidi > keysBounds.max) {
          return null;
        }
        const transposed = transposeNoteName(note, semitones, nextKeyContext);
        if (!transposed) return null;
        shiftedChord.push(transposed);
        shiftedMidi.push(targetMidi);
      }
      if (!skipLilCheck && shiftedMidi.length >= 2) {
        if (checkPlompLeveltLils(shiftedMidi).errors.length > 0) {
          return null;
        }
      }
      nextChords.push(shiftedChord);
    }
    nextIntro = { ...spec.contextIntro, chords: nextChords };
  }

  return {
    ...spec,
    ...(nextKeyContext ? { keyContext: nextKeyContext } : {}),
    ...(nextIntro ? { contextIntro: nextIntro } : {}),
    events: nextEvents,
    ...(nextBar2Events ? { bar2Events: nextBar2Events } : {}),
  };
}

function transposeKeyboardPreview(
  preview: KeyboardPreview,
  semitones: number,
  targetTonic?: PitchClassName,
): KeyboardPreview | null {
  const nextKeyContext: KeyContext | undefined = preview.keyContext
    ? {
        tonic:
          targetTonic ??
          pitchClassNameForKey(
            midiToPitchClass(pitchClassToSemitone(preview.keyContext.tonic) + semitones),
          ),
        mode: preview.keyContext.mode,
      }
    : undefined;

  if (semitones === 0) {
    return nextKeyContext ? { ...preview, keyContext: nextKeyContext } : { ...preview };
  }

  const baseMidi = (preview.baseOctave + 1) * 12;
  const maxMidi = baseMidi + (preview.range === '1oct' ? 11 : 23);
  const nextHighlighted: string[] = [];

  for (const note of preview.highlightedNotes) {
    const midi = noteNameToMidi(note);
    const targetMidi = midi + semitones;
    if (!Number.isFinite(midi) || targetMidi < baseMidi || targetMidi > maxMidi) {
      return null;
    }
    const transposed = transposeNoteName(note, semitones, nextKeyContext);
    if (!transposed) return null;
    nextHighlighted.push(transposed);
  }

  let nextBassNote = preview.bassNote;
  if (preview.bassNote !== undefined) {
    const bassMidi = noteNameToMidi(preview.bassNote);
    const targetBass = bassMidi + semitones;
    if (!Number.isFinite(bassMidi) || targetBass < MIN_MIDI || targetBass > MAX_MIDI) {
      return null;
    }
    const transposedBass = transposeNoteName(preview.bassNote, semitones, nextKeyContext);
    if (!transposedBass) return null;
    nextBassNote = transposedBass;
  }

  return {
    ...preview,
    ...(nextKeyContext ? { keyContext: nextKeyContext } : {}),
    highlightedNotes: nextHighlighted,
    ...(nextBassNote !== undefined ? { bassNote: nextBassNote } : {}),
  };
}

function varyPitchedTimbreAndFeel(
  spec: PitchedAudioSpec,
  choices: {
    kit?: DrumKit;
    bpm?: number;
    swing?: number;
    keysVoice?: KeysTimbrePreset;
    leadVoice?: LeadTimbrePreset;
  },
): PitchedAudioSpec {
  return {
    ...spec,
    ...(choices.kit !== undefined ? { kit: choices.kit } : {}),
    ...(choices.bpm !== undefined ? { bpm: clamp(choices.bpm, 40, 220) } : {}),
    ...(choices.swing !== undefined ? { swing: clamp(choices.swing, 0, 1) } : {}),
    ...(choices.keysVoice !== undefined ? { keysVoice: choices.keysVoice } : {}),
    ...(choices.leadVoice !== undefined ? { leadVoice: choices.leadVoice } : {}),
  };
}

function transposeKeyboardProps(
  props: PianoKeyboardProps,
  semitones: number,
  options: { targetTonic?: PitchClassName; skipLilCheck?: boolean } = {},
): PianoKeyboardProps | null {
  const skipLilCheck = options.skipLilCheck ?? false;
  const nextKeyContext: KeyContext = {
    tonic:
      options.targetTonic ??
      pitchClassNameForKey(
        midiToPitchClass(pitchClassToSemitone(props.keyContext.tonic) + semitones),
      ),
    mode: props.keyContext.mode,
  };

  if (semitones === 0) {
    return { ...props, keyContext: nextKeyContext };
  }

  const baseMidi = (props.baseOctave + 1) * 12;
  const maxMidi = baseMidi + (props.range === '1oct' ? 11 : 23);

  const shiftWindowArray = (notes: readonly string[]): { notes: string[]; midi: number[] } | null => {
    const outNotes: string[] = [];
    const outMidi: number[] = [];
    for (const note of notes) {
      const midi = noteNameToMidi(note);
      const targetMidi = midi + semitones;
      if (!Number.isFinite(midi) || targetMidi < baseMidi || targetMidi > maxMidi) {
        return null;
      }
      const shifted = transposeNoteName(note, semitones, nextKeyContext);
      if (!shifted) return null;
      outNotes.push(shifted);
      outMidi.push(targetMidi);
    }
    return { notes: outNotes, midi: outMidi };
  };

  const shiftedTarget = shiftWindowArray(props.targetNotes);
  const shiftedStarter = shiftWindowArray(props.starterNotes);
  const shiftedLocked = shiftWindowArray(props.lockedNotes);
  const shiftedPrev = props.previousVoicing ? shiftWindowArray(props.previousVoicing) : undefined;
  if (!shiftedTarget || !shiftedStarter || !shiftedLocked || (props.previousVoicing && !shiftedPrev)) {
    return null;
  }

  let nextBassNote = props.lockedBassNote;
  if (props.lockedBassNote !== undefined) {
    const bassMidi = noteNameToMidi(props.lockedBassNote);
    const targetBass = bassMidi + semitones;
    const bassBounds = VOICE_REGISTER_BOUNDS.bass;
    if (!Number.isFinite(bassMidi) || targetBass < bassBounds.min || targetBass > bassBounds.max) {
      return null;
    }
    if (!skipLilCheck) {
      if (checkBassChordClearance(targetBass, shiftedTarget.midi) !== null) return null;
      if (shiftedPrev && checkBassChordClearance(targetBass, shiftedPrev.midi) !== null) return null;
    }
    const transposedBass = transposeNoteName(props.lockedBassNote, semitones, nextKeyContext);
    if (!transposedBass) return null;
    nextBassNote = transposedBass;
  }

  if (!skipLilCheck) {
    if (
      props.selectionMode === 'pitch_set' &&
      props.playbackStyle !== 'arpeggio' &&
      shiftedTarget.midi.length >= 2 &&
      checkPlompLeveltLils(shiftedTarget.midi).errors.length > 0
    ) {
      return null;
    }
    if (
      shiftedPrev &&
      shiftedPrev.midi.length >= 2 &&
      checkPlompLeveltLils(shiftedPrev.midi).errors.length > 0
    ) {
      return null;
    }
  }

  let nextBacking: KeyboardBackingContext = props.backingContext;
  if (props.backingContext.type === 'drone') {
    const droneMidi = noteNameToMidi(props.backingContext.tonicNote);
    const targetDrone = droneMidi + semitones;
    if (
      !Number.isFinite(droneMidi) ||
      targetDrone < DRONE_TONIC_MIDI_RANGE.min ||
      targetDrone > DRONE_TONIC_MIDI_RANGE.max
    ) {
      return null;
    }
    const shiftedDrone = transposeNoteName(props.backingContext.tonicNote, semitones, nextKeyContext);
    if (!shiftedDrone) return null;
    nextBacking = { ...props.backingContext, tonicNote: shiftedDrone };
  } else if (props.backingContext.type === 'cadence') {
    const keysBounds = VOICE_REGISTER_BOUNDS.keys;
    const nextChords: string[][] = [];
    for (const chord of props.backingContext.chords) {
      const shiftedChord: string[] = [];
      const shiftedMidi: number[] = [];
      for (const note of chord) {
        const midi = noteNameToMidi(note);
        const targetMidi = midi + semitones;
        if (!Number.isFinite(midi) || targetMidi < keysBounds.min || targetMidi > keysBounds.max) {
          return null;
        }
        const shifted = transposeNoteName(note, semitones, nextKeyContext);
        if (!shifted) return null;
        shiftedChord.push(shifted);
        shiftedMidi.push(targetMidi);
      }
      if (!skipLilCheck && shiftedMidi.length >= 2 && checkPlompLeveltLils(shiftedMidi).errors.length > 0) {
        return null;
      }
      nextChords.push(shiftedChord);
    }
    nextBacking = { ...props.backingContext, chords: nextChords };
  } else if (props.backingContext.type === 'groove') {
    const nextEvents = transposePitchedEvents(
      props.backingContext.events,
      semitones,
      nextKeyContext,
      skipLilCheck,
    );
    if (!nextEvents) return null;
    nextBacking = { ...props.backingContext, events: nextEvents };
  }

  return {
    ...props,
    keyContext: nextKeyContext,
    targetNotes: shiftedTarget.notes,
    starterNotes: shiftedStarter.notes,
    lockedNotes: shiftedLocked.notes,
    ...(shiftedPrev ? { previousVoicing: shiftedPrev.notes } : {}),
    ...(nextBassNote !== undefined ? { lockedBassNote: nextBassNote } : {}),
    backingContext: nextBacking,
  };
}

function nearestSwingPreset(value: number): SwingPresetId {
  let best: SwingPresetId = 'straight';
  let bestDist = Number.POSITIVE_INFINITY;
  for (const preset of SWING_PRESET_IDS) {
    const dist = Math.abs(SWING_PRESET_VALUES[preset] - value);
    if (dist < bestDist) {
      bestDist = dist;
      best = preset;
    }
  }
  return best;
}

function varyAudioSpec(
  audio: PatternAudioSpec,
  variation: NonNullable<CompiledReviewPoolItem['variation']>,
  rng: () => number,
  options: { varyBpm: boolean; varySwing: boolean },
): PatternAudioSpec {
  const next: PatternAudioSpec = { ...audio };
  if (variation.kits && variation.kits.length > 0) {
    next.kit = sampleKit(variation.kits, rng);
  }
  if (options.varyBpm && variation.bpm) {
    next.bpm = clamp(sampleInt(variation.bpm[0], variation.bpm[1], rng), 40, 220);
  }
  if (options.varySwing && variation.swing) {
    next.swing = sampleSwing(variation.swing[0], variation.swing[1], rng);
  }
  return next;
}

function normalizeCourses(
  courseOrCourses: CompiledCourse | readonly CompiledCourse[],
): readonly CompiledCourse[] {
  return Array.isArray(courseOrCourses) ? courseOrCourses : [courseOrCourses as CompiledCourse];
}

function buildPoolIndex(
  courses: readonly CompiledCourse[],
): {
  poolByConcept: Map<string, CompiledReviewPool>;
  ownerCourseByConcept: Map<string, string>;
} {
  const poolByConcept = new Map<string, CompiledReviewPool>();
  const ownerCourseByConcept = new Map<string, string>();
  for (const course of courses) {
    for (const [conceptId, pool] of Object.entries(course.pools)) {
      if (!poolByConcept.has(conceptId)) {
        poolByConcept.set(conceptId, pool);
        ownerCourseByConcept.set(conceptId, course.id);
      }
    }
  }
  return { poolByConcept, ownerCourseByConcept };
}

export function getDueConceptIds(
  progress: ProgressState,
  courseOrCourses?: CompiledCourse | readonly CompiledCourse[],
  nowIso: string = new Date().toISOString(),
): string[] {
  const courses = courseOrCourses ? normalizeCourses(courseOrCourses) : undefined;
  const due: Array<{ id: string; dueAt: string; box: number }> = [];
  for (const [conceptId, concept] of Object.entries(progress.concepts)) {
    if (courses && !courses.some((course) => course.pools[conceptId] !== undefined)) {
      continue;
    }
    if (concept.dueAt <= nowIso) {
      due.push({ id: conceptId, dueAt: concept.dueAt, box: concept.box });
    }
  }
  due.sort((a, b) => {
    if (a.dueAt !== b.dueAt) {
      return a.dueAt < b.dueAt ? -1 : 1;
    }
    if (a.box !== b.box) {
      return a.box - b.box;
    }
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
  return due.map((entry) => entry.id);
}

export function applyReviewVariation(
  item: CompiledReviewPoolItem,
  rng: () => number = Math.random,
): CompiledReviewPoolItem {
  const variation = item.variation;
  if (!variation) {
    return structuredClone(item);
  }

  switch (item.blockType) {
    case 'step_sequencer_16': {
      const nextProps = { ...item.props };
      if (variation.bpm) {
        nextProps.bpm = clamp(sampleInt(variation.bpm[0], variation.bpm[1], rng), 40, 220);
      }
      if (variation.swing) {
        nextProps.swing = sampleSwing(variation.swing[0], variation.swing[1], rng);
      }
      if (variation.kits && variation.kits.length > 0) {
        nextProps.kit = sampleKit(variation.kits, rng);
      }
      return {
        ...item,
        props: nextProps,
      };
    }

    case 'multiple_choice': {
      if (!item.props.audio) {
        return structuredClone(item);
      }
      if (!isPitchedAudioSpec(item.props.audio)) {
        return {
          ...item,
          props: {
            ...item.props,
            audio: varyAudioSpec(item.props.audio, variation, rng, {
              varyBpm: true,
              varySwing: true,
            }),
          },
        };
      }

      const skipLilCheck = item.tags?.includes('register_mud_demo') ?? false;
      let nextAudio: PitchedAudioSpec = item.props.audio;
      let nextPreview: KeyboardPreview | undefined = item.props.keyboardPreview;

      const candidates = resolveCandidateTranspositions(
        variation,
        nextAudio.keyContext ?? nextPreview?.keyContext,
      );
      if (candidates.length > 0) {
        const valid: Array<{ audio: PitchedAudioSpec; preview?: KeyboardPreview }> = [];
        for (const cand of candidates) {
          const tAudio = transposePitchedAudioSpec(nextAudio, cand.semitones, {
            targetTonic: cand.targetTonic,
            skipLilCheck,
          });
          if (!tAudio) continue;
          const tPreview = nextPreview
            ? transposeKeyboardPreview(nextPreview, cand.semitones, cand.targetTonic)
            : undefined;
          if (nextPreview && !tPreview) continue;
          valid.push({ audio: tAudio, ...(tPreview ? { preview: tPreview } : {}) });
        }
        if (valid.length > 0) {
          const picked = sampleFrom(valid, rng);
          nextAudio = picked.audio;
          if (picked.preview) {
            nextPreview = picked.preview;
          }
        }
      }

      if (variation.octaveShift && variation.octaveShift.length > 0) {
        const shiftOctave = sampleFrom(variation.octaveShift, rng);
        if (shiftOctave === 1) {
          const octAudio = transposePitchedAudioSpec(nextAudio, 12, { skipLilCheck });
          const octPreview = nextPreview ? transposeKeyboardPreview(nextPreview, 12) : undefined;
          if (octAudio && (!nextPreview || octPreview)) {
            nextAudio = octAudio;
            if (octPreview) {
              nextPreview = octPreview;
            }
          }
        }
      }

      nextAudio = varyPitchedTimbreAndFeel(nextAudio, {
        kit: variation.kits && variation.kits.length > 0 ? sampleKit(variation.kits, rng) : undefined,
        bpm: variation.bpm ? sampleInt(variation.bpm[0], variation.bpm[1], rng) : undefined,
        swing: variation.swing ? sampleSwing(variation.swing[0], variation.swing[1], rng) : undefined,
        keysVoice:
          variation.keysVoices && variation.keysVoices.length > 0
            ? sampleFrom(variation.keysVoices, rng)
            : undefined,
        leadVoice:
          variation.leadVoices && variation.leadVoices.length > 0
            ? sampleFrom(variation.leadVoices, rng)
            : undefined,
      });

      return {
        ...item,
        props: {
          ...item.props,
          audio: nextAudio,
          ...(nextPreview !== undefined ? { keyboardPreview: nextPreview } : {}),
        },
      };
    }

    case 'audio_ab_compare': {
      const audioA: AudioSpec = item.props.clipA.audio;
      const audioB: AudioSpec = item.props.clipB.audio;

      if (isPitchedAudioSpec(audioA) && isPitchedAudioSpec(audioB)) {
        const skipLilCheck =
          item.props.focusTag === 'register_mud' || (item.tags?.includes('register_mud_demo') ?? false);
        let nextA: PitchedAudioSpec = audioA;
        let nextB: PitchedAudioSpec = audioB;

        const candidates = resolveCandidateTranspositions(
          variation,
          nextA.keyContext ?? nextB.keyContext,
        );
        if (candidates.length > 0) {
          const validPairs: Array<{ a: PitchedAudioSpec; b: PitchedAudioSpec }> = [];
          for (const cand of candidates) {
            const tA = transposePitchedAudioSpec(nextA, cand.semitones, {
              targetTonic: cand.targetTonic,
              skipLilCheck,
            });
            const tB = transposePitchedAudioSpec(nextB, cand.semitones, {
              targetTonic: cand.targetTonic,
              skipLilCheck,
            });
            if (tA && tB) {
              validPairs.push({ a: tA, b: tB });
            }
          }
          if (validPairs.length > 0) {
            const picked = sampleFrom(validPairs, rng);
            nextA = picked.a;
            nextB = picked.b;
          }
        }

        if (variation.octaveShift && variation.octaveShift.length > 0) {
          const shiftOctave = sampleFrom(variation.octaveShift, rng);
          if (shiftOctave === 1) {
            const octA = transposePitchedAudioSpec(nextA, 12, { skipLilCheck });
            const octB = transposePitchedAudioSpec(nextB, 12, { skipLilCheck });
            if (octA && octB) {
              nextA = octA;
              nextB = octB;
            }
          }
        }

        const kit =
          variation.kits && variation.kits.length > 0 ? sampleKit(variation.kits, rng) : undefined;
        const keysVoice =
          variation.keysVoices && variation.keysVoices.length > 0
            ? sampleFrom(variation.keysVoices, rng)
            : undefined;
        const leadVoice =
          variation.leadVoices && variation.leadVoices.length > 0
            ? sampleFrom(variation.leadVoices, rng)
            : undefined;

        let bpmA: number | undefined;
        let bpmB: number | undefined;
        if (variation.bpm && item.props.focusTag !== 'tempo') {
          const sampled = sampleInt(variation.bpm[0], variation.bpm[1], rng);
          const rawDelta = Math.round(sampled - nextA.bpm);
          const minDelta = Math.max(40 - nextA.bpm, 40 - nextB.bpm);
          const maxDelta = Math.min(220 - nextA.bpm, 220 - nextB.bpm);
          const delta = clamp(rawDelta, minDelta, maxDelta);
          bpmA = clamp(nextA.bpm + delta, 40, 220);
          bpmB = clamp(nextB.bpm + delta, 40, 220);
        }

        const swing =
          variation.swing && item.props.focusTag !== 'swing'
            ? sampleSwing(variation.swing[0], variation.swing[1], rng)
            : undefined;

        nextA = varyPitchedTimbreAndFeel(nextA, { kit, keysVoice, leadVoice, bpm: bpmA, swing });
        nextB = varyPitchedTimbreAndFeel(nextB, { kit, keysVoice, leadVoice, bpm: bpmB, swing });

        return {
          ...item,
          props: {
            ...item.props,
            clipA: { ...item.props.clipA, audio: nextA },
            clipB: { ...item.props.clipB, audio: nextB },
          },
        };
      }

      if (isPitchedAudioSpec(audioA) || isPitchedAudioSpec(audioB)) {
        return structuredClone(item);
      }

      const nextA: PatternAudioSpec = { ...audioA };
      const nextB: PatternAudioSpec = { ...audioB };

      if (variation.kits && variation.kits.length > 0) {
        const kit = sampleKit(variation.kits, rng);
        nextA.kit = kit;
        nextB.kit = kit;
      }

      if (variation.bpm && item.props.focusTag !== 'tempo') {
        const sampled = sampleInt(variation.bpm[0], variation.bpm[1], rng);
        const rawDelta = Math.round(sampled - nextA.bpm);
        const minDelta = Math.max(40 - nextA.bpm, 40 - nextB.bpm);
        const maxDelta = Math.min(220 - nextA.bpm, 220 - nextB.bpm);
        const delta = clamp(rawDelta, minDelta, maxDelta);
        nextA.bpm = clamp(nextA.bpm + delta, 40, 220);
        nextB.bpm = clamp(nextB.bpm + delta, 40, 220);
      }

      if (variation.swing && item.props.focusTag !== 'swing') {
        const swing = sampleSwing(variation.swing[0], variation.swing[1], rng);
        nextA.swing = swing;
        nextB.swing = swing;
      }

      return {
        ...item,
        props: {
          ...item.props,
          clipA: { ...item.props.clipA, audio: nextA },
          clipB: { ...item.props.clipB, audio: nextB },
        },
      };
    }

    case 'feel_matcher': {
      const nextProps = { ...item.props };
      if (variation.kits && variation.kits.length > 0) {
        nextProps.kit = sampleKit(variation.kits, rng);
      }
      if (variation.bpm && !item.judge.includes('bpm')) {
        const sampled = sampleInt(variation.bpm[0], variation.bpm[1], rng);
        const roundedBpm = clamp(Math.round(sampled / 5) * 5, 50, 210);
        nextProps.targetBpm = roundedBpm;
        nextProps.initialBpm = roundedBpm;
      }
      if (variation.swing && !item.judge.includes('swing')) {
        const sampledSwing = sampleSwing(variation.swing[0], variation.swing[1], rng);
        const preset = nearestSwingPreset(sampledSwing);
        nextProps.targetSwingPreset = preset;
        nextProps.initialSwingPreset = preset;
      }
      return {
        ...item,
        props: nextProps,
      };
    }

    case 'piano_keyboard': {
      const skipLilCheck = item.tags?.includes('register_mud_demo') ?? false;
      const allowTranspose = !item.props.visualLandmarkDrill && item.props.allowPlayTarget;
      let nextProps: PianoKeyboardProps = structuredClone(item.props);

      if (allowTranspose) {
        const candidates = resolveCandidateTranspositions(variation, nextProps.keyContext);
        if (candidates.length > 0) {
          const valid: PianoKeyboardProps[] = [];
          for (const cand of candidates) {
            const shifted = transposeKeyboardProps(nextProps, cand.semitones, {
              targetTonic: cand.targetTonic,
              skipLilCheck,
            });
            if (shifted) valid.push(shifted);
          }
          if (valid.length > 0) {
            nextProps = sampleFrom(valid, rng);
          }
        }

        if (variation.octaveShift && variation.octaveShift.length > 0) {
          const shiftOctave = sampleFrom(variation.octaveShift, rng);
          if (shiftOctave === 1) {
            const shifted = transposeKeyboardProps(nextProps, 12, { skipLilCheck });
            if (shifted) {
              nextProps = shifted;
            }
          }
        }
      }

      if (variation.keysVoices && variation.keysVoices.length > 0) {
        nextProps.keysVoice = sampleFrom(variation.keysVoices, rng);
      }

      if (nextProps.backingContext.type === 'groove') {
        const nextGroove = { ...nextProps.backingContext };
        if (variation.bpm) {
          nextGroove.bpm = clamp(sampleInt(variation.bpm[0], variation.bpm[1], rng), 60, 160);
        }
        if (variation.swing) {
          nextGroove.swing = sampleSwing(variation.swing[0], variation.swing[1], rng);
        }
        if (variation.kits && variation.kits.length > 0) {
          nextGroove.kit = sampleKit(variation.kits, rng);
        }
        nextProps.backingContext = nextGroove;
      }

      return {
        ...item,
        props: nextProps,
      };
    }
  }
}

export function createReviewSession(
  courseOrCourses: CompiledCourse | readonly CompiledCourse[],
  progress: ProgressState,
  options: CreateReviewSessionOptions = {},
): ReviewSession {
  const nowIso = options.nowIso ?? new Date().toISOString();
  const rng = options.rng ?? Math.random;
  const maxItems = options.maxItems ?? MAX_REVIEW_SESSION_ITEMS;
  const allCourses = normalizeCourses(courseOrCourses);
  const { poolByConcept, ownerCourseByConcept } = buildPoolIndex(allCourses);

  const requestedIds: string[] = [];
  const seenRequested = new Set<string>();
  for (const conceptId of options.conceptIds ?? []) {
    if (!seenRequested.has(conceptId)) {
      seenRequested.add(conceptId);
      requestedIds.push(conceptId);
    }
  }
  const hasScope = requestedIds.length > 0;
  const scopeSet = hasScope ? new Set(requestedIds) : null;

  const filteredCourses =
    !hasScope && options.courseId
      ? allCourses.filter((course) => course.id === options.courseId)
      : allCourses;

  const allDueIds = getDueConceptIds(progress, filteredCourses, nowIso);
  // Strict intersection prevents crafted URLs from reviewing non-due or unknown concepts early.
  let orderedDueIds = scopeSet ? allDueIds.filter((id) => scopeSet.has(id)) : allDueIds;

  // Global multi-course sessions interleave round-robin across courses sorted by urgency.
  if (!hasScope && !options.courseId && filteredCourses.length > 1) {
    const buckets = new Map<string, string[]>();
    for (const conceptId of orderedDueIds) {
      const ownerId = ownerCourseByConcept.get(conceptId) ?? '';
      const bucket = buckets.get(ownerId) ?? [];
      bucket.push(conceptId);
      buckets.set(ownerId, bucket);
    }
    const orderedBuckets = [...buckets.entries()]
      .sort((a, b) => {
        const idxA = orderedDueIds.indexOf(a[1][0]!);
        const idxB = orderedDueIds.indexOf(b[1][0]!);
        return idxA - idxB;
      })
      .map(([, list]) => list);
    const interleaved: string[] = [];
    let round = 0;
    let added = true;
    while (added) {
      added = false;
      for (const bucket of orderedBuckets) {
        const nextId = bucket[round];
        if (nextId !== undefined) {
          interleaved.push(nextId);
          added = true;
        }
      }
      round += 1;
    }
    orderedDueIds = interleaved;
  }

  const dueIds = orderedDueIds.slice(0, Math.max(0, maxItems));
  const items: ReviewSessionItem[] = [];

  for (const conceptId of dueIds) {
    const pool = poolByConcept.get(conceptId);
    if (!pool || pool.items.length === 0) {
      continue;
    }
    const unskipped = pool.items.filter(
      (candidate) => progress.items[candidate.id]?.skippedContentHash !== candidate.contentHash,
    );
    const candidates = unskipped.length > 0 ? unskipped : pool.items;
    const pickedIndex = Math.floor(clampRng(rng) * candidates.length);
    const chosen = candidates[Math.min(candidates.length - 1, pickedIndex)]!;
    const varied = applyReviewVariation(chosen, rng);

    items.push({
      conceptId,
      item: varied,
      originalItemId: chosen.id,
      contentHash: chosen.contentHash,
    });
  }

  return {
    mode: 'due',
    ...(hasScope ? { targetConceptIds: requestedIds } : {}),
    items,
    index: 0,
    completed: items.length === 0,
    outcomes: [],
    passedCount: 0,
    failedCount: 0,
    skippedCount: 0,
    xpEarned: 0,
    heartsEarned: 0,
  };
}

function shuffleWithRng<T>(input: readonly T[], rng: () => number): T[] {
  const copy = [...input];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(clampRng(rng) * (i + 1));
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }
  return copy;
}

export function getPracticeConceptCandidates(
  progress: ProgressState,
  courseOrCourses: CompiledCourse | readonly CompiledCourse[],
  options: { prioritizeConceptIds?: string[]; courseId?: string } = {},
): string[] {
  const allCourses = normalizeCourses(courseOrCourses);
  const filteredCourses = options.courseId
    ? allCourses.filter((course) => course.id === options.courseId)
    : allCourses;
  const { poolByConcept } = buildPoolIndex(filteredCourses);

  const priorityOrder = new Map<string, number>();
  for (const conceptId of options.prioritizeConceptIds ?? []) {
    if (!priorityOrder.has(conceptId)) {
      priorityOrder.set(conceptId, priorityOrder.size);
    }
  }

  const candidates: Array<{
    id: string;
    priority: number;
    box: number;
    failCount: number;
    dueAt: string;
  }> = [];

  for (const [conceptId, concept] of Object.entries(progress.concepts)) {
    const pool = poolByConcept.get(conceptId);
    if (!pool || pool.items.length === 0) {
      continue;
    }
    candidates.push({
      id: conceptId,
      priority: priorityOrder.get(conceptId) ?? Number.POSITIVE_INFINITY,
      box: concept.box,
      failCount: concept.failCount,
      dueAt: concept.dueAt,
    });
  }

  candidates.sort((a, b) => {
    if (a.priority !== b.priority) {
      return a.priority - b.priority;
    }
    if (a.box !== b.box) {
      return a.box - b.box;
    }
    if (a.failCount !== b.failCount) {
      return b.failCount - a.failCount;
    }
    if (a.dueAt !== b.dueAt) {
      return a.dueAt < b.dueAt ? -1 : 1;
    }
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });

  return candidates.map((entry) => entry.id);
}

export function hasPracticeableConcepts(
  progress: ProgressState,
  courseOrCourses: CompiledCourse | readonly CompiledCourse[],
  courseId?: string,
): boolean {
  return (
    getPracticeConceptCandidates(
      progress,
      courseOrCourses,
      courseId ? { courseId } : undefined,
    ).length > 0
  );
}

export function createPracticeSession(
  courseOrCourses: CompiledCourse | readonly CompiledCourse[],
  progress: ProgressState,
  options: CreatePracticeSessionOptions = {},
): ReviewSession {
  const rng = options.rng ?? Math.random;
  const maxItems = Math.max(0, options.maxItems ?? PRACTICE_SESSION_MAX_ITEMS);
  const itemsPerConcept = Math.max(
    1,
    options.itemsPerConcept ?? PRACTICE_TARGET_ITEMS_PER_CONCEPT,
  );
  const allCourses = normalizeCourses(courseOrCourses);
  const { poolByConcept } = buildPoolIndex(allCourses);

  const requestedIds: string[] = [];
  const seenRequested = new Set<string>();
  for (const conceptId of options.conceptIds ?? []) {
    if (seenRequested.has(conceptId)) {
      continue;
    }
    seenRequested.add(conceptId);
    const pool = poolByConcept.get(conceptId);
    if (pool && pool.items.length > 0) {
      requestedIds.push(conceptId);
    }
  }

  const targetConceptIds =
    requestedIds.length > 0
      ? requestedIds
      : getPracticeConceptCandidates(
          progress,
          allCourses,
          options.courseId ? { courseId: options.courseId } : undefined,
        );

  const queues = targetConceptIds.map((conceptId) => {
    const pool = poolByConcept.get(conceptId)!;
    const unskipped = pool.items.filter(
      (candidate) => progress.items[candidate.id]?.skippedContentHash !== candidate.contentHash,
    );
    const candidates = unskipped.length > 0 ? unskipped : pool.items;
    return {
      conceptId,
      shuffled: shuffleWithRng(candidates, rng),
      taken: 0,
      cursor: 0,
    };
  });

  const items: ReviewSessionItem[] = [];
  const usedItemIds = new Set<string>();

  // Interleave round-robin across target concepts without repeating an item inside one drill.
  let madeProgress = true;
  while (items.length < maxItems && madeProgress) {
    madeProgress = false;
    for (const queue of queues) {
      if (items.length >= maxItems) {
        break;
      }
      if (queue.taken >= itemsPerConcept) {
        continue;
      }
      while (queue.cursor < queue.shuffled.length) {
        const candidate = queue.shuffled[queue.cursor]!;
        queue.cursor += 1;
        if (usedItemIds.has(candidate.id)) {
          continue;
        }
        usedItemIds.add(candidate.id);
        queue.taken += 1;
        madeProgress = true;
        items.push({
          conceptId: queue.conceptId,
          item: applyReviewVariation(candidate, rng),
          originalItemId: candidate.id,
          contentHash: candidate.contentHash,
        });
        break;
      }
    }
  }

  return {
    mode: 'practice',
    ...(targetConceptIds.length > 0 ? { targetConceptIds } : {}),
    items,
    index: 0,
    completed: items.length === 0,
    outcomes: [],
    passedCount: 0,
    failedCount: 0,
    skippedCount: 0,
    xpEarned: 0,
    heartsEarned: 0,
  };
}

export function advanceReviewSession(
  session: ReviewSession,
  progress: ProgressState,
  result: BlockResult,
  now: Date = new Date(),
): { session: ReviewSession; progress: ProgressState } {
  const current = session.items[session.index];
  if (!current || session.completed) {
    return { session, progress };
  }

  const nowIso = now.toISOString();
  const today = toLocalDateString(now);
  const isPractice = session.mode === 'practice';

  const prevItem = progress.items[current.originalItemId] ?? {
    attempts: 0,
    passes: 0,
    fails: 0,
  };
  const nextItem: ItemProgress = {
    ...prevItem,
    attempts: prevItem.attempts + Math.max(0, result.attempts),
    passes: prevItem.passes + (result.passed ? 1 : 0),
    fails: prevItem.fails + (result.passed ? 0 : 1),
    ...(result.diagnosticTag !== undefined
      ? { lastDiagnosticTag: result.diagnosticTag }
      : {}),
  };

  const prevConcept = progress.concepts[current.conceptId];
  const nextIndex = session.index + 1;
  const completed = nextIndex >= session.items.length;
  const nextPassedCount = session.passedCount + (result.passed ? 1 : 0);
  const nextFailedCount = session.failedCount + (result.passed ? 0 : 1);

  let nextConcepts = progress.concepts;
  let fromBox = prevConcept?.box ?? 1;
  let toBox = fromBox;
  let nextDueAt = prevConcept?.dueAt ?? '';

  let nextHearts = progress.hearts;
  let heartGain = 0;
  let nextXp = progress.xp;
  let xpGain = 0;
  let nextDailyXp = progress.dailyXp;
  let nextDailyXpDate = progress.dailyXpDate;
  let nextStreakDays = progress.streakDays;
  let nextLastPracticeDate = progress.lastPracticeDate;

  if (isPractice) {
    // Unscheduled practice (Reschedule: off) never alters Leitner boxes, dueAt, or review counts.
    if (prevConcept) {
      nextConcepts = {
        ...progress.concepts,
        [current.conceptId]: {
          ...prevConcept,
          lastPracticedAt: nowIso,
        },
      };
    }

    if (result.passed) {
      xpGain = PRACTICE_PASS_XP;
      nextXp = progress.xp + PRACTICE_PASS_XP;
      nextDailyXp =
        progress.dailyXpDate === today ? progress.dailyXp + PRACTICE_PASS_XP : PRACTICE_PASS_XP;
      nextDailyXpDate = today;

      if (progress.lastPracticeDate === today) {
        nextStreakDays = Math.max(1, progress.streakDays);
      } else if (progress.lastPracticeDate === getPreviousDateString(today)) {
        nextStreakDays = progress.streakDays + 1;
      } else {
        nextStreakDays = 1;
      }
      nextLastPracticeDate = today;
    }

    if (completed && nextPassedCount > 0 && progress.hearts < MAX_HEARTS) {
      nextHearts = Math.min(MAX_HEARTS, progress.hearts + PRACTICE_COMPLETION_HEART_GAIN);
      heartGain = nextHearts - progress.hearts;
    }
  } else {
    fromBox = prevConcept?.box ?? 1;
    toBox = result.passed ? Math.min(5, fromBox + 1) : Math.max(1, fromBox - 1);
    const intervalDays = LEITNER_BOX_DAYS[toBox - 1] ?? 1;
    nextDueAt = scheduleStudyDayDueAt(now, intervalDays);

    const nextConcept: ConceptProgress = {
      box: toBox,
      dueAt: nextDueAt,
      lastReviewedAt: nowIso,
      ...(prevConcept?.lastPracticedAt !== undefined
        ? { lastPracticedAt: prevConcept.lastPracticedAt }
        : {}),
      passCount: (prevConcept?.passCount ?? 0) + (result.passed ? 1 : 0),
      failCount: (prevConcept?.failCount ?? 0) + (result.passed ? 0 : 1),
    };
    nextConcepts = {
      ...progress.concepts,
      [current.conceptId]: nextConcept,
    };

    if (result.passed) {
      nextHearts = Math.min(MAX_HEARTS, progress.hearts + HEART_EARNED_PER_PASSED_REVIEW);
      heartGain = nextHearts - progress.hearts;
      xpGain = REVIEW_PASS_XP;
      nextXp = progress.xp + REVIEW_PASS_XP;
      nextDailyXp =
        progress.dailyXpDate === today ? progress.dailyXp + REVIEW_PASS_XP : REVIEW_PASS_XP;
      nextDailyXpDate = today;

      if (progress.lastPracticeDate === today) {
        nextStreakDays = Math.max(1, progress.streakDays);
      } else if (progress.lastPracticeDate === getPreviousDateString(today)) {
        nextStreakDays = progress.streakDays + 1;
      } else {
        nextStreakDays = 1;
      }
      nextLastPracticeDate = today;
    } else {
      nextHearts = Math.max(0, progress.hearts - 1);
    }
  }

  const outcome: ReviewOutcome = {
    conceptId: current.conceptId,
    itemId: current.originalItemId,
    passed: result.passed,
    skipped: false,
    fromBox,
    toBox,
    nextDueAt,
    ...(result.diagnosticTag !== undefined ? { diagnosticTag: result.diagnosticTag } : {}),
  };

  return {
    session: {
      ...session,
      index: nextIndex,
      completed,
      outcomes: [...session.outcomes, outcome],
      passedCount: nextPassedCount,
      failedCount: nextFailedCount,
      xpEarned: session.xpEarned + xpGain,
      heartsEarned: session.heartsEarned + heartGain,
    },
    progress: {
      ...progress,
      concepts: nextConcepts,
      items: {
        ...progress.items,
        [current.originalItemId]: nextItem,
      },
      hearts: nextHearts,
      xp: nextXp,
      dailyXp: nextDailyXp,
      ...(nextDailyXpDate !== undefined ? { dailyXpDate: nextDailyXpDate } : {}),
      streakDays: nextStreakDays,
      ...(nextLastPracticeDate !== undefined ? { lastPracticeDate: nextLastPracticeDate } : {}),
    },
  };
}

export function skipCurrentReviewItem(session: ReviewSession): ReviewSession {
  const current = session.items[session.index];
  if (!current || session.completed) {
    return session;
  }

  const nextIndex = session.index + 1;
  const outcome: ReviewOutcome = {
    conceptId: current.conceptId,
    itemId: current.originalItemId,
    passed: false,
    skipped: true,
    fromBox: 0,
    toBox: 0,
    nextDueAt: '',
  };

  return {
    ...session,
    index: nextIndex,
    completed: nextIndex >= session.items.length,
    outcomes: [...session.outcomes, outcome],
    skippedCount: session.skippedCount + 1,
  };
}
