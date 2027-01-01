import {
  midiToPitchClass,
  midiToScaleDegree,
  noteNameToMidi,
  pitchClassNameForKey,
  pitchClassToSemitone,
} from '../contract/index.ts';
import type { KeyContext, KeyboardPreview as KeyboardPreviewData } from '../contract/index.ts';
import { COLORS } from './theme.ts';

export interface KeyboardPreviewProps {
  preview: KeyboardPreviewData;
}

const WHITE_SEMITONES = [0, 2, 4, 5, 7, 9, 11] as const;

// Asymmetric real-piano black-key center positions in fractions of white-key width W across [0, 7W].
const BLACK_KEY_SPECS: ReadonlyArray<{ semitone: number; centerFrac: number }> = [
  { semitone: 1, centerFrac: 0.92 },
  { semitone: 3, centerFrac: 2.08 },
  { semitone: 6, centerFrac: 3.9 },
  { semitone: 8, centerFrac: 5.0 },
  { semitone: 10, centerFrac: 6.1 },
];

const BLACK_CAP_WIDTH_PCT = (0.66 / 7) * 100;

function formatKeyLabel(
  midi: number,
  labelMode: KeyboardPreviewData['labelMode'],
  keyContext: KeyContext | undefined,
  isTonic: boolean,
  isHighlighted: boolean,
  referenceMidi: number,
): string | null {
  if (labelMode === 'none') {
    return null;
  }
  if (labelMode === 'tonic_only') {
    return isTonic ? '1' : null;
  }
  if (labelMode === 'degrees' && keyContext) {
    return isHighlighted || isTonic
      ? midiToScaleDegree(midi, keyContext, { referenceMidi })
      : null;
  }
  if (isHighlighted || isTonic || labelMode === 'note_names') {
    return pitchClassNameForKey(midiToPitchClass(midi), keyContext);
  }
  return null;
}

interface TierProps {
  octave: number;
  tierHeightPx: number;
  keyContext: KeyContext | undefined;
  highlightedSet: Set<number>;
  bassMidi: number | null;
  tonicPc: number | null;
  tonicHighlight: KeyboardPreviewData['tonicHighlight'];
  labelMode: KeyboardPreviewData['labelMode'];
  referenceMidi: number;
  showOctaveTag: boolean;
}

function KeyboardTier({
  octave,
  tierHeightPx,
  keyContext,
  highlightedSet,
  bassMidi,
  tonicPc,
  tonicHighlight,
  labelMode,
  referenceMidi,
  showOctaveTag,
}: TierProps) {
  const octaveBaseMidi = (octave + 1) * 12;

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: `${tierHeightPx}px`,
        display: 'grid',
        gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
        gap: '2px',
        boxSizing: 'border-box',
      }}
    >
      {WHITE_SEMITONES.map((semi) => {
        const midi = octaveBaseMidi + semi;
        const isHighlighted = highlightedSet.has(midi);
        const isBass = bassMidi !== null && midi === bassMidi;
        const isTonic = tonicPc !== null && midiToPitchClass(midi) === tonicPc;
        const showFullTonic = isTonic && tonicHighlight === 'full';
        const showDotTonic = isTonic && tonicHighlight === 'dot';
        const label = formatKeyLabel(
          midi,
          labelMode,
          keyContext,
          isTonic,
          isHighlighted,
          referenceMidi,
        );
        const octaveLabel = showOctaveTag && semi === 0 ? `c${octave}` : null;

        return (
          <div
            key={midi}
            aria-hidden="true"
            style={{
              position: 'relative',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'flex-end',
              paddingBottom: '4px',
              borderRadius: '4px 4px 6px 6px',
              backgroundColor: isHighlighted ? COLORS.good : COLORS.kbWhiteCap,
              color: isHighlighted ? COLORS.goodInk : COLORS.kbWhiteInk,
              border: isHighlighted
                ? '2px solid var(--good-border-soft)'
                : `1px solid ${COLORS.border}`,
              borderBottomWidth: showFullTonic && !isHighlighted ? '3px' : undefined,
              borderBottomColor: showFullTonic && !isHighlighted ? COLORS.warn : undefined,
              boxSizing: 'border-box',
              minWidth: 0,
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '1px',
                fontSize: '0.5625rem',
                fontWeight: 800,
                lineHeight: 1,
                minHeight: '9px',
              }}
            >
              {isBass ? <span>▼</span> : null}
              {showFullTonic ? (
                <span style={{ color: isHighlighted ? COLORS.goodInk : COLORS.warn }}>◆</span>
              ) : showDotTonic && !isHighlighted ? (
                <span style={{ color: COLORS.warn }}>•</span>
              ) : null}
              {isHighlighted && !isBass && !showFullTonic ? <span>●</span> : null}
            </div>
            {label ? (
              <span
                style={{
                  fontSize: '0.625rem',
                  fontWeight: 700,
                  lineHeight: 1.05,
                  textTransform: 'lowercase',
                }}
              >
                {label.toLowerCase()}
              </span>
            ) : octaveLabel ? (
              <span
                style={{
                  fontSize: '0.5625rem',
                  fontWeight: 600,
                  lineHeight: 1,
                  opacity: 0.65,
                }}
              >
                {octaveLabel}
              </span>
            ) : null}
          </div>
        );
      })}

      {BLACK_KEY_SPECS.map(({ semitone, centerFrac }) => {
        const midi = octaveBaseMidi + semitone;
        const isHighlighted = highlightedSet.has(midi);
        const isBass = bassMidi !== null && midi === bassMidi;
        const isTonic = tonicPc !== null && midiToPitchClass(midi) === tonicPc;
        const showFullTonic = isTonic && tonicHighlight === 'full';
        const showDotTonic = isTonic && tonicHighlight === 'dot';
        const label = formatKeyLabel(
          midi,
          labelMode,
          keyContext,
          isTonic,
          isHighlighted,
          referenceMidi,
        );
        const leftPct = (centerFrac / 7) * 100 - BLACK_CAP_WIDTH_PCT / 2;

        return (
          <div
            key={midi}
            aria-hidden="true"
            style={{
              position: 'absolute',
              top: 0,
              left: `${leftPct}%`,
              width: `${BLACK_CAP_WIDTH_PCT}%`,
              height: '54%',
              zIndex: 2,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'flex-end',
              paddingBottom: '3px',
              borderRadius: '0 0 5px 5px',
              backgroundColor: isHighlighted ? COLORS.good : COLORS.kbBlackCap,
              color: isHighlighted ? COLORS.goodInk : COLORS.kbBlackInk,
              border: isHighlighted
                ? '2px solid var(--good-border-soft)'
                : '1px solid var(--border-strong)',
              borderBottomWidth: showFullTonic && !isHighlighted ? '3px' : undefined,
              borderBottomColor: showFullTonic && !isHighlighted ? COLORS.warn : undefined,
              boxSizing: 'border-box',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '1px',
                fontSize: '0.5rem',
                fontWeight: 800,
                lineHeight: 1,
              }}
            >
              {isBass ? <span>▼</span> : null}
              {showFullTonic ? (
                <span style={{ color: isHighlighted ? COLORS.goodInk : COLORS.warn }}>◆</span>
              ) : showDotTonic && !isHighlighted ? (
                <span style={{ color: COLORS.warn }}>•</span>
              ) : null}
              {isHighlighted && !isBass && !showFullTonic ? <span>●</span> : null}
            </div>
            {label ? (
              <span
                style={{
                  fontSize: '0.5625rem',
                  fontWeight: 700,
                  lineHeight: 1,
                  textTransform: 'lowercase',
                }}
              >
                {label.toLowerCase()}
              </span>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

export function KeyboardPreview({ preview }: KeyboardPreviewProps) {
  const {
    range = '1oct',
    baseOctave = 4,
    keyContext,
    highlightedNotes,
    bassNote,
    tonicHighlight = 'full',
    labelMode = 'note_names',
  } = preview;

  const highlightedSet = new Set<number>();
  for (const note of highlightedNotes) {
    const midi = noteNameToMidi(note);
    if (Number.isFinite(midi)) {
      highlightedSet.add(midi);
    }
  }
  const bassMidi = bassNote ? noteNameToMidi(bassNote) : null;
  const tonicPc = keyContext ? pitchClassToSemitone(keyContext.tonic) : null;
  const referenceMidi = (baseOctave + 1) * 12 + (tonicPc ?? 0);

  const octaves = range === '2oct_stacked' ? [baseOctave + 1, baseOctave] : [baseOctave];
  const tierHeightPx = range === '2oct_stacked' ? 62 : 78;
  const keyBadgeText = keyContext
    ? `${keyContext.tonic.toLowerCase()} ${keyContext.mode.replaceAll('_', ' ')}`
    : null;

  return (
    <div
      data-testid="keyboard-preview"
      role="img"
      aria-label={
        keyBadgeText
          ? `read-only keyboard preview in ${keyBadgeText}`
          : 'read-only keyboard preview'
      }
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '6px',
        padding: '10px',
        borderRadius: '12px',
        backgroundColor: COLORS.surface,
        border: `1px solid ${COLORS.border}`,
        width: '100%',
        maxWidth: '100%',
        boxSizing: 'border-box',
        overflowX: 'hidden',
      }}
    >
      {keyBadgeText || bassNote ? (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '6px',
            fontSize: '0.6875rem',
            fontWeight: 700,
            textTransform: 'lowercase',
          }}
        >
          {keyBadgeText ? (
            <span style={{ color: COLORS.textMuted }}>{keyBadgeText}</span>
          ) : (
            <span />
          )}
          {bassNote ? (
            <span style={{ color: COLORS.good }}>▼ bass: {bassNote.toLowerCase()}</span>
          ) : null}
        </div>
      ) : null}

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '6px',
          width: '100%',
        }}
      >
        {octaves.map((octave) => (
          <KeyboardTier
            key={octave}
            octave={octave}
            tierHeightPx={tierHeightPx}
            keyContext={keyContext}
            highlightedSet={highlightedSet}
            bassMidi={Number.isFinite(bassMidi) ? bassMidi : null}
            tonicPc={tonicPc}
            tonicHighlight={tonicHighlight}
            labelMode={labelMode}
            referenceMidi={referenceMidi}
            showOctaveTag={range === '2oct_stacked'}
          />
        ))}
      </div>

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '10px',
          paddingTop: '4px',
          borderTop: `1px solid ${COLORS.borderSubtle}`,
          fontSize: '0.6875rem',
          color: COLORS.textDim,
          textTransform: 'lowercase',
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
          <span aria-hidden="true" style={{ color: COLORS.good, fontWeight: 800 }}>
            ●
          </span>
          <span>note</span>
        </span>
        {keyContext && tonicHighlight !== 'none' ? (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            <span aria-hidden="true" style={{ color: COLORS.warn, fontWeight: 800 }}>
              {tonicHighlight === 'full' ? '◆' : '•'}
            </span>
            <span>tonic</span>
          </span>
        ) : null}
        {bassNote ? (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            <span aria-hidden="true" style={{ color: COLORS.good, fontWeight: 800 }}>
              ▼
            </span>
            <span>bass</span>
          </span>
        ) : null}
      </div>
    </div>
  );
}
