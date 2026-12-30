import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parse as parseYaml } from 'yaml';
import {
  CompiledCurriculumBundleSchema,
  CourseYamlSchema,
  DRUM_TRACK_NAMES,
  IdsLedgerSchema,
  LessonYamlSchema,
  MAX_ACTIVE_TRACKS,
  STEP_COUNT,
  normalizeStepPattern,
  patternHasGhost,
  patternHasHit,
  patternHasOddStepHit,
  ReviewPoolYamlSchema,
} from '../src/contract/index.ts';
import type {
  AudioAbCompareProps,
  CompiledCourse,
  CompiledCurriculumBundle,
  CompiledLesson,
  CompiledReviewPool,
  DrumPattern,
  DrumTrackName,
  FeelMatcherJudge,
  FeelMatcherProps,
  IdsLedger,
  MultipleChoiceProps,
  PatternAudioSpec,
  ReviewPoolItem,
  Step,
  StepSequencer16Judge,
  StepSequencer16Props,
  VariationRange,
} from '../src/contract/index.ts';
import type { z } from 'zod';

export type CompileCurriculumResult =
  | { ok: true; bundle: CompiledCurriculumBundle }
  | { ok: false; errors: string[] };

export type CheckCurriculumFileResult =
  | { ok: true; kind: 'lesson'; lesson: CompiledLesson }
  | { ok: true; kind: 'pool'; pool: CompiledReviewPool }
  | { ok: false; errors: string[] };

const TRACK_KEYS = DRUM_TRACK_NAMES;
const DIAGNOSTIC_TAG_REGEX = /^[a-z0-9_]+$/;
const EMPTY_NORM_PATTERN = '................';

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

function checkAudioSpec(spec: PatternAudioSpec, context: string, errors: string[]): void {
  if (!drumPatternHasHit(spec.tracks)) {
    errors.push(`${context}: audio pattern contains no hits (all steps are silent).`);
  }
  if (spec.bar2Tracks) {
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

function checkMultipleChoiceSanity(
  props: MultipleChoiceProps,
  tags: string[] | undefined,
  context: string,
  errors: string[],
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

    if (option.diagnosticTag !== undefined && !DIAGNOSTIC_TAG_REGEX.test(option.diagnosticTag)) {
      errors.push(
        `${context}: option "${option.id}" diagnosticTag "${option.diagnosticTag}" must match ^[a-z0-9_]+$.`,
      );
    }
  }

  if (!optionIds.has(props.correctOptionId)) {
    errors.push(
      `${context}: correctOptionId "${props.correctOptionId}" is not present in options.`,
    );
  }

  if (props.audio) {
    checkAudioSpec(props.audio, `${context}.audio`, errors);
  }

  if (props.patternPreview && !drumPatternHasHit(props.patternPreview)) {
    errors.push(`${context}.patternPreview: pattern contains no hits (all steps are silent).`);
  }

  if (tags?.includes('ghost_note')) {
    const hasGhost =
      (props.audio !== undefined &&
        (drumPatternHasGhost(props.audio.tracks) ||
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
  context: string,
  errors: string[],
): void {
  checkAudioSpec(props.clipA.audio, `${context}.clipA`, errors);
  checkAudioSpec(props.clipB.audio, `${context}.clipB`, errors);

  if (normalizedAudioSpecsEqual(props.clipA.audio, props.clipB.audio)) {
    errors.push(`${context}: audio_ab_compare clipA and clipB are identical.`);
  }

  const testsGhost = props.focusTag === 'ghost_note' || (tags?.includes('ghost_note') ?? false);
  if (testsGhost) {
    const correctClip = props.correctChoice === 'A' ? props.clipA : props.clipB;
    const hasGhost =
      drumPatternHasGhost(correctClip.audio.tracks) ||
      (correctClip.audio.bar2Tracks !== undefined &&
        drumPatternHasGhost(correctClip.audio.bar2Tracks));
    if (!hasGhost) {
      errors.push(
        `${context}: ghost_note comparison's correct clip (${props.correctChoice}) must contain at least one ghost ("g") step.`,
      );
    }
  }

  if (props.focusTag === 'swing' && props.clipA.audio.swing === props.clipB.audio.swing) {
    errors.push(`${context}: swing comparison must use different swing values for clipA and clipB.`);
  }

  if (props.focusTag === 'tempo' && props.clipA.audio.bpm === props.clipB.audio.bpm) {
    errors.push(`${context}: tempo comparison must use different bpm values for clipA and clipB.`);
  }

  if (
    props.focusTag === 'velocity' &&
    !hasVelocityDifference(props.clipA.audio.tracks, props.clipB.audio.tracks) &&
    !(
      props.clipA.audio.bar2Tracks &&
      props.clipB.audio.bar2Tracks &&
      hasVelocityDifference(props.clipA.audio.bar2Tracks, props.clipB.audio.bar2Tracks)
    )
  ) {
    errors.push(
      `${context}: velocity comparison must differ in velocity tokens (X/x/g) on at least one shared hit step.`,
    );
  }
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
  if (props.bar1Context) {
    const allEqual = TRACK_KEYS.every((track) => {
      const b1 = normalizeStepPattern(props.bar1Context?.[track] ?? EMPTY_NORM_PATTERN);
      const b2 = normalizeStepPattern(props.targetTracks[track] ?? EMPTY_NORM_PATTERN);
      return b1 === b2;
    });
    if (allEqual) {
      errors.push(
        `${context}: 2-bar step_sequencer_16 targetTracks (Bar 2) must differ from bar1Context (Bar 1).`,
      );
    }
  }

  // 9. Choke & ghost tag checks.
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
}

function checkFeelMatcherSanity(
  props: FeelMatcherProps,
  judge: FeelMatcherJudge,
  variation: VariationRange | undefined,
  context: string,
  errors: string[],
): void {
  // 1. Non-silent pattern & <= 4 tracks union.
  if (!drumPatternHasHit(props.tracks)) {
    errors.push(`${context}: feel_matcher tracks contains no hits (all steps are silent).`);
  }
  if (props.bar2Tracks) {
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
}

function checkStepSanity(step: Step | ReviewPoolItem, context: string, errors: string[]): void {
  switch (step.blockType) {
    case 'markdown_callout':
      if (step.props.audioPreview) {
        checkAudioSpec(step.props.audioPreview, `${context}.audioPreview`, errors);
      }
      break;
    case 'multiple_choice':
      checkMultipleChoiceSanity(step.props, step.tags, context, errors);
      break;
    case 'audio_ab_compare':
      checkAudioAbSanity(step.props, step.tags, context, errors);
      break;
    case 'step_sequencer_16':
      checkStepSequencer16Sanity(step.props, step.judge, step.tags, context, errors);
      break;
    case 'feel_matcher':
      checkFeelMatcherSanity(
        step.props,
        step.judge,
        'variation' in step ? step.variation : undefined,
        context,
        errors,
      );
      break;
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

  if (!existsSync(curriculaDir)) {
    return { ok: false, errors: [`Curricula directory not found: ${curriculaDir}`] };
  }

  const ledgerPath = path.join(curriculaDir, 'ids.ledger.json');
  if (!existsSync(ledgerPath)) {
    return { ok: false, errors: [`Missing ID ledger file: ${ledgerPath}`] };
  }

  let ledger: IdsLedger;
  try {
    const rawLedger = JSON.parse(readFileSync(ledgerPath, 'utf8')) as unknown;
    const parsedLedger = IdsLedgerSchema.safeParse(rawLedger);
    if (!parsedLedger.success) {
      return { ok: false, errors: formatZodIssues('ids.ledger.json', parsedLedger.error) };
    }
    ledger = parsedLedger.data;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { ok: false, errors: [`ids.ledger.json: invalid JSON (${message}).`] };
  }

  const courseDirs = readdirSync(curriculaDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

  if (courseDirs.length === 0) {
    return { ok: false, errors: ['No course directories found under curricula/.'] };
  }

  const seenCourseIds = new Set<string>();
  const seenUnitIds = new Set<string>();
  const seenConceptIds = new Set<string>();
  const seenLessonIds = new Set<string>();
  const seenItemIds = new Set<string>();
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
      if (liveUnitIds.has(upcoming.id) || seenUnitIds.has(upcoming.id)) {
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
    const conceptGraph = new Map<string, Set<string>>();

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
        if (!declaredConcepts.has(conceptId)) {
          errors.push(
            `${course.id}/lessons/${fileName}: uses undeclared concept "${conceptId}".`,
          );
        }
        if (teachesSet.has(conceptId)) {
          errors.push(
            `${course.id}/lessons/${fileName}: lesson cannot both use and teach concept "${conceptId}".`,
          );
        }
        for (const taught of lesson.teaches) {
          let edges = conceptGraph.get(conceptId);
          if (!edges) {
            edges = new Set<string>();
            conceptGraph.set(conceptId, edges);
          }
          edges.add(taught);
        }
      }

      const compiledSteps = lesson.steps.map((step) => {
        if (seenItemIds.has(step.id)) {
          errors.push(`${course.id}/lessons/${fileName}: duplicate item id "${step.id}".`);
        }
        seenItemIds.add(step.id);
        checkStepSanity(step, `${course.id}/lessons/${fileName}#${step.id}`, errors);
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

    errors.push(...detectCycles(conceptGraph, `${course.id} concept graph`));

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

      const compiledItems = pool.items.map((item) => {
        if (seenItemIds.has(item.id)) {
          errors.push(`${course.id}/pools/${fileName}: duplicate item id "${item.id}".`);
        }
        seenItemIds.add(item.id);
        checkStepSanity(item, `${course.id}/pools/${fileName}#${item.id}`, errors);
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
      summary: course.summary,
      concepts: course.concepts,
      units: course.units,
      upcomingUnits: course.upcomingUnits,
      lessons: compiledLessons,
      pools: compiledPools,
    });
  }

  if (courses.length === 0 && errors.length === 0) {
    errors.push('No valid courses found under curricula/.');
  }

  checkLedger(ledger, seenConceptIds, seenLessonIds, errors);

  if (errors.length > 0) {
    return { ok: false, errors };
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
    };
  }

  if (outputPath !== undefined) {
    mkdirSync(path.dirname(outputPath), { recursive: true });
    writeFileSync(outputPath, `${JSON.stringify(canonicalize(parsedBundle.data), null, 2)}\n`, 'utf8');
  }

  return { ok: true, bundle: parsedBundle.data };
}

export function checkCurriculumFile(filePath: string): CheckCurriculumFileResult {
  const resolvedPath = path.resolve(filePath);
  if (!existsSync(resolvedPath)) {
    return { ok: false, errors: [`File not found: ${resolvedPath}`] };
  }
  if (!resolvedPath.endsWith('.yaml')) {
    return { ok: false, errors: [`${resolvedPath}: expected a .yaml file.`] };
  }

  const errors: string[] = [];
  const raw = readYamlFile(resolvedPath, errors);
  if (raw === undefined) {
    return { ok: false, errors };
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
        };
      }
    }
  }

  if (kind === 'lesson') {
    const parsedLesson = LessonYamlSchema.safeParse(raw);
    if (!parsedLesson.success) {
      return { ok: false, errors: formatZodIssues(label, parsedLesson.error) };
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

    const seenStepIds = new Set<string>();
    const compiledSteps = lesson.steps.map((step) => {
      if (seenStepIds.has(step.id)) {
        errors.push(`${label}: duplicate item id "${step.id}".`);
      }
      seenStepIds.add(step.id);
      checkStepSanity(step, `${label}#${step.id}`, errors);
      return {
        ...step,
        contentHash: computeContentHash(step),
      };
    });

    if (errors.length > 0) {
      return { ok: false, errors };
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
    };
  }

  const parsedPool = ReviewPoolYamlSchema.safeParse(raw);
  if (!parsedPool.success) {
    return { ok: false, errors: formatZodIssues(label, parsedPool.error) };
  }

  const pool = parsedPool.data;
  if (pool.conceptId !== stem) {
    errors.push(`${label}: pool.conceptId "${pool.conceptId}" must match filename stem "${stem}".`);
  }

  const seenItemIds = new Set<string>();
  const compiledItems = pool.items.map((item) => {
    if (seenItemIds.has(item.id)) {
      errors.push(`${label}: duplicate item id "${item.id}".`);
    }
    seenItemIds.add(item.id);
    checkStepSanity(item, `${label}#${item.id}`, errors);
    return {
      ...item,
      contentHash: computeContentHash(item),
    };
  });

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    kind: 'pool',
    pool: {
      conceptId: pool.conceptId,
      items: compiledItems,
    },
  };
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
      process.exit(1);
    }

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
    process.exit(1);
  }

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
