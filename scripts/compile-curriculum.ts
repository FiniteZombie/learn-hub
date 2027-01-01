import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parse as parseYaml } from 'yaml';
import {
  CompiledCurriculumBundleSchema,
  CourseYamlSchema,
  DRUM_TRACK_NAMES,
  DRONE_TONIC_MIDI_RANGE,
  IdsLedgerSchema,
  LessonYamlSchema,
  MAX_ACTIVE_TRACKS,
  MAX_MIDI,
  MIN_MIDI,
  STEP_COUNT,
  TRANSPOSE_MAX_SEMITONES,
  TRANSPOSE_MIN_SEMITONES,
  VOICE_REGISTER_BOUNDS,
  checkBassChordClearance,
  checkPlompLeveltLils,
  isPitchedAudioSpec,
  midiToNoteName,
  midiToPitchClass,
  noteNameToMidi,
  normalizeStepPattern,
  patternHasGhost,
  patternHasHit,
  patternHasOddStepHit,
  pitchClassToSemitone,
  ReviewPoolYamlSchema,
  transposeNoteName,
} from '../src/contract/index.ts';
import type {
  AudioAbCompareProps,
  AudioSpec,
  CompiledCourse,
  CompiledCurriculumBundle,
  CompiledLesson,
  CompiledReviewPool,
  DrumPattern,
  DrumTrackName,
  FeelMatcherJudge,
  FeelMatcherProps,
  IdsLedger,
  KeyContext,
  KeyboardPreview,
  MultipleChoiceProps,
  PatternAudioSpec,
  PianoKeyboardProps,
  PitchedAudioSpec,
  PitchedEvent,
  ReviewPoolItem,
  Step,
  StepSequencer16Judge,
  StepSequencer16Props,
  VariationRange,
} from '../src/contract/index.ts';
import type { z } from 'zod';

export type CompileCurriculumResult =
  | { ok: true; bundle: CompiledCurriculumBundle; warnings: string[] }
  | { ok: false; errors: string[]; warnings: string[] };

export type CheckCurriculumFileResult =
  | { ok: true; kind: 'lesson'; lesson: CompiledLesson; warnings: string[] }
  | { ok: true; kind: 'pool'; pool: CompiledReviewPool; warnings: string[] }
  | { ok: false; errors: string[]; warnings: string[] };

const TRACK_KEYS = DRUM_TRACK_NAMES;
const DIAGNOSTIC_TAG_REGEX = /^[a-z0-9_]+$/;
const EMPTY_NORM_PATTERN = '................';
const VERBAL_GRID_COORD_REGEX =
  /\b(?:rows?\s*[1-4](?:\s*(?:&|and|,|-|–)\s*[1-4])?|col(?:umn)?s?\s*[1-4](?:\s*(?:&|and|,|-|–)\s*[1-4])?)\b/i;
const VERBAL_KEY_COORD_REGEX =
  /\b(?:(?:\d+(?:st|nd|rd|th)|first|second|third|fourth|fifth|sixth|seventh)\s+(?:black|white|piano)?\s*key\b|key\s*#?\s*\d+\b)/i;
const GRID_4X4_REGEX = /\b4\s*[x×]\s*4\b/i;
const COMPARATIVE_MC_PROMPT_REGEX =
  /\b(?:compared\s+(?:to|with)\b|versus\b|vs(?:\.|\b)|bar\s*2\b|(?:busier|faster|slower|louder|quieter|tighter|looser|heavier|lighter|brighter|darker|wider|smoother|stiffer|more\s+\w+|less\s+\w+)\s+than\b)/i;
const HALF_TIME_LABEL_REGEX = /\bhalf[-\s]?time\b/i;
const STANDARD_LABEL_REGEX = /\bstandard\b/i;
const BPM_IN_LABEL_REGEX = /\b(\d{2,3})\s*bpm\b/i;
const LOW_MID_VOICES = new Set<DrumTrackName>(['kick', 'tom', 'rim', 'snare', 'clap']);
const MAX_MOBILE_PROMPT_WORDS = 18;

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => canonicalize(item));
  }
  if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(record).sort()) {
      if (record[key] !== undefined) {
        sorted[key] = canonicalize(record[key]);
      }
    }
    return sorted;
  }
  return value;
}

export function computeContentHash(value: unknown): string {
  const json = JSON.stringify(canonicalize(value));
  return createHash('sha256').update(json).digest('hex');
}

function formatZodIssues(label: string, error: z.ZodError): string[] {
  return error.issues.map((issue) => {
    const issuePath = issue.path.length > 0 ? issue.path.join('.') : '(root)';
    return `${label}: ${issuePath}: ${issue.message}`;
  });
}

function readYamlFile(filePath: string, errors: string[]): unknown | undefined {
  try {
    const raw = readFileSync(filePath, 'utf8');
    return parseYaml(raw);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    errors.push(`${filePath}: failed to read or parse YAML (${message}).`);
    return undefined;
  }
}

function normalizeDrumPattern(pattern: DrumPattern): Record<string, string> {
  const normalized: Record<string, string> = {};
  for (const track of TRACK_KEYS) {
    const steps = pattern[track];
    if (steps !== undefined) {
      normalized[track] = normalizeStepPattern(steps);
    }
  }
  return normalized;
}

function drumPatternHasHit(pattern: DrumPattern): boolean {
  return TRACK_KEYS.some((track) => {
    const steps = pattern[track];
    return steps !== undefined && patternHasHit(steps);
  });
}

function drumPatternHasGhost(pattern: DrumPattern): boolean {
  return TRACK_KEYS.some((track) => {
    const steps = pattern[track];
    return steps !== undefined && patternHasGhost(steps);
  });
}

function normalizedAudioSpecsEqual(a: PatternAudioSpec, b: PatternAudioSpec): boolean {
  if (
    a.bpm !== b.bpm ||
    a.swing !== b.swing ||
    a.bars !== b.bars ||
    a.kit !== b.kit ||
    Boolean(a.bar2Tracks) !== Boolean(b.bar2Tracks) ||
    (a.bar2Tracks !== undefined && a.resolveDownbeat !== b.resolveDownbeat)
  ) {
    return false;
  }
  const na = normalizeDrumPattern(a.tracks);
  const nb = normalizeDrumPattern(b.tracks);
  if (!TRACK_KEYS.every((track) => (na[track] ?? '') === (nb[track] ?? ''))) {
    return false;
  }
  if (a.bar2Tracks && b.bar2Tracks) {
    const na2 = normalizeDrumPattern(a.bar2Tracks);
    const nb2 = normalizeDrumPattern(b.bar2Tracks);
    return TRACK_KEYS.every((track) => (na2[track] ?? '') === (nb2[track] ?? ''));
  }
  return true;
}

function hasVelocityDifference(a: DrumPattern, b: DrumPattern): boolean {
  const na = normalizeDrumPattern(a);
  const nb = normalizeDrumPattern(b);
  for (const track of TRACK_KEYS) {
    const pa = na[track] ?? '................';
    const pb = nb[track] ?? '................';
    for (let i = 0; i < pa.length; i++) {
      const ca = pa[i];
      const cb = pb[i];
      if (ca !== '.' && cb !== '.' && ca !== cb) {
        return true;
      }
    }
  }
  return false;
}

function drumPatternsEqual(a: DrumPattern, b: DrumPattern): boolean {
  return TRACK_KEYS.every((track) => {
    const pa = normalizeStepPattern(a[track] ?? EMPTY_NORM_PATTERN);
    const pb = normalizeStepPattern(b[track] ?? EMPTY_NORM_PATTERN);
    return pa === pb;
  });
}

function definedTrackKeys(pattern: DrumPattern | undefined): DrumTrackName[] {
  if (!pattern) return [];
  return TRACK_KEYS.filter((track) => pattern[track] !== undefined);
}

function drumPatternHasOddHit(pattern: DrumPattern): boolean {
  return TRACK_KEYS.some((track) => {
    const steps = pattern[track];
    return steps !== undefined && patternHasOddStepHit(steps);
  });
}

function findSimultaneousOpenAndClosedHat(pattern: DrumPattern): number[] {
  if (pattern.open_hat === undefined || pattern.hat === undefined) {
    return [];
  }
  const oh = normalizeStepPattern(pattern.open_hat);
  const hat = normalizeStepPattern(pattern.hat);
  const collisions: number[] = [];
  for (let i = 0; i < STEP_COUNT; i += 1) {
    if (oh[i] !== '.' && hat[i] !== '.') {
      collisions.push(i);
    }
  }
  return collisions;
}

function checkSimultaneousOpenAndClosedHat(
  pattern: DrumPattern,
  context: string,
  errors: string[],
): void {
  const collisions = findSimultaneousOpenAndClosedHat(pattern);
  if (collisions.length > 0) {
    errors.push(
      `${context}: simultaneous open_hat and hat hits at 0-based step(s) [${collisions.join(', ')}] (hat fires after open_hat and mutes it immediately).`,
    );
  }
}

function checkGhostMasking(pattern: DrumPattern, context: string, warnings: string[]): void {
  const normalized: Partial<Record<DrumTrackName, string>> = {};
  const activeLowMid: DrumTrackName[] = [];
  for (const track of TRACK_KEYS) {
    if (LOW_MID_VOICES.has(track) && pattern[track] !== undefined) {
      normalized[track] = normalizeStepPattern(pattern[track]!);
      activeLowMid.push(track);
    }
  }
  if (activeLowMid.length < 2) {
    return;
  }
  for (let i = 0; i < STEP_COUNT; i += 1) {
    const ghosts = activeLowMid.filter((track) => normalized[track]![i] === 'g');
    if (ghosts.length === 0) continue;
    const accents = activeLowMid.filter((track) => normalized[track]![i] === 'X');
    for (const ghostTrack of ghosts) {
      const maskers = accents.filter((track) => track !== ghostTrack);
      if (maskers.length > 0) {
        warnings.push(
          `${context}: ghost ("g") hit on "${ghostTrack}" at 0-based step ${i} is masked by accented ("X") ${maskers.join('/')} on the same step.`,
        );
      }
    }
  }
}

function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed.length === 0 ? 0 : trimmed.split(/\s+/).length;
}

function checkAudioSpec(
  spec: PatternAudioSpec,
  context: string,
  errors: string[],
  warnings: string[],
  options?: { allowIdenticalBar2?: boolean },
): void {
  if (!drumPatternHasHit(spec.tracks)) {
    errors.push(`${context}: audio pattern contains no hits (all steps are silent).`);
  }
  checkSimultaneousOpenAndClosedHat(spec.tracks, context, errors);
  checkGhostMasking(spec.tracks, context, warnings);
  if (spec.bar2Tracks) {
    if (spec.bars < 2) {
      errors.push(`${context}: bar2Tracks requires bars >= 2 (got bars: ${spec.bars}).`);
    }
    if (!options?.allowIdenticalBar2 && drumPatternsEqual(spec.tracks, spec.bar2Tracks)) {
      errors.push(
        `${context}: bar2Tracks must differ from tracks (identical bar 2 repeat is only allowed on a resolveDownbeat: true static-repeat clip paired against a distinct resolving bar2Tracks clip in audio_ab_compare).`,
      );
    }
    checkSimultaneousOpenAndClosedHat(spec.bar2Tracks, `${context}.bar2Tracks`, errors);
    checkGhostMasking(spec.bar2Tracks, `${context}.bar2Tracks`, warnings);
    const activeUnion = new Set<string>([
      ...Object.keys(spec.tracks).filter((k) => spec.tracks[k as keyof DrumPattern] !== undefined),
      ...Object.keys(spec.bar2Tracks).filter(
        (k) => spec.bar2Tracks?.[k as keyof DrumPattern] !== undefined,
      ),
    ]);
    if (activeUnion.size > MAX_ACTIVE_TRACKS) {
      errors.push(
        `${context}: union of tracks across bar 1 and bar 2 exceeds ${MAX_ACTIVE_TRACKS} active tracks.`,
      );
    }
  }
}

function normalizePitchedEventSignature(ev: PitchedEvent): string {
  const sortedMidi = ev.notes
    .map((n) => noteNameToMidi(n))
    .filter((m) => Number.isFinite(m))
    .sort((a, b) => a - b);
  return `${ev.voice}@${ev.step}:${sortedMidi.join(',')}:d${ev.durationSteps}:v${ev.velocity}:s${ev.strumMs}`;
}

function pitchedEventListsEqual(a: readonly PitchedEvent[], b: readonly PitchedEvent[]): boolean {
  if (a.length !== b.length) return false;
  const sigA = a.map(normalizePitchedEventSignature).sort();
  const sigB = b.map(normalizePitchedEventSignature).sort();
  return sigA.every((entry, idx) => entry === sigB[idx]);
}

function normalizedPitchedContextIntroEqual(
  a: PitchedAudioSpec['contextIntro'],
  b: PitchedAudioSpec['contextIntro'],
): boolean {
  if (a === undefined && b === undefined) return true;
  if (a === undefined || b === undefined) return false;
  if (a.type !== b.type) return false;
  if (a.type === 'drone' && b.type === 'drone') {
    return (
      noteNameToMidi(a.tonicNote) === noteNameToMidi(b.tonicNote) &&
      a.includeFifth === b.includeFifth &&
      a.durationSec === b.durationSec
    );
  }
  if (a.type === 'cadence' && b.type === 'cadence') {
    if (a.introSec !== b.introSec || a.chords.length !== b.chords.length) return false;
    return a.chords.every((chord, idx) => {
      const mA = chord.map(noteNameToMidi).sort((x, y) => x - y);
      const mB = b.chords[idx]!.map(noteNameToMidi).sort((x, y) => x - y);
      return mA.length === mB.length && mA.every((m, i) => m === mB[i]);
    });
  }
  return false;
}

function normalizedPitchedSpecsEqual(a: PitchedAudioSpec, b: PitchedAudioSpec): boolean {
  if (
    a.bpm !== b.bpm ||
    a.swing !== b.swing ||
    a.bars !== b.bars ||
    a.kit !== b.kit ||
    a.keysVoice !== b.keysVoice ||
    a.leadVoice !== b.leadVoice ||
    a.resolveDownbeat !== b.resolveDownbeat
  ) {
    return false;
  }
  if (!normalizedPitchedContextIntroEqual(a.contextIntro, b.contextIntro)) {
    return false;
  }
  if (!pitchedEventListsEqual(a.events, b.events)) {
    return false;
  }
  if (Boolean(a.bar2Events) !== Boolean(b.bar2Events)) {
    return false;
  }
  if (a.bar2Events && b.bar2Events && !pitchedEventListsEqual(a.bar2Events, b.bar2Events)) {
    return false;
  }
  const drumsA = a.drums ? normalizeDrumPattern(a.drums) : null;
  const drumsB = b.drums ? normalizeDrumPattern(b.drums) : null;
  if (JSON.stringify(canonicalize(drumsA)) !== JSON.stringify(canonicalize(drumsB))) {
    return false;
  }
  const drums2A = a.bar2Drums ? normalizeDrumPattern(a.bar2Drums) : null;
  const drums2B = b.bar2Drums ? normalizeDrumPattern(b.bar2Drums) : null;
  if (JSON.stringify(canonicalize(drums2A)) !== JSON.stringify(canonicalize(drums2B))) {
    return false;
  }
  return true;
}

function checkPitchedEventList(
  events: readonly PitchedEvent[],
  stepLimit: number,
  context: string,
  errors: string[],
  warnings: string[],
  options?: { skipLilCheck?: boolean },
): void {
  const skipLilCheck = options?.skipLilCheck ?? false;
  const bassByStep = new Map<number, number[]>();
  const chordByStep = new Map<number, number[]>();

  for (let i = 0; i < events.length; i += 1) {
    const ev = events[i]!;
    const evCtx = `${context}[${i}] (${ev.voice}@${ev.step})`;

    if (ev.step < 0 || ev.step >= stepLimit) {
      errors.push(`${evCtx}: step ${ev.step} is out of bounds for limit ${stepLimit}.`);
    }

    if ((ev.voice === 'bass' || ev.voice === 'lead') && ev.notes.length > 1) {
      errors.push(`${evCtx}: mono voice "${ev.voice}" accepts at most 1 note (got ${ev.notes.length}).`);
    }

    const bounds = VOICE_REGISTER_BOUNDS[ev.voice];
    const midiNotes: number[] = [];
    const seenMidi = new Set<number>();

    for (const note of ev.notes) {
      const midi = noteNameToMidi(note);
      if (!Number.isFinite(midi) || midi < MIN_MIDI || midi > MAX_MIDI) {
        errors.push(`${evCtx}: note "${note}" is outside MIDI ${MIN_MIDI}..${MAX_MIDI}.`);
        continue;
      }
      if (seenMidi.has(midi)) {
        errors.push(`${evCtx}: duplicate MIDI pitch "${note}" (${midi}) in event.`);
        continue;
      }
      seenMidi.add(midi);
      midiNotes.push(midi);

      if (midi < bounds.min || midi > bounds.max) {
        errors.push(
          `${evCtx}: note "${note}" (MIDI ${midi}) is outside "${ev.voice}" register bounds ${bounds.min}..${bounds.max}.`,
        );
      } else if (bounds.warnBelow !== undefined && midi < bounds.warnBelow) {
        warnings.push(
          `${evCtx}: note "${note}" (MIDI ${midi}) lies below preferred "${ev.voice}" floor MIDI ${bounds.warnBelow}.`,
        );
      } else if (bounds.warnAbove !== undefined && midi > bounds.warnAbove) {
        warnings.push(
          `${evCtx}: note "${note}" (MIDI ${midi}) lies above preferred "${ev.voice}" ceiling MIDI ${bounds.warnAbove}.`,
        );
      }
    }

    if (!skipLilCheck && (ev.voice === 'keys' || ev.voice === 'pad') && midiNotes.length >= 2) {
      const lil = checkPlompLeveltLils(midiNotes);
      for (const msg of lil.errors) {
        errors.push(`${evCtx}: ${msg}`);
      }
      for (const msg of lil.warnings) {
        warnings.push(`${evCtx}: ${msg}`);
      }
    }

    if (ev.voice === 'bass') {
      const list = bassByStep.get(ev.step) ?? [];
      list.push(...midiNotes);
      bassByStep.set(ev.step, list);
    } else if (ev.voice === 'keys' || ev.voice === 'pad') {
      const list = chordByStep.get(ev.step) ?? [];
      list.push(...midiNotes);
      chordByStep.set(ev.step, list);
    }
  }

  if (!skipLilCheck) {
    for (const [step, bassNotes] of bassByStep.entries()) {
      const chordNotes = chordByStep.get(step);
      if (!chordNotes || chordNotes.length === 0) continue;
      for (const bassMidi of bassNotes) {
        const clearanceError = checkBassChordClearance(bassMidi, chordNotes);
        if (clearanceError) {
          errors.push(`${context}@step${step}: ${clearanceError}`);
        }
      }
    }
  }
}

function checkPitchedAudioSpec(
  spec: PitchedAudioSpec,
  context: string,
  errors: string[],
  warnings: string[],
  options?: { skipLilCheck?: boolean; allowIdenticalBar2?: boolean },
): void {
  const skipLilCheck = options?.skipLilCheck ?? false;
  const bar1StepLimit = spec.bar2Events !== undefined ? 16 : spec.bars * 16;

  checkPitchedEventList(spec.events, bar1StepLimit, `${context}.events`, errors, warnings, {
    skipLilCheck,
  });

  if (spec.bar2Events !== undefined) {
    if (spec.bars < 2) {
      errors.push(`${context}: bar2Events requires bars >= 2 (got bars: ${spec.bars}).`);
    }
    checkPitchedEventList(spec.bar2Events, 16, `${context}.bar2Events`, errors, warnings, {
      skipLilCheck,
    });
    if (!options?.allowIdenticalBar2 && pitchedEventListsEqual(spec.events, spec.bar2Events)) {
      errors.push(`${context}: bar2Events must differ from events.`);
    }
  }

  if (spec.contextIntro?.type === 'drone') {
    const droneMidi = noteNameToMidi(spec.contextIntro.tonicNote);
    if (
      !Number.isFinite(droneMidi) ||
      droneMidi < DRONE_TONIC_MIDI_RANGE.min ||
      droneMidi > DRONE_TONIC_MIDI_RANGE.max
    ) {
      errors.push(
        `${context}.contextIntro: drone tonicNote "${spec.contextIntro.tonicNote}" must fall in C3..B3 (MIDI ${DRONE_TONIC_MIDI_RANGE.min}..${DRONE_TONIC_MIDI_RANGE.max}).`,
      );
    }
  } else if (spec.contextIntro?.type === 'cadence') {
    const keysBounds = VOICE_REGISTER_BOUNDS.keys;
    for (let c = 0; c < spec.contextIntro.chords.length; c += 1) {
      const chord = spec.contextIntro.chords[c]!;
      const midiNotes: number[] = [];
      const seen = new Set<number>();
      for (const note of chord) {
        const midi = noteNameToMidi(note);
        if (!Number.isFinite(midi) || midi < keysBounds.min || midi > keysBounds.max) {
          errors.push(
            `${context}.contextIntro.chords[${c}]: note "${note}" must fall in keys register MIDI ${keysBounds.min}..${keysBounds.max}.`,
          );
          continue;
        }
        if (seen.has(midi)) {
          errors.push(
            `${context}.contextIntro.chords[${c}]: duplicate MIDI pitch "${note}" (${midi}).`,
          );
          continue;
        }
        seen.add(midi);
        midiNotes.push(midi);
      }
      if (!skipLilCheck && midiNotes.length >= 2) {
        const lil = checkPlompLeveltLils(midiNotes);
        for (const msg of lil.errors) {
          errors.push(`${context}.contextIntro.chords[${c}]: ${msg}`);
        }
        for (const msg of lil.warnings) {
          warnings.push(`${context}.contextIntro.chords[${c}]: ${msg}`);
        }
      }
    }
  }

  if (spec.drums) {
    checkSimultaneousOpenAndClosedHat(spec.drums, `${context}.drums`, errors);
    checkGhostMasking(spec.drums, `${context}.drums`, warnings);
  }
  if (spec.bar2Drums) {
    if (spec.bars < 2) {
      errors.push(`${context}: bar2Drums requires bars >= 2 (got bars: ${spec.bars}).`);
    }
    checkSimultaneousOpenAndClosedHat(spec.bar2Drums, `${context}.bar2Drums`, errors);
    checkGhostMasking(spec.bar2Drums, `${context}.bar2Drums`, warnings);
    if (spec.drums) {
      const activeUnion = new Set<DrumTrackName>([
        ...definedTrackKeys(spec.drums),
        ...definedTrackKeys(spec.bar2Drums),
      ]);
      if (activeUnion.size > MAX_ACTIVE_TRACKS) {
        errors.push(
          `${context}: union of drum tracks across drums and bar2Drums exceeds ${MAX_ACTIVE_TRACKS} active tracks.`,
        );
      }
    }
  }
}

function checkKeyboardPreviewSanity(
  preview: KeyboardPreview,
  context: string,
  errors: string[],
): void {
  const baseMidi = (preview.baseOctave + 1) * 12;
  const maxMidi = baseMidi + (preview.range === '1oct' ? 11 : 23);
  const seen = new Set<number>();

  for (const note of preview.highlightedNotes) {
    const midi = noteNameToMidi(note);
    if (!Number.isFinite(midi) || midi < baseMidi || midi > maxMidi) {
      errors.push(
        `${context}: highlightedNote "${note}" (MIDI ${midi}) lies outside visible keyboard window ${midiToNoteName(baseMidi)}..${midiToNoteName(maxMidi)} (MIDI ${baseMidi}..${maxMidi}).`,
      );
      continue;
    }
    if (seen.has(midi)) {
      errors.push(`${context}: duplicate MIDI pitch "${note}" (${midi}) in highlightedNotes.`);
    }
    seen.add(midi);
  }

  if (preview.bassNote !== undefined) {
    const bassMidi = noteNameToMidi(preview.bassNote);
    if (!Number.isFinite(bassMidi) || bassMidi < MIN_MIDI || bassMidi > MAX_MIDI) {
      errors.push(
        `${context}: bassNote "${preview.bassNote}" must fall within MIDI ${MIN_MIDI}..${MAX_MIDI}.`,
      );
    }
  }
}

function pitchedSpecHasGhost(spec: PitchedAudioSpec): boolean {
  if (spec.events.some((ev) => ev.velocity === 'g')) return true;
  if (spec.bar2Events?.some((ev) => ev.velocity === 'g')) return true;
  if (spec.drums && drumPatternHasGhost(spec.drums)) return true;
  if (spec.bar2Drums && drumPatternHasGhost(spec.bar2Drums)) return true;
  return false;
}

function pitchedSpecHasOddStep(spec: PitchedAudioSpec): boolean {
  if (spec.events.some((ev) => ev.step % 2 === 1)) return true;
  if (spec.bar2Events?.some((ev) => ev.step % 2 === 1)) return true;
  if (spec.drums && drumPatternHasOddHit(spec.drums)) return true;
  if (spec.bar2Drums && drumPatternHasOddHit(spec.bar2Drums)) return true;
  return false;
}

function pitchedEventsPitchSignature(spec: PitchedAudioSpec): string {
  const b1 = spec.events
    .map((ev) => `${ev.voice}@${ev.step}:${ev.notes.map(noteNameToMidi).sort((a, b) => a - b).join(',')}:d${ev.durationSteps}:v${ev.velocity}`)
    .sort()
    .join('|');
  const b2 = (spec.bar2Events ?? [])
    .map((ev) => `${ev.voice}@${ev.step}:${ev.notes.map(noteNameToMidi).sort((a, b) => a - b).join(',')}:d${ev.durationSteps}:v${ev.velocity}`)
    .sort()
    .join('|');
  const intro = spec.contextIntro
    ? spec.contextIntro.type === 'drone'
      ? `drone:${noteNameToMidi(spec.contextIntro.tonicNote)}:${spec.contextIntro.includeFifth}`
      : `cad:${spec.contextIntro.chords.map((c) => c.map(noteNameToMidi).sort((a, b) => a - b).join(',')).join('/')}`
    : '';
  return `${b1}||${b2}||${intro}`;
}

function hasPitchedVelocityDifference(a: PitchedAudioSpec, b: PitchedAudioSpec): boolean {
  const collect = (spec: PitchedAudioSpec): Map<string, string> => {
    const map = new Map<string, string>();
    for (const ev of spec.events) {
      map.set(`0:${ev.step}:${ev.voice}`, ev.velocity);
    }
    for (const ev of spec.bar2Events ?? []) {
      map.set(`1:${ev.step}:${ev.voice}`, ev.velocity);
    }
    return map;
  };
  const mapA = collect(a);
  const mapB = collect(b);
  for (const [key, velA] of mapA.entries()) {
    const velB = mapB.get(key);
    if (velB !== undefined && velB !== velA) {
      return true;
    }
  }
  if (a.drums && b.drums && hasVelocityDifference(a.drums, b.drums)) return true;
  if (a.bar2Drums && b.bar2Drums && hasVelocityDifference(a.bar2Drums, b.bar2Drums)) return true;
  return false;
}

function hasPitchedBassDifference(a: PitchedAudioSpec, b: PitchedAudioSpec): boolean {
  const collectLowest = (spec: PitchedAudioSpec): Map<string, number> => {
    const map = new Map<string, number>();
    const addEvents = (bar: number, list: readonly PitchedEvent[]) => {
      for (const ev of list) {
        const minMidi = Math.min(...ev.notes.map(noteNameToMidi));
        const key = `${bar}:${ev.step}`;
        const prev = map.get(key);
        if (prev === undefined || minMidi < prev) {
          map.set(key, minMidi);
        }
      }
    };
    addEvents(0, spec.events);
    if (spec.bar2Events) addEvents(1, spec.bar2Events);
    return map;
  };
  const mapA = collectLowest(a);
  const mapB = collectLowest(b);
  const keys = new Set<string>([...mapA.keys(), ...mapB.keys()]);
  for (const key of keys) {
    if (mapA.get(key) !== mapB.get(key)) {
      return true;
    }
  }
  return false;
}

function hasPitchedSpaceDifference(a: PitchedAudioSpec, b: PitchedAudioSpec): boolean {
  const metrics = (spec: PitchedAudioSpec): { onsets: number; totalDur: number } => {
    const all = [...spec.events, ...(spec.bar2Events ?? [])];
    return {
      onsets: all.length,
      totalDur: all.reduce((sum, ev) => sum + ev.durationSteps, 0),
    };
  };
  const mA = metrics(a);
  const mB = metrics(b);
  return mA.onsets !== mB.onsets || mA.totalDur !== mB.totalDur;
}

function pitchedSpecHasLilOrClearanceIssue(spec: PitchedAudioSpec): boolean {
  const tempErrors: string[] = [];
  const tempWarnings: string[] = [];
  checkPitchedEventList(
    spec.events,
    spec.bar2Events ? 16 : spec.bars * 16,
    'tmp',
    tempErrors,
    tempWarnings,
    { skipLilCheck: false },
  );
  if (spec.bar2Events) {
    checkPitchedEventList(spec.bar2Events, 16, 'tmp2', tempErrors, tempWarnings, {
      skipLilCheck: false,
    });
  }
  return tempErrors.some((e) => e.includes('lower interval limit') || e.includes('below lowest chord tone'));
}

function shortestSignedSemitoneOffset(fromTonic: KeyContext['tonic'], toTonic: KeyContext['tonic']): number {
  const fromPc = pitchClassToSemitone(fromTonic);
  const toPc = pitchClassToSemitone(toTonic);
  const raw = ((toPc - fromPc) % 12 + 12) % 12;
  return raw > 6 ? raw - 12 : raw;
}

function checkPitchedVariationSanity(
  specOrClips: readonly { spec: PitchedAudioSpec; label: string }[],
  preview: KeyboardPreview | undefined,
  variation: VariationRange,
  skipLilCheck: boolean,
  context: string,
  errors: string[],
): void {
  const baseKey =
    specOrClips.find((entry) => entry.spec.keyContext)?.spec.keyContext ?? preview?.keyContext;

  const offsets: number[] = [];
  if (variation.transposeSemitones) {
    const [min, max] = variation.transposeSemitones;
    if (min < TRANSPOSE_MIN_SEMITONES || max > TRANSPOSE_MAX_SEMITONES) {
      errors.push(
        `${context}: variation.transposeSemitones [${min}, ${max}] must stay within [${TRANSPOSE_MIN_SEMITONES}, +${TRANSPOSE_MAX_SEMITONES}].`,
      );
      return;
    }
    for (let s = min; s <= max; s += 1) {
      offsets.push(s);
    }
  }
  if (variation.keys) {
    if (!baseKey) {
      errors.push(
        `${context}: variation.keys requires keyContext on the pitched audio spec or keyboardPreview.`,
      );
      return;
    }
    for (const targetKey of variation.keys) {
      const signed = shortestSignedSemitoneOffset(baseKey.tonic, targetKey);
      if (signed < TRANSPOSE_MIN_SEMITONES || signed > TRANSPOSE_MAX_SEMITONES) {
        errors.push(
          `${context}: variation.keys entry "${targetKey}" transposes ${signed} semitones from "${baseKey.tonic}", outside [${TRANSPOSE_MIN_SEMITONES}, +${TRANSPOSE_MAX_SEMITONES}].`,
        );
        continue;
      }
      offsets.push(signed);
    }
  }

  for (const offset of [...new Set(offsets)]) {
    if (offset === 0) continue;
    for (const { spec, label } of specOrClips) {
      const simErrors: string[] = [];
      const simWarnings: string[] = [];
      const shiftEvent = (ev: PitchedEvent): PitchedEvent | null => {
        const shiftedNotes: string[] = [];
        for (const n of ev.notes) {
          const t = transposeNoteName(n, offset, spec.keyContext);
          if (!t) {
            simErrors.push(`note "${n}" shifted by ${offset} exits MIDI ${MIN_MIDI}..${MAX_MIDI}.`);
            return null;
          }
          shiftedNotes.push(t);
        }
        return { ...ev, notes: shiftedNotes };
      };

      const shiftedEvents = spec.events.map(shiftEvent).filter((e): e is PitchedEvent => e !== null);
      const shiftedBar2 = spec.bar2Events
        ? spec.bar2Events.map(shiftEvent).filter((e): e is PitchedEvent => e !== null)
        : undefined;

      if (simErrors.length === 0) {
        checkPitchedEventList(
          shiftedEvents,
          shiftedBar2 ? 16 : spec.bars * 16,
          `${label}@${offset >= 0 ? `+${offset}` : offset}`,
          simErrors,
          simWarnings,
          { skipLilCheck },
        );
        if (shiftedBar2) {
          checkPitchedEventList(
            shiftedBar2,
            16,
            `${label}.bar2@${offset >= 0 ? `+${offset}` : offset}`,
            simErrors,
            simWarnings,
            { skipLilCheck },
          );
        }
      }

      if (spec.contextIntro?.type === 'drone') {
        const shiftedDrone = noteNameToMidi(spec.contextIntro.tonicNote) + offset;
        if (shiftedDrone < DRONE_TONIC_MIDI_RANGE.min || shiftedDrone > DRONE_TONIC_MIDI_RANGE.max) {
          simErrors.push(
            `${label}: drone tonicNote "${spec.contextIntro.tonicNote}" shifted by ${offset} exits C3..B3 (${DRONE_TONIC_MIDI_RANGE.min}..${DRONE_TONIC_MIDI_RANGE.max}).`,
          );
        }
      } else if (spec.contextIntro?.type === 'cadence') {
        const keysBounds = VOICE_REGISTER_BOUNDS.keys;
        for (const chord of spec.contextIntro.chords) {
          const shiftedChord = chord.map((n) => noteNameToMidi(n) + offset);
          for (const m of shiftedChord) {
            if (m < keysBounds.min || m > keysBounds.max) {
              simErrors.push(`${label}: cadence chord note MIDI ${m} exits keys register ${keysBounds.min}..${keysBounds.max}.`);
            }
          }
          if (!skipLilCheck && shiftedChord.length >= 2) {
            const lil = checkPlompLeveltLils(shiftedChord);
            simErrors.push(...lil.errors);
          }
        }
      }

      for (const msg of simErrors) {
        errors.push(`${context}: invalid transposition (${offset >= 0 ? `+${offset}` : offset} st): ${msg}`);
      }
    }

    if (preview) {
      const baseMidi = (preview.baseOctave + 1) * 12;
      const maxMidi = baseMidi + (preview.range === '1oct' ? 11 : 23);
      for (const note of preview.highlightedNotes) {
        const shifted = noteNameToMidi(note) + offset;
        if (shifted < baseMidi || shifted > maxMidi) {
          errors.push(
            `${context}: invalid transposition (${offset >= 0 ? `+${offset}` : offset} st): keyboardPreview note "${note}" shifts outside visible window ${midiToNoteName(baseMidi)}..${midiToNoteName(maxMidi)}.`,
          );
        }
      }
      if (preview.bassNote !== undefined) {
        const shiftedBass = noteNameToMidi(preview.bassNote) + offset;
        if (shiftedBass < MIN_MIDI || shiftedBass > MAX_MIDI) {
          errors.push(
            `${context}: invalid transposition (${offset >= 0 ? `+${offset}` : offset} st): keyboardPreview bassNote "${preview.bassNote}" shifts outside MIDI ${MIN_MIDI}..${MAX_MIDI}.`,
          );
        }
      }
    }
  }
}

function checkHalfTimeOctaveAmbiguity(
  props: MultipleChoiceProps,
  context: string,
  warnings: string[],
): void {
  if (!props.audio || isPitchedAudioSpec(props.audio) || props.patternPreview !== undefined) return;
  const hasOddHit =
    drumPatternHasOddHit(props.audio.tracks) ||
    (props.audio.bar2Tracks !== undefined && drumPatternHasOddHit(props.audio.bar2Tracks));
  if (hasOddHit) return;

  const halfTimeBpms: number[] = [];
  const standardBpms: number[] = [];
  for (const option of props.options) {
    const bpmMatch = BPM_IN_LABEL_REGEX.exec(option.label);
    if (!bpmMatch) continue;
    const bpm = Number(bpmMatch[1]);
    if (HALF_TIME_LABEL_REGEX.test(option.label)) {
      halfTimeBpms.push(bpm);
    } else if (STANDARD_LABEL_REGEX.test(option.label)) {
      standardBpms.push(bpm);
    }
  }

  for (const halfBpm of halfTimeBpms) {
    for (const stdBpm of standardBpms) {
      if (stdBpm <= 0) continue;
      const ratio = halfBpm / stdBpm;
      if (ratio >= 1.85 && ratio <= 2.15) {
        warnings.push(
          `${context}: blind multiple_choice pits ${halfBpm} bpm half-time against ${stdBpm} bpm standard with no patternPreview and no odd-step (e/a) 16th hits; add 16th-note subdivisions or patternPreview to disambiguate octave equivalence.`,
        );
        return;
      }
    }
  }
}

function checkMultipleChoiceSanity(
  props: MultipleChoiceProps,
  tags: string[] | undefined,
  hints: string[] | undefined,
  variation: VariationRange | undefined,
  context: string,
  errors: string[],
  warnings: string[],
): void {
  const optionIds = new Set<string>();
  const optionLabels = new Set<string>();
  for (const option of props.options) {
    if (optionIds.has(option.id)) {
      errors.push(`${context}: duplicate multiple_choice option id "${option.id}".`);
    }
    optionIds.add(option.id);

    const normalizedLabel = option.label.trim().toLowerCase();
    if (optionLabels.has(normalizedLabel)) {
      errors.push(`${context}: duplicate multiple_choice option label "${option.label}".`);
    }
    optionLabels.add(normalizedLabel);

    if (VERBAL_GRID_COORD_REGEX.test(option.label)) {
      errors.push(
        `${context}: option "${option.id}" label "${option.label}" uses verbal grid coordinates; use step_sequencer_16 for 4x4 grid placement instead.`,
      );
    }

    if (VERBAL_KEY_COORD_REGEX.test(option.label)) {
      errors.push(
        `${context}: option "${option.id}" label "${option.label}" uses verbal key coordinates; use visual keyboard geometry (piano_keyboard / keyboardPreview) instead.`,
      );
    }

    if (option.diagnosticTag !== undefined && !DIAGNOSTIC_TAG_REGEX.test(option.diagnosticTag)) {
      errors.push(
        `${context}: option "${option.id}" diagnosticTag "${option.diagnosticTag}" must match ^[a-z0-9_]+$.`,
      );
    }

    if (option.id === props.correctOptionId && option.diagnosticTag !== undefined) {
      errors.push(
        `${context}: correctOptionId "${option.id}" must not carry a diagnosticTag ("${option.diagnosticTag}").`,
      );
    }

    if (option.id !== props.correctOptionId && option.diagnosticTag === undefined) {
      warnings.push(`${context}: distractor option "${option.id}" is missing a diagnosticTag.`);
    }
  }

  if (props.shuffleOptions === false) {
    warnings.push(
      `${context}: multiple_choice should keep shuffleOptions: true to prevent position memorization.`,
    );
  }

  if (!optionIds.has(props.correctOptionId)) {
    errors.push(
      `${context}: correctOptionId "${props.correctOptionId}" is not present in options.`,
    );
  }

  const skipLilCheck = tags?.includes('register_mud_demo') ?? false;

  if (props.audio) {
    if (isPitchedAudioSpec(props.audio)) {
      checkPitchedAudioSpec(props.audio, `${context}.audio`, errors, warnings, {
        skipLilCheck,
      });
      if (
        props.audio.bar2Events === undefined &&
        props.audio.bars < 2 &&
        COMPARATIVE_MC_PROMPT_REGEX.test(props.prompt)
      ) {
        warnings.push(
          `${context}: comparative multiple_choice prompt uses a single-bar pitched clip (no bar2Events); use a 2-bar contrast clip (bars: 2, bar2Events) or audio_ab_compare.`,
        );
      }
    } else {
      checkAudioSpec(props.audio, `${context}.audio`, errors, warnings);
      if (props.audio.bar2Tracks === undefined && COMPARATIVE_MC_PROMPT_REGEX.test(props.prompt)) {
        warnings.push(
          `${context}: comparative multiple_choice prompt uses a single-bar audio clip (no bar2Tracks); use a 2-bar contrast clip (bars: 2, bar2Tracks, resolveDownbeat: false) or audio_ab_compare.`,
        );
      }
      checkHalfTimeOctaveAmbiguity(props, context, warnings);
    }
  }

  if (props.keyboardPreview) {
    checkKeyboardPreviewSanity(props.keyboardPreview, `${context}.keyboardPreview`, errors);
  }

  if (props.audio && isPitchedAudioSpec(props.audio) && variation) {
    if (variation.transposeSemitones !== undefined || variation.keys !== undefined) {
      checkPitchedVariationSanity(
        [{ spec: props.audio, label: `${context}.audio` }],
        props.keyboardPreview,
        variation,
        skipLilCheck,
        context,
        errors,
      );
    }
  }

  if (props.patternPreview) {
    if (!drumPatternHasHit(props.patternPreview)) {
      errors.push(`${context}.patternPreview: pattern contains no hits (all steps are silent).`);
    }
    checkSimultaneousOpenAndClosedHat(props.patternPreview, `${context}.patternPreview`, errors);

    const previewTexts: Array<[string, string]> = [
      ['prompt', props.prompt],
      ['explanation', props.explanation],
      ...(hints ?? []).map((hint, idx): [string, string] => [`hints[${idx}]`, hint]),
      ...props.options.map((opt): [string, string] => [`options[${opt.id}].label`, opt.label]),
    ];
    for (const [field, text] of previewTexts) {
      if (GRID_4X4_REGEX.test(text) || VERBAL_GRID_COORD_REGEX.test(text)) {
        errors.push(
          `${context}: ${field} references "4x4" or verbal row/col coordinates alongside patternPreview (PatternPreview renders a 1x16 horizontal beat strip, not a 4x4 grid).`,
        );
      }
    }
  }

  if (tags?.includes('ghost_note')) {
    const hasGhost =
      (props.audio !== undefined &&
        (isPitchedAudioSpec(props.audio)
          ? pitchedSpecHasGhost(props.audio)
          : drumPatternHasGhost(props.audio.tracks) ||
            (props.audio.bar2Tracks !== undefined && drumPatternHasGhost(props.audio.bar2Tracks)))) ||
      (props.patternPreview !== undefined && drumPatternHasGhost(props.patternPreview));
    if ((props.audio !== undefined || props.patternPreview !== undefined) && !hasGhost) {
      errors.push(
        `${context}: item tagged "ghost_note" must include at least one ghost ("g") step in audio or patternPreview.`,
      );
    }
  }
}

function checkAudioAbSanity(
  props: AudioAbCompareProps,
  tags: string[] | undefined,
  variation: VariationRange | undefined,
  context: string,
  errors: string[],
  warnings: string[],
): void {
  const audioA: AudioSpec = props.clipA.audio;
  const audioB: AudioSpec = props.clipB.audio;
  const aIsPitched = isPitchedAudioSpec(audioA);
  const bIsPitched = isPitchedAudioSpec(audioB);
  const skipLilCheck =
    props.focusTag === 'register_mud' || (tags?.includes('register_mud_demo') ?? false);

  if (aIsPitched || bIsPitched) {
    if (aIsPitched) {
      checkPitchedAudioSpec(audioA, `${context}.clipA`, errors, warnings, { skipLilCheck });
    } else {
      checkAudioSpec(audioA, `${context}.clipA`, errors, warnings);
    }
    if (bIsPitched) {
      checkPitchedAudioSpec(audioB, `${context}.clipB`, errors, warnings, { skipLilCheck });
    } else {
      checkAudioSpec(audioB, `${context}.clipB`, errors, warnings);
    }

    if (aIsPitched && bIsPitched && normalizedPitchedSpecsEqual(audioA, audioB)) {
      errors.push(`${context}: audio_ab_compare clipA and clipB are identical.`);
    }

    const testsGhost = props.focusTag === 'ghost_note' || (tags?.includes('ghost_note') ?? false);
    if (testsGhost) {
      const correctAudio = props.correctChoice === 'A' ? audioA : audioB;
      const hasGhost = isPitchedAudioSpec(correctAudio)
        ? pitchedSpecHasGhost(correctAudio)
        : drumPatternHasGhost(correctAudio.tracks) ||
          (correctAudio.bar2Tracks !== undefined && drumPatternHasGhost(correctAudio.bar2Tracks));
      if (!hasGhost) {
        errors.push(
          `${context}: ghost_note comparison's correct clip (${props.correctChoice}) must contain at least one ghost ("g") step.`,
        );
      }
    }

    if (props.focusTag === 'swing') {
      const swingDelta = Math.abs(audioA.swing - audioB.swing);
      if (swingDelta === 0) {
        errors.push(`${context}: swing comparison must use different swing values for clipA and clipB.`);
      } else if (swingDelta + 1e-9 < 0.35) {
        errors.push(
          `${context}: swing comparison delta (${swingDelta.toFixed(2)}) is below 0.35 beginner JND minimum.`,
        );
      }
      for (const [sideName, sideAudio] of [
        ['clipA', audioA],
        ['clipB', audioB],
      ] as const) {
        if (sideAudio.swing > 0) {
          const hasOdd = isPitchedAudioSpec(sideAudio)
            ? pitchedSpecHasOddStep(sideAudio)
            : drumPatternHasOddHit(sideAudio.tracks) ||
              (sideAudio.bar2Tracks !== undefined && drumPatternHasOddHit(sideAudio.bar2Tracks));
          if (!hasOdd) {
            errors.push(
              `${context}.${sideName}: swing comparison clip with swing > 0 must contain at least one odd-step (e or a) hit so swing is audible.`,
            );
          }
        }
      }
      if (variation?.swing !== undefined) {
        errors.push(
          `${context}: audio_ab_compare pool item with focusTag "swing" cannot set variation.swing.`,
        );
      }
    }

    if (props.focusTag === 'tempo') {
      const bpmA = audioA.bpm;
      const bpmB = audioB.bpm;
      if (bpmA === bpmB) {
        errors.push(`${context}: tempo comparison must use different bpm values for clipA and clipB.`);
      } else {
        const ratio = Math.abs(bpmA - bpmB) / Math.min(bpmA, bpmB);
        if (ratio + 1e-9 < 0.1) {
          errors.push(
            `${context}: tempo comparison separation (${(ratio * 100).toFixed(1)}%) is below 10% beginner JND minimum (${bpmA} vs ${bpmB} bpm).`,
          );
        }
      }
      if (variation?.bpm !== undefined) {
        errors.push(
          `${context}: audio_ab_compare pool item with focusTag "tempo" cannot set variation.bpm.`,
        );
      }
    }

    if (aIsPitched && bIsPitched) {
      if (props.focusTag === 'velocity' && !hasPitchedVelocityDifference(audioA, audioB)) {
        errors.push(
          `${context}: velocity comparison must differ in velocity tokens (X/x/g) on at least one shared hit step.`,
        );
      } else if (props.focusTag === 'register_mud') {
        const aMud = pitchedSpecHasLilOrClearanceIssue(audioA);
        const bMud = pitchedSpecHasLilOrClearanceIssue(audioB);
        if (aMud === bMud) {
          errors.push(
            `${context}: register_mud comparison must contrast one LIL/bass-clearance violation clip against one clean clip.`,
          );
        }
      } else if (
        (props.focusTag === 'inversion' || props.focusTag === 'bass_movement') &&
        !hasPitchedBassDifference(audioA, audioB)
      ) {
        errors.push(
          `${context}: ${props.focusTag} comparison must differ in lowest sounding MIDI pitch on at least one step.`,
        );
      } else if (
        props.focusTag === 'melody_space' &&
        !hasPitchedSpaceDifference(audioA, audioB)
      ) {
        errors.push(
          `${context}: melody_space comparison must differ in onset count or total sounded durationSteps.`,
        );
      } else if (
        props.focusTag !== undefined &&
        [
          'tonic',
          'degree',
          'mode',
          'scale_tentpole',
          'chord_quality',
          'voice_leading',
          'extension',
          'progression',
          'chord_tone',
          'spice_note',
          'contour_cadence',
          'register_pocket',
        ].includes(props.focusTag) &&
        pitchedEventsPitchSignature(audioA) === pitchedEventsPitchSignature(audioB)
      ) {
        errors.push(
          `${context}: ${props.focusTag} comparison clips must differ in pitched events or tonal context.`,
        );
      }

      if (variation && (variation.transposeSemitones !== undefined || variation.keys !== undefined)) {
        checkPitchedVariationSanity(
          [
            { spec: audioA, label: `${context}.clipA` },
            { spec: audioB, label: `${context}.clipB` },
          ],
          undefined,
          variation,
          skipLilCheck,
          context,
          errors,
        );
      }
    }

    return;
  }

  const aDistinctResolving =
    audioA.bar2Tracks !== undefined &&
    audioA.resolveDownbeat === true &&
    !drumPatternsEqual(audioA.tracks, audioA.bar2Tracks);
  const bDistinctResolving =
    audioB.bar2Tracks !== undefined &&
    audioB.resolveDownbeat === true &&
    !drumPatternsEqual(audioB.tracks, audioB.bar2Tracks);

  checkAudioSpec(audioA, `${context}.clipA`, errors, warnings, {
    allowIdenticalBar2: audioA.resolveDownbeat === true && bDistinctResolving,
  });
  checkAudioSpec(audioB, `${context}.clipB`, errors, warnings, {
    allowIdenticalBar2: audioB.resolveDownbeat === true && aDistinctResolving,
  });

  if (normalizedAudioSpecsEqual(audioA, audioB)) {
    errors.push(`${context}: audio_ab_compare clipA and clipB are identical.`);
  }

  const testsGhost = props.focusTag === 'ghost_note' || (tags?.includes('ghost_note') ?? false);
  if (testsGhost) {
    const correctClip = props.correctChoice === 'A' ? audioA : audioB;
    const hasGhost =
      drumPatternHasGhost(correctClip.tracks) ||
      (correctClip.bar2Tracks !== undefined &&
        drumPatternHasGhost(correctClip.bar2Tracks));
    if (!hasGhost) {
      errors.push(
        `${context}: ghost_note comparison's correct clip (${props.correctChoice}) must contain at least one ghost ("g") step.`,
      );
    }
  }

  if (props.focusTag === 'swing') {
    const swingDelta = Math.abs(audioA.swing - audioB.swing);
    if (swingDelta === 0) {
      errors.push(`${context}: swing comparison must use different swing values for clipA and clipB.`);
    } else if (swingDelta + 1e-9 < 0.35) {
      errors.push(
        `${context}: swing comparison delta (${swingDelta.toFixed(2)}) is below 0.35 beginner JND minimum.`,
      );
    }
    for (const [sideName, side] of [
      ['clipA', audioA],
      ['clipB', audioB],
    ] as const) {
      if (side.swing > 0) {
        const hasOdd =
          drumPatternHasOddHit(side.tracks) ||
          (side.bar2Tracks !== undefined && drumPatternHasOddHit(side.bar2Tracks));
        if (!hasOdd) {
          errors.push(
            `${context}.${sideName}: swing comparison clip with swing > 0 must contain at least one odd-step (e or a) hit so swing is audible.`,
          );
        }
      }
    }
    if (variation?.swing !== undefined) {
      errors.push(
        `${context}: audio_ab_compare pool item with focusTag "swing" cannot set variation.swing.`,
      );
    }
  }

  if (props.focusTag === 'tempo') {
    const bpmA = audioA.bpm;
    const bpmB = audioB.bpm;
    if (bpmA === bpmB) {
      errors.push(`${context}: tempo comparison must use different bpm values for clipA and clipB.`);
    } else {
      const ratio = Math.abs(bpmA - bpmB) / Math.min(bpmA, bpmB);
      if (ratio + 1e-9 < 0.1) {
        errors.push(
          `${context}: tempo comparison separation (${(ratio * 100).toFixed(1)}%) is below 10% beginner JND minimum (${bpmA} vs ${bpmB} bpm).`,
        );
      }
    }
    if (variation?.bpm !== undefined) {
      errors.push(
        `${context}: audio_ab_compare pool item with focusTag "tempo" cannot set variation.bpm.`,
      );
    }
  }

  if (
    props.focusTag === 'velocity' &&
    !hasVelocityDifference(audioA.tracks, audioB.tracks) &&
    !(
      audioA.bar2Tracks &&
      audioB.bar2Tracks &&
      hasVelocityDifference(audioA.bar2Tracks, audioB.bar2Tracks)
    )
  ) {
    errors.push(
      `${context}: velocity comparison must differ in velocity tokens (X/x/g) on at least one shared hit step.`,
    );
  }
}

function hasOpenHatChoke(targetTracks: DrumPattern, bar1Context: DrumPattern | undefined): boolean {
  if (bar1Context) {
    const oh1 = normalizeStepPattern(bar1Context.open_hat ?? EMPTY_NORM_PATTERN);
    const oh2 = normalizeStepPattern(targetTracks.open_hat ?? EMPTY_NORM_PATTERN);
    const h1 = normalizeStepPattern(bar1Context.hat ?? EMPTY_NORM_PATTERN);
    const h2 = normalizeStepPattern(targetTracks.hat ?? EMPTY_NORM_PATTERN);
    const oh32 = oh1 + oh2;
    const h32 = h1 + h2;
    for (let i = 0; i < STEP_COUNT * 2; i += 1) {
      const ch = oh32[i];
      if (ch === 'X' || ch === 'x' || ch === 'g') {
        for (const offset of [1, 2]) {
          const next = h32[(i + offset) % (STEP_COUNT * 2)];
          if (next === 'X' || next === 'x' || next === 'g') {
            return true;
          }
        }
      }
    }
    return false;
  }

  const oh = normalizeStepPattern(targetTracks.open_hat ?? EMPTY_NORM_PATTERN);
  const hat = normalizeStepPattern(targetTracks.hat ?? EMPTY_NORM_PATTERN);
  for (let i = 0; i < STEP_COUNT; i += 1) {
    const ch = oh[i];
    if (ch === 'X' || ch === 'x' || ch === 'g') {
      for (const offset of [1, 2]) {
        const next = hat[(i + offset) % STEP_COUNT];
        if (next === 'X' || next === 'x' || next === 'g') {
          return true;
        }
      }
    }
  }
  return false;
}

function checkStepSequencer16Sanity(
  props: StepSequencer16Props,
  judge: StepSequencer16Judge,
  tags: string[] | undefined,
  context: string,
  errors: string[],
  warnings: string[],
): void {
  const targetKeys = definedTrackKeys(props.targetTracks);
  const starterKeys = definedTrackKeys(props.starterTracks);
  const bar1Keys = definedTrackKeys(props.bar1Context);

  // 1. Track-key union cap (<= 4 active tracks across target, starter, bar1Context).
  const keyUnion = new Set<DrumTrackName>([...targetKeys, ...starterKeys, ...bar1Keys]);
  if (keyUnion.size > MAX_ACTIVE_TRACKS) {
    errors.push(
      `${context}: union of tracks across targetTracks, starterTracks, and bar1Context exceeds ${MAX_ACTIVE_TRACKS} active tracks (${keyUnion.size}).`,
    );
  }

  // 8. Track-key consistency.
  const targetKeySet = new Set<DrumTrackName>(targetKeys);
  for (const key of starterKeys) {
    if (!targetKeySet.has(key)) {
      errors.push(`${context}: starterTracks key "${key}" must exist in targetTracks.`);
    }
  }
  for (const key of bar1Keys) {
    if (!targetKeySet.has(key)) {
      errors.push(`${context}: bar1Context key "${key}" must exist in targetTracks.`);
    }
  }
  if (props.bar2Starter === 'custom' && props.starterTracks === undefined) {
    errors.push(`${context}: bar2Starter "custom" requires starterTracks to be defined.`);
  }

  // 4. Locked track integrity.
  const lockedSet = new Set<DrumTrackName>();
  for (const track of props.lockedTracks) {
    if (lockedSet.has(track)) {
      errors.push(`${context}: duplicate lockedTracks entry "${track}".`);
    }
    lockedSet.add(track);
    if (!targetKeySet.has(track)) {
      errors.push(`${context}: lockedTracks entry "${track}" is missing from targetTracks.`);
      continue;
    }
    if (props.starterTracks?.[track] !== undefined) {
      const starterNorm = normalizeStepPattern(props.starterTracks[track]!);
      const targetNorm = normalizeStepPattern(props.targetTracks[track]!);
      if (starterNorm !== targetNorm) {
        errors.push(
          `${context}: locked track "${track}" in starterTracks must match targetTracks["${track}"].`,
        );
      }
    }
  }

  const editableTracks = targetKeys.filter((track) => !lockedSet.has(track));
  if (editableTracks.length === 0) {
    errors.push(`${context}: lockedTracks leaves zero editable tracks.`);
  }

  if (props.initialFocusTrack !== undefined) {
    if (!targetKeySet.has(props.initialFocusTrack)) {
      errors.push(
        `${context}: initialFocusTrack "${props.initialFocusTrack}" must exist in targetTracks.`,
      );
    } else if (lockedSet.has(props.initialFocusTrack)) {
      errors.push(
        `${context}: initialFocusTrack "${props.initialFocusTrack}" cannot be a locked track.`,
      );
    }
  }

  // 3. Non-silent target (across editable tracks) and non-silent bar1Context.
  const editableHasHit = editableTracks.some((track) => {
    const raw = props.targetTracks[track];
    return raw !== undefined && patternHasHit(raw);
  });
  if (editableTracks.length > 0 && !editableHasHit) {
    errors.push(`${context}: targetTracks contains no hits across editable tracks.`);
  }
  if (props.bar1Context && !drumPatternHasHit(props.bar1Context)) {
    errors.push(`${context}: bar1Context contains no hits (all steps are silent).`);
  }

  // 5. Non-trivial starter (never pre-solved).
  const judgeVelocity = judge.includes('velocity');
  let starterDiffers = false;
  for (const track of editableTracks) {
    const targetNorm = normalizeStepPattern(props.targetTracks[track] ?? EMPTY_NORM_PATTERN);
    let starterNorm = EMPTY_NORM_PATTERN;
    if (props.bar1Context !== undefined) {
      if (props.bar2Starter === 'copy_bar1') {
        starterNorm = normalizeStepPattern(props.bar1Context[track] ?? EMPTY_NORM_PATTERN);
      } else if (props.bar2Starter === 'custom') {
        starterNorm = normalizeStepPattern(props.starterTracks?.[track] ?? EMPTY_NORM_PATTERN);
      }
    } else {
      starterNorm = normalizeStepPattern(props.starterTracks?.[track] ?? EMPTY_NORM_PATTERN);
    }

    if (judgeVelocity) {
      if (starterNorm !== targetNorm) {
        starterDiffers = true;
        break;
      }
    } else {
      for (let i = 0; i < STEP_COUNT; i += 1) {
        const sHit = starterNorm[i] !== '.';
        const tHit = targetNorm[i] !== '.';
        if (sHit !== tHit) {
          starterDiffers = true;
          break;
        }
      }
      if (starterDiffers) break;
    }
  }
  if (editableTracks.length > 0 && !starterDiffers) {
    errors.push(`${context}: initial editable grid is already identical to targetTracks (pre-solved).`);
  }

  // 6. Velocity-judged non-triviality.
  if (judgeVelocity) {
    const tokens = new Set<string>();
    for (const track of editableTracks) {
      const norm = normalizeStepPattern(props.targetTracks[track] ?? EMPTY_NORM_PATTERN);
      for (const ch of norm) {
        if (ch !== '.') tokens.add(ch);
      }
    }
    if (tokens.size < 2) {
      errors.push(
        `${context}: velocity-judged step_sequencer_16 must include at least 2 distinct non-rest velocity tokens (X/x/g) on editable targetTracks.`,
      );
    }
  }

  // 7. 2-bar non-identity.
  if (props.bar1Context && drumPatternsEqual(props.bar1Context, props.targetTracks)) {
    errors.push(
      `${context}: 2-bar step_sequencer_16 targetTracks (Bar 2) must differ from bar1Context (Bar 1).`,
    );
  }

  // 9. Choke, simultaneous open/closed hat, ghost masking, & prompt budget checks.
  checkSimultaneousOpenAndClosedHat(props.targetTracks, `${context}.targetTracks`, errors);
  checkGhostMasking(props.targetTracks, `${context}.targetTracks`, warnings);
  if (props.bar1Context) {
    checkSimultaneousOpenAndClosedHat(props.bar1Context, `${context}.bar1Context`, errors);
    checkGhostMasking(props.bar1Context, `${context}.bar1Context`, warnings);
  }
  if (tags?.includes('open_hat_choke') && !hasOpenHatChoke(props.targetTracks, props.bar1Context)) {
    errors.push(
      `${context}: step tagged "open_hat_choke" must contain an open_hat hit followed within 1-2 steps by a closing hat hit.`,
    );
  }
  if (tags?.includes('ghost_note') && !drumPatternHasGhost(props.targetTracks)) {
    errors.push(
      `${context}: step tagged "ghost_note" must contain at least one ghost ("g") token in targetTracks.`,
    );
  }
  const promptWords = countWords(props.prompt);
  if (promptWords > MAX_MOBILE_PROMPT_WORDS) {
    warnings.push(
      `${context}: step_sequencer_16 prompt has ${promptWords} words (recommended <= ${MAX_MOBILE_PROMPT_WORDS} words for mobile).`,
    );
  }
}

function checkFeelMatcherSanity(
  props: FeelMatcherProps,
  judge: FeelMatcherJudge,
  variation: VariationRange | undefined,
  context: string,
  errors: string[],
  warnings: string[],
): void {
  // 1. Non-silent pattern, <= 4 tracks union, simultaneous open/closed hat & ghost masking.
  if (!drumPatternHasHit(props.tracks)) {
    errors.push(`${context}: feel_matcher tracks contains no hits (all steps are silent).`);
  }
  checkSimultaneousOpenAndClosedHat(props.tracks, `${context}.tracks`, errors);
  checkGhostMasking(props.tracks, `${context}.tracks`, warnings);
  if (props.bar2Tracks) {
    checkSimultaneousOpenAndClosedHat(props.bar2Tracks, `${context}.bar2Tracks`, errors);
    checkGhostMasking(props.bar2Tracks, `${context}.bar2Tracks`, warnings);
    const activeUnion = new Set<DrumTrackName>([
      ...definedTrackKeys(props.tracks),
      ...definedTrackKeys(props.bar2Tracks),
    ]);
    if (activeUnion.size > MAX_ACTIVE_TRACKS) {
      errors.push(
        `${context}: union of tracks across tracks and bar2Tracks exceeds ${MAX_ACTIVE_TRACKS} active tracks.`,
      );
    }
  }

  const judgeBpm = judge.includes('bpm');
  const judgeSwing = judge.includes('swing');

  // 2. JND-safe BPM tolerance & non-trivial start.
  if (judgeBpm) {
    const resolvedTol = props.bpmTolerance ?? Math.max(8, Math.round(props.targetBpm * 0.08));
    const minJnd = Math.max(5, Math.round(props.targetBpm * 0.06));
    if (resolvedTol < minJnd) {
      errors.push(
        `${context}: bpmTolerance (${resolvedTol}) is below beginner JND minimum (${minJnd}) for targetBpm ${props.targetBpm}.`,
      );
    }
    if (Math.abs(props.initialBpm - props.targetBpm) <= resolvedTol) {
      errors.push(
        `${context}: initialBpm (${props.initialBpm}) starts within ±${resolvedTol} tolerance of targetBpm (${props.targetBpm}).`,
      );
    }
  } else if (props.initialBpm !== props.targetBpm) {
    // 3. Locked non-judged BPM.
    errors.push(
      `${context}: bpm is not judged, so initialBpm (${props.initialBpm}) must equal targetBpm (${props.targetBpm}).`,
    );
  }

  // 4. Swing preset validity & audibility / 3. Locked non-judged swing.
  if (judgeSwing) {
    const seenPresets = new Set<string>();
    for (const preset of props.swingPresets) {
      if (seenPresets.has(preset)) {
        errors.push(`${context}: duplicate swingPresets entry "${preset}".`);
      }
      seenPresets.add(preset);
    }
    if (!seenPresets.has(props.targetSwingPreset)) {
      errors.push(
        `${context}: swingPresets must include targetSwingPreset "${props.targetSwingPreset}".`,
      );
    }
    if (!seenPresets.has(props.initialSwingPreset)) {
      errors.push(
        `${context}: swingPresets must include initialSwingPreset "${props.initialSwingPreset}".`,
      );
    }
    if (props.initialSwingPreset === props.targetSwingPreset) {
      errors.push(
        `${context}: initialSwingPreset and targetSwingPreset must differ when swing is judged.`,
      );
    }
    const hasOddHit =
      drumPatternHasOddHit(props.tracks) ||
      (props.bar2Tracks !== undefined && drumPatternHasOddHit(props.bar2Tracks));
    if (!hasOddHit) {
      errors.push(
        `${context}: swing-judged feel_matcher must contain at least one odd-step (e or a) hit so swing is audible.`,
      );
    }
  } else if (props.initialSwingPreset !== props.targetSwingPreset) {
    errors.push(
      `${context}: swing is not judged, so initialSwingPreset ("${props.initialSwingPreset}") must equal targetSwingPreset ("${props.targetSwingPreset}").`,
    );
  }

  // 5. Octave bounds.
  if (props.allowOctaveFlip) {
    const halfInBounds = Math.round(props.targetBpm / 2) >= 40;
    const doubleInBounds = Math.round(props.targetBpm * 2) <= 220;
    if (!halfInBounds && !doubleInBounds) {
      errors.push(
        `${context}: allowOctaveFlip requires targetBpm/2 >= 40 or targetBpm*2 <= 220 (got targetBpm ${props.targetBpm}).`,
      );
    }
  }

  // 6. Review-pool variation safety.
  if (variation) {
    if (judgeBpm && variation.bpm !== undefined) {
      errors.push(
        `${context}: feel_matcher pool item cannot set variation.bpm when bpm is judged.`,
      );
    }
    if (judgeSwing && variation.swing !== undefined) {
      errors.push(
        `${context}: feel_matcher pool item cannot set variation.swing when swing is judged.`,
      );
    }
  }

  const promptWords = countWords(props.prompt);
  if (promptWords > MAX_MOBILE_PROMPT_WORDS) {
    warnings.push(
      `${context}: feel_matcher prompt has ${promptWords} words (recommended <= ${MAX_MOBILE_PROMPT_WORDS} words for mobile).`,
    );
  }
}

function sortUniqueNumbers(values: readonly number[]): number[] {
  return [...new Set(values)].sort((a, b) => a - b);
}

function voiceLeadingDistance(a: readonly number[], b: readonly number[]): number {
  const sa = [...a].sort((x, y) => x - y);
  const sb = [...b].sort((x, y) => x - y);
  if (sa.length === 0 || sb.length === 0) return 0;
  if (sa.length === sb.length) {
    let sum = 0;
    for (let i = 0; i < sa.length; i += 1) {
      sum += Math.abs(sa[i]! - sb[i]!);
    }
    return sum;
  }
  let sum = 0;
  for (const x of sb) {
    let best = Number.POSITIVE_INFINITY;
    for (const y of sa) best = Math.min(best, Math.abs(x - y));
    sum += best;
  }
  for (const y of sa) {
    let best = Number.POSITIVE_INFINITY;
    for (const x of sb) best = Math.min(best, Math.abs(y - x));
    sum += best;
  }
  return sum;
}

function checkMinimalMotionUniqueness(
  prevMidi: readonly number[],
  targetMidi: readonly number[],
  lockedMidi: readonly number[],
  baseMidi: number,
  maxMidi: number,
  context: string,
  errors: string[],
): void {
  const sortedTarget = [...targetMidi].sort((a, b) => a - b);
  const targetDist = voiceLeadingDistance(prevMidi, sortedTarget);
  const pcCounts = new Map<number, number>();
  for (const m of sortedTarget) {
    const pc = midiToPitchClass(m);
    pcCounts.set(pc, (pcCounts.get(pc) ?? 0) + 1);
  }
  const pcGroups: Array<{ pool: number[]; count: number }> = [];
  for (const [pc, count] of pcCounts.entries()) {
    const pool: number[] = [];
    for (let m = baseMidi; m <= maxMidi; m += 1) {
      if (midiToPitchClass(m) === pc) pool.push(m);
    }
    pcGroups.push({ pool, count });
  }

  const choose = (pool: readonly number[], k: number, start = 0): number[][] => {
    if (k === 0) return [[]];
    const out: number[][] = [];
    for (let i = start; i <= pool.length - k; i += 1) {
      for (const rest of choose(pool, k - 1, i + 1)) {
        out.push([pool[i]!, ...rest]);
      }
    }
    return out;
  };

  const lockedSet = new Set(lockedMidi);
  const candidates: number[][] = [];
  const build = (groupIdx: number, acc: number[]): void => {
    if (groupIdx === pcGroups.length) {
      if (acc.length !== sortedTarget.length) return;
      for (const lm of lockedSet) {
        if (!acc.includes(lm)) return;
      }
      candidates.push([...acc].sort((a, b) => a - b));
      return;
    }
    const group = pcGroups[groupIdx]!;
    for (const pick of choose(group.pool, group.count)) {
      build(groupIdx + 1, [...acc, ...pick]);
    }
  };
  build(0, []);

  for (const cand of candidates) {
    const isSameAsTarget =
      cand.length === sortedTarget.length && cand.every((m, i) => m === sortedTarget[i]);
    if (isSameAsTarget) continue;
    const dist = voiceLeadingDistance(prevMidi, cand);
    if (dist <= targetDist) {
      const targetLabel = sortedTarget.map((m) => midiToNoteName(m)).join('-');
      const candLabel = cand.map((m) => midiToNoteName(m)).join('-');
      errors.push(
        `${context}: previousVoicing minimal-motion target (${targetLabel}, ${targetDist} st) is not uniquely minimal; competing voicing (${candLabel}) has ${dist} st motion.`,
      );
      return;
    }
  }
}

function matchesKeyboardNotes(
  userMidi: readonly number[],
  targetMidi: readonly number[],
  matchMode: PianoKeyboardProps['matchMode'],
  selectionMode: PianoKeyboardProps['selectionMode'],
): boolean {
  if (userMidi.length === 0) return false;
  const sortedUser = sortUniqueNumbers(userMidi);
  const sortedTarget = sortUniqueNumbers(targetMidi);
  if (matchMode === 'exact_midi') {
    return (
      sortedUser.length === sortedTarget.length &&
      sortedUser.every((m, i) => m === sortedTarget[i])
    );
  }
  const userPcs = sortUniqueNumbers(sortedUser.map(midiToPitchClass));
  const targetPcs = sortUniqueNumbers(sortedTarget.map(midiToPitchClass));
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

function parseUniqueMidiInWindow(
  notes: readonly string[],
  baseMidi: number,
  maxMidi: number,
  fieldLabel: string,
  context: string,
  errors: string[],
): number[] {
  const seen = new Set<number>();
  const out: number[] = [];
  for (const note of notes) {
    const midi = noteNameToMidi(note);
    if (!Number.isFinite(midi) || midi < baseMidi || midi > maxMidi) {
      errors.push(
        `${context}.${fieldLabel}: note "${note}" (MIDI ${midi}) lies outside visible keyboard window ${midiToNoteName(baseMidi)}..${midiToNoteName(maxMidi)} (MIDI ${baseMidi}..${maxMidi}).`,
      );
      continue;
    }
    if (seen.has(midi)) {
      errors.push(`${context}.${fieldLabel}: duplicate MIDI pitch "${note}" (${midi}).`);
      continue;
    }
    seen.add(midi);
    out.push(midi);
  }
  return out;
}

function checkPianoKeyboardSanity(
  props: PianoKeyboardProps,
  tags: string[] | undefined,
  variation: VariationRange | undefined,
  context: string,
  errors: string[],
  warnings: string[],
): void {
  const baseMidi = (props.baseOctave + 1) * 12;
  const maxMidi = baseMidi + (props.range === '1oct' ? 11 : 23);
  const skipLilCheck = tags?.includes('register_mud_demo') ?? false;

  // 1. Visible keyboard window & duplicate MIDI checks.
  const targetMidi = parseUniqueMidiInWindow(
    props.targetNotes,
    baseMidi,
    maxMidi,
    'targetNotes',
    context,
    errors,
  );
  const starterMidi = parseUniqueMidiInWindow(
    props.starterNotes,
    baseMidi,
    maxMidi,
    'starterNotes',
    context,
    errors,
  );
  const lockedMidi = parseUniqueMidiInWindow(
    props.lockedNotes,
    baseMidi,
    maxMidi,
    'lockedNotes',
    context,
    errors,
  );
  const prevMidi = props.previousVoicing
    ? parseUniqueMidiInWindow(
        props.previousVoicing,
        baseMidi,
        maxMidi,
        'previousVoicing',
        context,
        errors,
      )
    : undefined;

  // 2. Mode, cardinality & non-pre-solved checks.
  if (props.selectionMode === 'single_note') {
    if (props.targetNotes.length !== 1) {
      errors.push(
        `${context}: single_note mode requires targetNotes.length === 1 (got ${props.targetNotes.length}).`,
      );
    }
    if (props.lockedNotes.length > 0) {
      errors.push(`${context}: single_note mode cannot define lockedNotes.`);
    }
    if (props.previousVoicing !== undefined) {
      errors.push(`${context}: single_note mode cannot define previousVoicing.`);
    }
    if (props.playPreviousThenMine) {
      errors.push(`${context}: single_note mode cannot set playPreviousThenMine: true.`);
    }
    if (props.matchMode === 'pitch_class_with_bass') {
      errors.push(`${context}: single_note mode cannot use matchMode "pitch_class_with_bass".`);
    }
  }

  if (props.playPreviousThenMine && props.previousVoicing === undefined) {
    errors.push(`${context}: playPreviousThenMine: true requires previousVoicing to be defined.`);
  }

  if (props.maxSelected !== undefined && props.maxSelected < props.targetNotes.length) {
    errors.push(
      `${context}: maxSelected (${props.maxSelected}) must be >= targetNotes.length (${props.targetNotes.length}).`,
    );
  }

  const starterSet = new Set(starterMidi);
  const targetSet = new Set(targetMidi);
  const targetPcSet = new Set(targetMidi.map(midiToPitchClass));
  for (const lm of lockedMidi) {
    if (starterSet.has(lm)) {
      errors.push(
        `${context}: lockedNotes pitch ${midiToNoteName(lm)} must be disjoint from starterNotes.`,
      );
    }
    const inTarget =
      props.matchMode === 'exact_midi'
        ? targetSet.has(lm)
        : targetPcSet.has(midiToPitchClass(lm));
    if (!inTarget) {
      errors.push(
        `${context}: lockedNotes pitch ${midiToNoteName(lm)} is not part of targetNotes under matchMode "${props.matchMode}".`,
      );
    }
  }
  if (lockedMidi.length > 0 && lockedMidi.length >= targetMidi.length && targetMidi.length > 0) {
    errors.push(
      `${context}: lockedNotes must be a strict subset of targetNotes (leaves no keys to solve).`,
    );
  }

  const initialMidi = sortUniqueNumbers([...lockedMidi, ...starterMidi]);
  if (
    targetMidi.length > 0 &&
    initialMidi.length > 0 &&
    matchesKeyboardNotes(initialMidi, targetMidi, props.matchMode, props.selectionMode)
  ) {
    errors.push(
      `${context}: initial active set (lockedNotes ∪ starterNotes) already satisfies targetNotes (pre-solved).`,
    );
  }

  // 3. Locked bass register, Plomp-Levelt LILs & bass-chord clearance.
  let bassMidi: number | undefined;
  if (props.lockedBassNote !== undefined) {
    const parsedBass = noteNameToMidi(props.lockedBassNote);
    const bassBounds = VOICE_REGISTER_BOUNDS.bass;
    if (!Number.isFinite(parsedBass) || parsedBass < bassBounds.min || parsedBass > bassBounds.max) {
      errors.push(
        `${context}.lockedBassNote: "${props.lockedBassNote}" (MIDI ${parsedBass}) is outside bass register ${bassBounds.min}..${bassBounds.max}.`,
      );
    } else {
      bassMidi = parsedBass;
      if (bassBounds.warnBelow !== undefined && parsedBass < bassBounds.warnBelow) {
        warnings.push(
          `${context}.lockedBassNote: "${props.lockedBassNote}" (MIDI ${parsedBass}) lies below preferred bass floor MIDI ${bassBounds.warnBelow}.`,
        );
      }
      if (!skipLilCheck) {
        const targetClearance = checkBassChordClearance(parsedBass, targetMidi);
        if (targetClearance) {
          errors.push(`${context}: ${targetClearance}`);
        }
        if (prevMidi && prevMidi.length > 0) {
          const prevClearance = checkBassChordClearance(parsedBass, prevMidi);
          if (prevClearance) {
            errors.push(`${context}.previousVoicing: ${prevClearance}`);
          }
        }
      }
    }
  }

  if (!skipLilCheck) {
    if (
      props.selectionMode === 'pitch_set' &&
      props.playbackStyle !== 'arpeggio' &&
      targetMidi.length >= 2
    ) {
      const lil = checkPlompLeveltLils(targetMidi);
      for (const msg of lil.errors) errors.push(`${context}.targetNotes: ${msg}`);
      for (const msg of lil.warnings) warnings.push(`${context}.targetNotes: ${msg}`);
    }
    if (prevMidi && prevMidi.length >= 2) {
      const lil = checkPlompLeveltLils(prevMidi);
      for (const msg of lil.errors) errors.push(`${context}.previousVoicing: ${msg}`);
      for (const msg of lil.warnings) warnings.push(`${context}.previousVoicing: ${msg}`);
    }
  }

  // 4. Backing context checks.
  if (props.backingContext.type === 'drone') {
    const droneMidi = noteNameToMidi(props.backingContext.tonicNote);
    if (
      !Number.isFinite(droneMidi) ||
      droneMidi < DRONE_TONIC_MIDI_RANGE.min ||
      droneMidi > DRONE_TONIC_MIDI_RANGE.max
    ) {
      errors.push(
        `${context}.backingContext: drone tonicNote "${props.backingContext.tonicNote}" must fall in C3..B3 (MIDI ${DRONE_TONIC_MIDI_RANGE.min}..${DRONE_TONIC_MIDI_RANGE.max}).`,
      );
    }
  } else if (props.backingContext.type === 'cadence') {
    const keysBounds = VOICE_REGISTER_BOUNDS.keys;
    for (let c = 0; c < props.backingContext.chords.length; c += 1) {
      const chord = props.backingContext.chords[c]!;
      const midiNotes: number[] = [];
      const seen = new Set<number>();
      for (const note of chord) {
        const midi = noteNameToMidi(note);
        if (!Number.isFinite(midi) || midi < keysBounds.min || midi > keysBounds.max) {
          errors.push(
            `${context}.backingContext.chords[${c}]: note "${note}" must fall in keys register MIDI ${keysBounds.min}..${keysBounds.max}.`,
          );
          continue;
        }
        if (seen.has(midi)) {
          errors.push(`${context}.backingContext.chords[${c}]: duplicate MIDI pitch "${note}" (${midi}).`);
          continue;
        }
        seen.add(midi);
        midiNotes.push(midi);
      }
      if (!skipLilCheck && midiNotes.length >= 2) {
        const lil = checkPlompLeveltLils(midiNotes);
        for (const msg of lil.errors) errors.push(`${context}.backingContext.chords[${c}]: ${msg}`);
        for (const msg of lil.warnings) warnings.push(`${context}.backingContext.chords[${c}]: ${msg}`);
      }
    }
  } else if (props.backingContext.type === 'groove') {
    checkPitchedEventList(
      props.backingContext.events,
      props.backingContext.bars * 16,
      `${context}.backingContext.groove.events`,
      errors,
      warnings,
      { skipLilCheck },
    );
    if (props.backingContext.drums) {
      checkSimultaneousOpenAndClosedHat(
        props.backingContext.drums,
        `${context}.backingContext.groove.drums`,
        errors,
      );
      checkGhostMasking(
        props.backingContext.drums,
        `${context}.backingContext.groove.drums`,
        warnings,
      );
    }
  }

  // 5. previousVoicing minimal-motion uniqueness check.
  if (
    prevMidi &&
    prevMidi.length > 0 &&
    targetMidi.length > 0 &&
    props.matchMode === 'exact_midi'
  ) {
    checkMinimalMotionUniqueness(prevMidi, targetMidi, lockedMidi, baseMidi, maxMidi, context, errors);
  }

  // 6. Tonal-context framing guard for single-note ear probes.
  if (
    props.selectionMode === 'single_note' &&
    props.allowPlayTarget &&
    props.backingContext.type === 'none'
  ) {
    errors.push(
      `${context}: single_note ear probe with allowPlayTarget: true requires backingContext.type !== "none" (drone, cadence, or groove).`,
    );
  }

  // 7. Review-pool transposition & visualLandmarkDrill safety.
  if (variation) {
    const requestsTransposition =
      variation.keys !== undefined ||
      variation.transposeSemitones !== undefined ||
      variation.octaveShift !== undefined;
    if (requestsTransposition && (props.visualLandmarkDrill || !props.allowPlayTarget)) {
      errors.push(
        `${context}: visualLandmarkDrill/silent geometry piano_keyboard items cannot set variation.keys, variation.transposeSemitones, or variation.octaveShift.`,
      );
    } else if (requestsTransposition) {
      const baseOffsets: number[] = [];
      if (variation.transposeSemitones) {
        const [min, max] = variation.transposeSemitones;
        if (min < TRANSPOSE_MIN_SEMITONES || max > TRANSPOSE_MAX_SEMITONES) {
          errors.push(
            `${context}: variation.transposeSemitones [${min}, ${max}] must stay within [${TRANSPOSE_MIN_SEMITONES}, +${TRANSPOSE_MAX_SEMITONES}].`,
          );
        } else {
          for (let s = min; s <= max; s += 1) baseOffsets.push(s);
        }
      }
      if (variation.keys) {
        for (const targetKey of variation.keys) {
          const signed = shortestSignedSemitoneOffset(props.keyContext.tonic, targetKey);
          if (signed < TRANSPOSE_MIN_SEMITONES || signed > TRANSPOSE_MAX_SEMITONES) {
            errors.push(
              `${context}: variation.keys entry "${targetKey}" transposes ${signed} semitones from "${props.keyContext.tonic}", outside [${TRANSPOSE_MIN_SEMITONES}, +${TRANSPOSE_MAX_SEMITONES}].`,
            );
            continue;
          }
          baseOffsets.push(signed);
        }
      }

      const uniqueBase = baseOffsets.length > 0 ? [...new Set(baseOffsets)] : [0];
      const simOffsets = new Set<number>(uniqueBase);
      if (variation.octaveShift?.includes(1)) {
        for (const s of uniqueBase) simOffsets.add(s + 12);
      }

      for (const offset of simOffsets) {
        if (offset === 0) continue;
        const offsetLabel = offset >= 0 ? `+${offset}` : `${offset}`;
        const checkShiftedWindow = (list: readonly number[], fieldLabel: string): number[] => {
          const out: number[] = [];
          for (const m of list) {
            const shifted = m + offset;
            if (shifted < MIN_MIDI || shifted > MAX_MIDI || shifted < baseMidi || shifted > maxMidi) {
              errors.push(
                `${context}: invalid transposition (${offsetLabel} st): ${fieldLabel} note ${midiToNoteName(m)} shifts outside visible window ${midiToNoteName(baseMidi)}..${midiToNoteName(maxMidi)}.`,
              );
            } else {
              out.push(shifted);
            }
          }
          return out;
        };

        const sTarget = checkShiftedWindow(targetMidi, 'targetNotes');
        checkShiftedWindow(starterMidi, 'starterNotes');
        const sLocked = checkShiftedWindow(lockedMidi, 'lockedNotes');
        const sPrev = prevMidi ? checkShiftedWindow(prevMidi, 'previousVoicing') : undefined;

        if (bassMidi !== undefined) {
          const sBass = bassMidi + offset;
          const bassBounds = VOICE_REGISTER_BOUNDS.bass;
          if (sBass < bassBounds.min || sBass > bassBounds.max) {
            errors.push(
              `${context}: invalid transposition (${offsetLabel} st): lockedBassNote shifts outside bass register ${bassBounds.min}..${bassBounds.max}.`,
            );
          } else if (!skipLilCheck) {
            const targetClr = checkBassChordClearance(sBass, sTarget);
            if (targetClr) {
              errors.push(`${context}: invalid transposition (${offsetLabel} st): ${targetClr}`);
            }
            if (sPrev && sPrev.length > 0) {
              const prevClr = checkBassChordClearance(sBass, sPrev);
              if (prevClr) {
                errors.push(`${context}: invalid transposition (${offsetLabel} st): previousVoicing ${prevClr}`);
              }
            }
          }
        }

        if (!skipLilCheck) {
          if (
            props.selectionMode === 'pitch_set' &&
            props.playbackStyle !== 'arpeggio' &&
            sTarget.length >= 2
          ) {
            const lil = checkPlompLeveltLils(sTarget);
            for (const msg of lil.errors) {
              errors.push(`${context}: invalid transposition (${offsetLabel} st): targetNotes ${msg}`);
            }
          }
          if (sPrev && sPrev.length >= 2) {
            const lil = checkPlompLeveltLils(sPrev);
            for (const msg of lil.errors) {
              errors.push(`${context}: invalid transposition (${offsetLabel} st): previousVoicing ${msg}`);
            }
          }
        }

        if (props.backingContext.type === 'drone') {
          const sDrone = noteNameToMidi(props.backingContext.tonicNote) + offset;
          if (sDrone < DRONE_TONIC_MIDI_RANGE.min || sDrone > DRONE_TONIC_MIDI_RANGE.max) {
            errors.push(
              `${context}: invalid transposition (${offsetLabel} st): drone tonicNote shifts outside C3..B3 (${DRONE_TONIC_MIDI_RANGE.min}..${DRONE_TONIC_MIDI_RANGE.max}).`,
            );
          }
        } else if (props.backingContext.type === 'cadence') {
          const keysBounds = VOICE_REGISTER_BOUNDS.keys;
          for (const chord of props.backingContext.chords) {
            const sChord = chord.map((n) => noteNameToMidi(n) + offset);
            for (const m of sChord) {
              if (m < keysBounds.min || m > keysBounds.max) {
                errors.push(
                  `${context}: invalid transposition (${offsetLabel} st): cadence chord note MIDI ${m} exits keys register ${keysBounds.min}..${keysBounds.max}.`,
                );
              }
            }
            if (!skipLilCheck && sChord.length >= 2) {
              const lil = checkPlompLeveltLils(sChord);
              for (const msg of lil.errors) {
                errors.push(`${context}: invalid transposition (${offsetLabel} st): cadence ${msg}`);
              }
            }
          }
        } else if (props.backingContext.type === 'groove') {
          const simErrors: string[] = [];
          const simWarnings: string[] = [];
          const shiftedEvents: PitchedEvent[] = [];
          for (const ev of props.backingContext.events) {
            const shiftedNotes: string[] = [];
            for (const n of ev.notes) {
              const t = transposeNoteName(n, offset, props.keyContext);
              if (!t) {
                simErrors.push(`note "${n}" shifts outside MIDI ${MIN_MIDI}..${MAX_MIDI}.`);
                break;
              }
              shiftedNotes.push(t);
            }
            if (shiftedNotes.length === ev.notes.length) {
              shiftedEvents.push({ ...ev, notes: shiftedNotes });
            }
          }
          if (simErrors.length === 0) {
            checkPitchedEventList(
              shiftedEvents,
              props.backingContext.bars * 16,
              `groove@${offsetLabel}`,
              simErrors,
              simWarnings,
              { skipLilCheck },
            );
          }
          for (const msg of simErrors) {
            errors.push(`${context}: invalid transposition (${offsetLabel} st): ${msg}`);
          }
        }

        if (
          sPrev &&
          sPrev.length === prevMidi?.length &&
          sTarget.length === targetMidi.length &&
          props.matchMode === 'exact_midi'
        ) {
          checkMinimalMotionUniqueness(
            sPrev,
            sTarget,
            sLocked,
            baseMidi,
            maxMidi,
            `${context}@${offsetLabel}`,
            errors,
          );
        }
      }
    }
  }

  // 8. Prompt word budget.
  const promptWords = countWords(props.prompt);
  if (promptWords > MAX_MOBILE_PROMPT_WORDS) {
    warnings.push(
      `${context}: piano_keyboard prompt has ${promptWords} words (recommended <= ${MAX_MOBILE_PROMPT_WORDS} words for mobile).`,
    );
  }
}

function checkStepSanity(
  step: Step | ReviewPoolItem,
  context: string,
  errors: string[],
  warnings: string[],
): void {
  switch (step.blockType) {
    case 'markdown_callout':
      if (step.props.audioPreview) {
        if (isPitchedAudioSpec(step.props.audioPreview)) {
          checkPitchedAudioSpec(
            step.props.audioPreview,
            `${context}.audioPreview`,
            errors,
            warnings,
            { skipLilCheck: step.tags?.includes('register_mud_demo') ?? false },
          );
        } else {
          checkAudioSpec(step.props.audioPreview, `${context}.audioPreview`, errors, warnings);
        }
      }
      if (step.props.keyboardPreview) {
        checkKeyboardPreviewSanity(
          step.props.keyboardPreview,
          `${context}.keyboardPreview`,
          errors,
        );
      }
      break;
    case 'multiple_choice':
      checkMultipleChoiceSanity(
        step.props,
        step.tags,
        step.hints,
        'variation' in step ? step.variation : undefined,
        context,
        errors,
        warnings,
      );
      break;
    case 'audio_ab_compare':
      checkAudioAbSanity(
        step.props,
        step.tags,
        'variation' in step ? step.variation : undefined,
        context,
        errors,
        warnings,
      );
      break;
    case 'step_sequencer_16':
      checkStepSequencer16Sanity(step.props, step.judge, step.tags, context, errors, warnings);
      break;
    case 'feel_matcher':
      checkFeelMatcherSanity(
        step.props,
        step.judge,
        'variation' in step ? step.variation : undefined,
        context,
        errors,
        warnings,
      );
      break;
    case 'piano_keyboard':
      checkPianoKeyboardSanity(
        step.props,
        step.tags,
        'variation' in step ? step.variation : undefined,
        context,
        errors,
        warnings,
      );
      break;
  }
}

function checkLessonPacing(
  steps: Step[],
  label: string,
  errors: string[],
  warnings: string[],
): void {
  let runType: Step['blockType'] | undefined;
  let runLength = 0;

  const flushRun = (endIdx: number): void => {
    if (runType === undefined || runType === 'markdown_callout') return;
    const limit = runType === 'audio_ab_compare' ? 3 : 2;
    if (runLength > limit) {
      warnings.push(
        `${label}: ${runLength} consecutive "${runType}" steps ending at "${steps[endIdx]!.id}" exceeds recommended limit of ${limit}.`,
      );
    }
  };

  for (let i = 0; i < steps.length; i += 1) {
    const step = steps[i]!;
    if (i > 0 && steps[i - 1]!.blockType === 'markdown_callout' && step.blockType === 'markdown_callout') {
      errors.push(
        `${label}: consecutive markdown_callout steps ("${steps[i - 1]!.id}" -> "${step.id}") are not allowed.`,
      );
    }
    if (step.blockType === runType) {
      runLength += 1;
    } else {
      flushRun(i - 1);
      runType = step.blockType;
      runLength = 1;
    }
  }
  flushRun(steps.length - 1);
}

function checkPoolHygiene(
  pool: { items: ReviewPoolItem[] },
  label: string,
  warnings: string[],
): void {
  if (pool.items.length < 4 || pool.items.length > 6) {
    warnings.push(
      `${label}: review pool has ${pool.items.length} item(s) (recommended 4-6 items per concept).`,
    );
  }
}

function detectCycles(adjacency: Map<string, Set<string>>, label: string): string[] {
  const errors: string[] = [];
  const state = new Map<string, 'visiting' | 'visited'>();
  const stack: string[] = [];
  const reported = new Set<string>();

  const nodes = [...adjacency.keys()].sort();
  function dfs(node: string): void {
    state.set(node, 'visiting');
    stack.push(node);

    const neighbors = [...(adjacency.get(node) ?? [])].sort();
    for (const next of neighbors) {
      const nextState = state.get(next);
      if (nextState === 'visiting') {
        const startIdx = stack.indexOf(next);
        const cyclePath = [...stack.slice(startIdx), next].join(' -> ');
        if (!reported.has(cyclePath)) {
          reported.add(cyclePath);
          errors.push(`${label}: cycle detected: ${cyclePath}`);
        }
      } else if (nextState === undefined) {
        dfs(next);
      }
    }

    stack.pop();
    state.set(node, 'visited');
  }

  for (const node of nodes) {
    if (!state.has(node)) {
      dfs(node);
    }
  }
  return errors;
}

function findDuplicates(values: string[]): string[] {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const value of values) {
    if (seen.has(value)) {
      duplicates.add(value);
    }
    seen.add(value);
  }
  return [...duplicates].sort();
}

function checkLedger(
  ledger: IdsLedger,
  activeConcepts: Set<string>,
  activeLessons: Set<string>,
  errors: string[],
): void {
  const checkKind = (
    kind: 'concepts' | 'lessons',
    ledgerActive: string[],
    renamed: Record<string, string>,
    retired: string[],
    authoredActive: Set<string>,
  ): void => {
    for (const dup of findDuplicates(ledgerActive)) {
      errors.push(`ids.ledger.json: duplicate ${kind} entry "${dup}".`);
    }
    for (const dup of findDuplicates(retired)) {
      errors.push(`ids.ledger.json: duplicate retired.${kind} entry "${dup}".`);
    }

    const ledgerActiveSet = new Set(ledgerActive);
    const retiredSet = new Set(retired);
    const renamedKeys = new Set(Object.keys(renamed));

    for (const id of ledgerActiveSet) {
      if (retiredSet.has(id)) {
        errors.push(`ids.ledger.json: ${kind} id "${id}" cannot be both active and retired.`);
      }
      if (renamedKeys.has(id)) {
        errors.push(`ids.ledger.json: ${kind} id "${id}" cannot be both active and a renamed source.`);
      }
    }

    for (const id of renamedKeys) {
      if (retiredSet.has(id)) {
        errors.push(`ids.ledger.json: ${kind} id "${id}" cannot be both renamed and retired.`);
      }
    }

    const renameAdj = new Map<string, Set<string>>();
    for (const [from, to] of Object.entries(renamed)) {
      if (from === to) {
        errors.push(`ids.ledger.json: renamed.${kind} maps "${from}" to itself.`);
        continue;
      }
      renameAdj.set(from, new Set([to]));
    }
    errors.push(...detectCycles(renameAdj, `ids.ledger.json renamed.${kind}`));

    for (const [from, to] of Object.entries(renamed)) {
      let current = to;
      const visited = new Set<string>([from]);
      let cyclic = false;
      for (;;) {
        const next = renamed[current];
        if (next === undefined) break;
        if (visited.has(current)) {
          cyclic = true;
          break;
        }
        visited.add(current);
        current = next;
      }
      if (!cyclic && !ledgerActiveSet.has(current) && !retiredSet.has(current)) {
        errors.push(
          `ids.ledger.json: renamed.${kind} target "${to}" (resolves to "${current}") must exist in ${kind} or retired.${kind}.`,
        );
      }
    }

    for (const id of ledgerActiveSet) {
      if (!authoredActive.has(id)) {
        errors.push(
          `ids.ledger.json: shipped ${kind} id "${id}" is missing from curricula. Record it under renamed.${kind} or retired.${kind}.`,
        );
      }
    }

    for (const id of authoredActive) {
      if (retiredSet.has(id)) {
        errors.push(
          `ids.ledger.json: authored ${kind} id "${id}" reuses a retired ID. Choose a new ID.`,
        );
      } else if (renamedKeys.has(id)) {
        errors.push(
          `ids.ledger.json: authored ${kind} id "${id}" reuses a renamed-from ID. Use "${renamed[id]}" or a new ID.`,
        );
      } else if (!ledgerActiveSet.has(id)) {
        errors.push(
          `ids.ledger.json: new ${kind} id "${id}" is not registered in ids.ledger.json ${kind}.`,
        );
      }
    }
  };

  checkKind(
    'concepts',
    ledger.concepts,
    ledger.renamed.concepts,
    ledger.retired.concepts,
    activeConcepts,
  );
  checkKind(
    'lessons',
    ledger.lessons,
    ledger.renamed.lessons,
    ledger.retired.lessons,
    activeLessons,
  );
}

export function compileCurriculum(options: {
  curriculaDir: string;
  outputPath?: string;
}): CompileCurriculumResult {
  const { curriculaDir, outputPath } = options;
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!existsSync(curriculaDir)) {
    return { ok: false, errors: [`Curricula directory not found: ${curriculaDir}`], warnings };
  }

  const ledgerPath = path.join(curriculaDir, 'ids.ledger.json');
  if (!existsSync(ledgerPath)) {
    return { ok: false, errors: [`Missing ID ledger file: ${ledgerPath}`], warnings };
  }

  let ledger: IdsLedger;
  try {
    const rawLedger = JSON.parse(readFileSync(ledgerPath, 'utf8')) as unknown;
    const parsedLedger = IdsLedgerSchema.safeParse(rawLedger);
    if (!parsedLedger.success) {
      return {
        ok: false,
        errors: formatZodIssues('ids.ledger.json', parsedLedger.error),
        warnings,
      };
    }
    ledger = parsedLedger.data;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { ok: false, errors: [`ids.ledger.json: invalid JSON (${message}).`], warnings };
  }

  const courseDirs = readdirSync(curriculaDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

  if (courseDirs.length === 0) {
    return { ok: false, errors: ['No course directories found under curricula/.'], warnings };
  }

  const seenCourseIds = new Set<string>();
  const seenUnitIds = new Set<string>();
  const seenConceptIds = new Set<string>();
  const seenLessonIds = new Set<string>();
  const seenItemIds = new Set<string>();
  const globalDeclaredConcepts = new Map<string, string>();
  const courses: CompiledCourse[] = [];

  for (const dirName of courseDirs) {
    const courseDir = path.join(curriculaDir, dirName);
    const courseYamlPath = path.join(courseDir, 'course.yaml');
    if (!existsSync(courseYamlPath)) {
      const hasLessonsDir = existsSync(path.join(courseDir, 'lessons'));
      const hasPoolsDir = existsSync(path.join(courseDir, 'pools'));
      // Skip draft research/blueprint-only course folders until course scaffolding starts.
      if (!hasLessonsDir && !hasPoolsDir) {
        continue;
      }
      errors.push(`${dirName}: missing course.yaml.`);
      continue;
    }

    const rawCourse = readYamlFile(courseYamlPath, errors);
    if (rawCourse === undefined) {
      continue;
    }

    const parsedCourse = CourseYamlSchema.safeParse(rawCourse);
    if (!parsedCourse.success) {
      errors.push(...formatZodIssues(`${dirName}/course.yaml`, parsedCourse.error));
      continue;
    }

    const course = parsedCourse.data;
    if (course.id !== dirName) {
      errors.push(
        `${dirName}/course.yaml: course.id "${course.id}" must match directory name "${dirName}".`,
      );
    }
    if (seenCourseIds.has(course.id)) {
      errors.push(`Duplicate course id "${course.id}".`);
    }
    seenCourseIds.add(course.id);

    const declaredConcepts = new Set<string>();
    for (const concept of course.concepts) {
      if (declaredConcepts.has(concept.id) || seenConceptIds.has(concept.id)) {
        errors.push(`${course.id}: duplicate concept id "${concept.id}".`);
      } else {
        globalDeclaredConcepts.set(concept.id, course.id);
      }
      declaredConcepts.add(concept.id);
      seenConceptIds.add(concept.id);
    }

    const liveUnitIds = new Set<string>();
    const referencedLessonIds = new Set<string>();
    for (const unit of course.units) {
      if (seenUnitIds.has(unit.id)) {
        errors.push(`${course.id}: duplicate unit id "${unit.id}".`);
      }
      seenUnitIds.add(unit.id);
      liveUnitIds.add(unit.id);

      for (const lessonId of unit.lessonIds) {
        if (referencedLessonIds.has(lessonId)) {
          errors.push(`${course.id}: lessonId "${lessonId}" is referenced more than once in units.`);
        }
        referencedLessonIds.add(lessonId);
      }
    }

    const seenUpcomingUnitIds = new Set<string>();
    for (const upcoming of course.upcomingUnits) {
      if (seenUpcomingUnitIds.has(upcoming.id)) {
        errors.push(`${course.id}: duplicate upcoming unit id "${upcoming.id}".`);
      }
      if (liveUnitIds.has(upcoming.id)) {
        errors.push(`${course.id}: upcoming unit id "${upcoming.id}" collides with live unit id.`);
      }
      seenUpcomingUnitIds.add(upcoming.id);
    }

    const lessonsDir = path.join(courseDir, 'lessons');
    const lessonFiles = existsSync(lessonsDir)
      ? readdirSync(lessonsDir)
          .filter((name) => name.endsWith('.yaml'))
          .sort()
      : [];
    const lessonFileStems = new Set(lessonFiles.map((name) => name.slice(0, -'.yaml'.length)));

    for (const lessonId of referencedLessonIds) {
      if (!lessonFileStems.has(lessonId)) {
        errors.push(`${course.id}: missing lesson file lessons/${lessonId}.yaml.`);
      }
    }
    for (const stem of lessonFileStems) {
      if (!referencedLessonIds.has(stem)) {
        errors.push(
          `${course.id}: orphan lesson file lessons/${stem}.yaml is not listed in any unit.`,
        );
      }
    }

    const compiledLessons: Record<string, CompiledLesson> = {};
    const taughtConcepts = new Set<string>();

    for (const fileName of lessonFiles) {
      const stem = fileName.slice(0, -'.yaml'.length);
      if (!referencedLessonIds.has(stem)) {
        continue;
      }
      const lessonPath = path.join(lessonsDir, fileName);
      const rawLesson = readYamlFile(lessonPath, errors);
      if (rawLesson === undefined) {
        continue;
      }

      const parsedLesson = LessonYamlSchema.safeParse(rawLesson);
      if (!parsedLesson.success) {
        errors.push(...formatZodIssues(`${course.id}/lessons/${fileName}`, parsedLesson.error));
        continue;
      }

      const lesson = parsedLesson.data;
      if (lesson.id !== stem) {
        errors.push(
          `${course.id}/lessons/${fileName}: lesson.id "${lesson.id}" must match filename stem "${stem}".`,
        );
      }
      if (seenLessonIds.has(lesson.id)) {
        errors.push(`${course.id}: duplicate lesson id "${lesson.id}".`);
      }
      seenLessonIds.add(lesson.id);

      const teachesSet = new Set(lesson.teaches);
      for (const conceptId of lesson.teaches) {
        if (!declaredConcepts.has(conceptId)) {
          errors.push(
            `${course.id}/lessons/${fileName}: teaches undeclared concept "${conceptId}".`,
          );
        }
        taughtConcepts.add(conceptId);
      }
      for (const conceptId of lesson.uses) {
        if (teachesSet.has(conceptId)) {
          errors.push(
            `${course.id}/lessons/${fileName}: lesson cannot both use and teach concept "${conceptId}".`,
          );
        }
      }

      checkLessonPacing(lesson.steps, `${course.id}/lessons/${fileName}`, errors, warnings);

      const compiledSteps = lesson.steps.map((step) => {
        if (seenItemIds.has(step.id)) {
          errors.push(`${course.id}/lessons/${fileName}: duplicate item id "${step.id}".`);
        }
        seenItemIds.add(step.id);
        checkStepSanity(step, `${course.id}/lessons/${fileName}#${step.id}`, errors, warnings);
        return {
          ...step,
          contentHash: computeContentHash(step),
        };
      });

      compiledLessons[lesson.id] = {
        id: lesson.id,
        title: lesson.title,
        summary: lesson.summary,
        estimatedMinutes: lesson.estimatedMinutes,
        teaches: lesson.teaches,
        uses: lesson.uses,
        steps: compiledSteps,
      };
    }

    for (const conceptId of declaredConcepts) {
      if (!taughtConcepts.has(conceptId)) {
        errors.push(`${course.id}: concept "${conceptId}" is declared but never taught by any lesson.`);
      }
    }

    const poolsDir = path.join(courseDir, 'pools');
    const poolFiles = existsSync(poolsDir)
      ? readdirSync(poolsDir)
          .filter((name) => name.endsWith('.yaml'))
          .sort()
      : [];
    const poolFileStems = new Set(poolFiles.map((name) => name.slice(0, -'.yaml'.length)));

    for (const conceptId of declaredConcepts) {
      if (!poolFileStems.has(conceptId)) {
        errors.push(`${course.id}: missing review pool pools/${conceptId}.yaml for concept "${conceptId}".`);
      }
    }
    for (const stem of poolFileStems) {
      if (!declaredConcepts.has(stem)) {
        errors.push(
          `${course.id}: orphan review pool pools/${stem}.yaml does not match any declared concept.`,
        );
      }
    }

    const compiledPools: Record<string, CompiledReviewPool> = {};
    for (const fileName of poolFiles) {
      const stem = fileName.slice(0, -'.yaml'.length);
      if (!declaredConcepts.has(stem)) {
        continue;
      }
      const poolPath = path.join(poolsDir, fileName);
      const rawPool = readYamlFile(poolPath, errors);
      if (rawPool === undefined) {
        continue;
      }

      const parsedPool = ReviewPoolYamlSchema.safeParse(rawPool);
      if (!parsedPool.success) {
        errors.push(...formatZodIssues(`${course.id}/pools/${fileName}`, parsedPool.error));
        continue;
      }

      const pool = parsedPool.data;
      if (pool.conceptId !== stem) {
        errors.push(
          `${course.id}/pools/${fileName}: pool.conceptId "${pool.conceptId}" must match filename stem "${stem}".`,
        );
      }

      checkPoolHygiene(pool, `${course.id}/pools/${fileName}`, warnings);

      const compiledItems = pool.items.map((item) => {
        if (seenItemIds.has(item.id)) {
          errors.push(`${course.id}/pools/${fileName}: duplicate item id "${item.id}".`);
        }
        seenItemIds.add(item.id);
        checkStepSanity(item, `${course.id}/pools/${fileName}#${item.id}`, errors, warnings);
        return {
          ...item,
          contentHash: computeContentHash(item),
        };
      });

      compiledPools[pool.conceptId] = {
        conceptId: pool.conceptId,
        items: compiledItems,
      };
    }

    courses.push({
      id: course.id,
      title: course.title,
      ...(course.shortTitle !== undefined ? { shortTitle: course.shortTitle } : {}),
      cityTheme: course.cityTheme,
      wave: course.wave,
      ...(course.motif !== undefined ? { motif: course.motif } : {}),
      summary: course.summary,
      concepts: course.concepts,
      units: course.units,
      upcomingUnits: course.upcomingUnits,
      lessons: compiledLessons,
      pools: compiledPools,
    });
  }

  // Pass 2: validate cross-course upcomingUnit collisions, global lesson.uses, and global cycles.
  const globalConceptGraph = new Map<string, Set<string>>();
  for (const course of courses) {
    for (const upcoming of course.upcomingUnits) {
      if (seenUnitIds.has(upcoming.id)) {
        const alreadyReportedLocal = course.units.some((u) => u.id === upcoming.id);
        if (!alreadyReportedLocal) {
          errors.push(`${course.id}: upcoming unit id "${upcoming.id}" collides with live unit id.`);
        }
      }
    }

    for (const lesson of Object.values(course.lessons)) {
      for (const conceptId of lesson.uses) {
        if (!globalDeclaredConcepts.has(conceptId)) {
          errors.push(
            `${course.id}/lessons/${lesson.id}.yaml: uses undeclared concept "${conceptId}".`,
          );
          continue;
        }
        for (const taught of lesson.teaches) {
          let edges = globalConceptGraph.get(conceptId);
          if (!edges) {
            edges = new Set<string>();
            globalConceptGraph.set(conceptId, edges);
          }
          edges.add(taught);
        }
      }
    }
  }

  errors.push(...detectCycles(globalConceptGraph, 'global concept graph'));

  if (courses.length === 0 && errors.length === 0) {
    errors.push('No valid courses found under curricula/.');
  }

  checkLedger(ledger, seenConceptIds, seenLessonIds, errors);

  if (errors.length > 0) {
    return { ok: false, errors, warnings };
  }

  const rawBundle = {
    schemaVersion: 1 as const,
    ledger,
    courses,
  };
  const parsedBundle = CompiledCurriculumBundleSchema.safeParse(rawBundle);
  if (!parsedBundle.success) {
    return {
      ok: false,
      errors: formatZodIssues('compiled course.json', parsedBundle.error),
      warnings,
    };
  }

  if (outputPath !== undefined) {
    mkdirSync(path.dirname(outputPath), { recursive: true });
    writeFileSync(outputPath, `${JSON.stringify(canonicalize(parsedBundle.data), null, 2)}\n`, 'utf8');
  }

  return { ok: true, bundle: parsedBundle.data, warnings };
}

export function checkCurriculumFile(filePath: string): CheckCurriculumFileResult {
  const resolvedPath = path.resolve(filePath);
  const warnings: string[] = [];
  if (!existsSync(resolvedPath)) {
    return { ok: false, errors: [`File not found: ${resolvedPath}`], warnings };
  }
  if (!resolvedPath.endsWith('.yaml')) {
    return { ok: false, errors: [`${resolvedPath}: expected a .yaml file.`], warnings };
  }

  const errors: string[] = [];
  const raw = readYamlFile(resolvedPath, errors);
  if (raw === undefined) {
    return { ok: false, errors, warnings };
  }

  const label = path.relative(process.cwd(), resolvedPath) || resolvedPath;
  const stem = path.basename(resolvedPath, '.yaml');
  const parentDir = path.basename(path.dirname(resolvedPath));

  let kind: 'lesson' | 'pool' | undefined;
  if (parentDir === 'lessons') {
    kind = 'lesson';
  } else if (parentDir === 'pools') {
    kind = 'pool';
  } else if (raw !== null && typeof raw === 'object' && !Array.isArray(raw)) {
    const record = raw as Record<string, unknown>;
    if ('conceptId' in record || ('items' in record && !('steps' in record))) {
      kind = 'pool';
    } else if ('steps' in record || 'teaches' in record) {
      kind = 'lesson';
    }
  }

  if (kind === undefined) {
    const lessonAttempt = LessonYamlSchema.safeParse(raw);
    if (lessonAttempt.success) {
      kind = 'lesson';
    } else {
      const poolAttempt = ReviewPoolYamlSchema.safeParse(raw);
      if (poolAttempt.success) {
        kind = 'pool';
      } else {
        return {
          ok: false,
          errors: [
            `${label}: could not match either lesson or review pool schema.`,
            ...formatZodIssues(`${label} (lesson)`, lessonAttempt.error),
            ...formatZodIssues(`${label} (pool)`, poolAttempt.error),
          ],
          warnings,
        };
      }
    }
  }

  if (kind === 'lesson') {
    const parsedLesson = LessonYamlSchema.safeParse(raw);
    if (!parsedLesson.success) {
      return { ok: false, errors: formatZodIssues(label, parsedLesson.error), warnings };
    }

    const lesson = parsedLesson.data;
    if (lesson.id !== stem) {
      errors.push(`${label}: lesson.id "${lesson.id}" must match filename stem "${stem}".`);
    }

    const teachesSet = new Set(lesson.teaches);
    for (const conceptId of lesson.uses) {
      if (teachesSet.has(conceptId)) {
        errors.push(`${label}: lesson cannot both use and teach concept "${conceptId}".`);
      }
    }

    checkLessonPacing(lesson.steps, label, errors, warnings);

    const seenStepIds = new Set<string>();
    const compiledSteps = lesson.steps.map((step) => {
      if (seenStepIds.has(step.id)) {
        errors.push(`${label}: duplicate item id "${step.id}".`);
      }
      seenStepIds.add(step.id);
      checkStepSanity(step, `${label}#${step.id}`, errors, warnings);
      return {
        ...step,
        contentHash: computeContentHash(step),
      };
    });

    if (errors.length > 0) {
      return { ok: false, errors, warnings };
    }

    return {
      ok: true,
      kind: 'lesson',
      lesson: {
        id: lesson.id,
        title: lesson.title,
        summary: lesson.summary,
        estimatedMinutes: lesson.estimatedMinutes,
        teaches: lesson.teaches,
        uses: lesson.uses,
        steps: compiledSteps,
      },
      warnings,
    };
  }

  const parsedPool = ReviewPoolYamlSchema.safeParse(raw);
  if (!parsedPool.success) {
    return { ok: false, errors: formatZodIssues(label, parsedPool.error), warnings };
  }

  const pool = parsedPool.data;
  if (pool.conceptId !== stem) {
    errors.push(`${label}: pool.conceptId "${pool.conceptId}" must match filename stem "${stem}".`);
  }

  checkPoolHygiene(pool, label, warnings);

  const seenItemIds = new Set<string>();
  const compiledItems = pool.items.map((item) => {
    if (seenItemIds.has(item.id)) {
      errors.push(`${label}: duplicate item id "${item.id}".`);
    }
    seenItemIds.add(item.id);
    checkStepSanity(item, `${label}#${item.id}`, errors, warnings);
    return {
      ...item,
      contentHash: computeContentHash(item),
    };
  });

  if (errors.length > 0) {
    return { ok: false, errors, warnings };
  }

  return {
    ok: true,
    kind: 'pool',
    pool: {
      conceptId: pool.conceptId,
      items: compiledItems,
    },
    warnings,
  };
}

function printWarnings(warnings: string[]): void {
  if (warnings.length === 0) return;
  console.warn(`Curriculum warnings (${warnings.length}):`);
  for (const warning of warnings) {
    console.warn(`  - [warn] ${warning}`);
  }
}

function main(): void {
  const args = process.argv.slice(2);
  if (args.length > 0) {
    let targetPath: string | undefined;
    const first = args[0]!;
    if (first === '--check-file' && args.length === 2 && args[1]) {
      targetPath = args[1];
    } else if (first.startsWith('--check-file=') && args.length === 1 && first.length > '--check-file='.length) {
      targetPath = first.slice('--check-file='.length);
    } else {
      console.error('Usage: node scripts/compile-curriculum.ts [--check-file <path-to-yaml>]');
      process.exit(1);
    }

    const checkResult = checkCurriculumFile(targetPath);
    if (!checkResult.ok) {
      console.error(`Curriculum file check failed (${checkResult.errors.length} error(s)):`);
      for (const error of checkResult.errors) {
        console.error(`  - ${error}`);
      }
      printWarnings(checkResult.warnings);
      process.exit(1);
    }

    printWarnings(checkResult.warnings);
    if (checkResult.kind === 'lesson') {
      console.log(
        `OK lesson "${checkResult.lesson.id}" (${checkResult.lesson.steps.length} step(s)).`,
      );
    } else {
      console.log(
        `OK pool "${checkResult.pool.conceptId}" (${checkResult.pool.items.length} item(s)).`,
      );
    }
    return;
  }

  const rootDir = process.cwd();
  const curriculaDir = path.join(rootDir, 'curricula');
  const outputPath = path.join(rootDir, 'src', 'generated', 'course.json');
  const result = compileCurriculum({ curriculaDir, outputPath });

  if (!result.ok) {
    console.error(`Curriculum compile failed (${result.errors.length} error(s)):`);
    for (const error of result.errors) {
      console.error(`  - ${error}`);
    }
    printWarnings(result.warnings);
    process.exit(1);
  }

  printWarnings(result.warnings);
  const lessonCount = result.bundle.courses.reduce(
    (sum, course) => sum + Object.keys(course.lessons).length,
    0,
  );
  const conceptCount = result.bundle.courses.reduce(
    (sum, course) => sum + course.concepts.length,
    0,
  );
  console.log(
    `Compiled ${result.bundle.courses.length} course(s), ${conceptCount} concept(s), ${lessonCount} lesson(s) -> ${path.relative(rootDir, outputPath)}.`,
  );
}

const isCli =
  process.argv[1] !== undefined &&
  pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (isCli) {
  main();
}
