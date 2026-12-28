import type { Step } from '../../contract/index.ts';

export interface PlaygroundFixture {
  id: string;
  label: string;
  step: Step;
}

export const PLAYGROUND_FIXTURES: readonly PlaygroundFixture[] = [
  {
    id: 'callout-neutral',
    label: 'callout neutral',
    step: {
      id: 'pg-callout-neutral',
      blockType: 'markdown_callout',
      props: {
        title: 'four on the floor',
        body: 'a steady **kick** on every beat anchors the groove.\n\n- beat 1 starts the bar\n- beats 2 and 4 take the backbeat\n- tap `play preview` to hear it',
        emphasis: 'neutral',
        audioPreview: {
          tracks: {
            kick: 'X...|X...|X...|X...',
            snare: '....|X...|....|X...',
            hat: 'x.x.|x.x.|x.x.|x.x.',
          },
          bpm: 112,
          swing: 0,
          bars: 1,
          kit: '808',
          resolveDownbeat: true,
        },
        ctaLabel: 'continue',
      },
    },
  },
  {
    id: 'callout-tip',
    label: 'callout tip',
    step: {
      id: 'pg-callout-tip',
      blockType: 'markdown_callout',
      props: {
        title: 'listen for contrast',
        body: '*ghost notes* sit low and dull between loud hits. compare their **weight** rather than only counting steps.',
        emphasis: 'tip',
        ctaLabel: 'got it',
      },
    },
  },
  {
    id: 'callout-warning',
    label: 'callout warning',
    step: {
      id: 'pg-callout-warning',
      blockType: 'markdown_callout',
      props: {
        title: 'watch the backbeat',
        body: 'stacking `clap` and `snare` accidentally changes the pocket. check each track strip before locking in.',
        emphasis: 'warning',
        ctaLabel: 'continue',
      },
    },
  },
  {
    id: 'multiple-choice',
    label: 'multiple choice',
    step: {
      id: 'pg-multiple-choice',
      blockType: 'multiple_choice',
      hints: [
        'count which beat markers have a large cyan square on the kick row.',
        'the snare hits on beats 2 and 4 while the hat hits every eighth note.',
      ],
      props: {
        prompt: 'which snare step in this bar is a ghost note?',
        audio: {
          tracks: {
            kick: 'X...|....|X...|....',
            snare: '....|X...|..g.|X...',
            hat: 'x.x.|x.x.|x.x.|x.x.',
          },
          bpm: 96,
          swing: 0,
          bars: 1,
          kit: '808',
          resolveDownbeat: true,
        },
        patternPreview: {
          hat: 'x.x.|x.x.|x.x.|x.x.',
          snare: '....|X...|..g.|X...',
          kick: 'X...|....|X...|....',
        },
        options: [
          { id: 'beat-1', label: 'beat 1', diagnosticTag: 'confused_kick_with_ghost' },
          { id: 'beat-2', label: 'beat 2', diagnosticTag: 'confused_accent_with_ghost' },
          { id: 'beat-3-and', label: 'beat 3 &', diagnosticTag: undefined },
          { id: 'beat-4', label: 'beat 4', diagnosticTag: 'confused_accent_with_ghost' },
        ],
        correctOptionId: 'beat-3-and',
        explanation: 'the small hollow circle on the & of beat 3 is a quiet ghost snare leading into beat 4.',
        shuffleOptions: true,
      },
    },
  },
  {
    id: 'audio-ab',
    label: 'audio a/b',
    step: {
      id: 'pg-audio-ab',
      blockType: 'audio_ab_compare',
      hints: [
        'focus right before beat 4 on the snare lane.',
        'one clip adds a soft, dull snare touch between beats 3 and 4.',
      ],
      props: {
        prompt: 'which clip includes a ghost note on the snare?',
        clipA: {
          label: 'clip a',
          audio: {
            tracks: {
              kick: 'X...|....|X...|....',
              snare: '....|X...|....|X...',
              hat: 'x.x.|x.x.|x.x.|x.x.',
            },
            bpm: 96,
            swing: 0,
            bars: 1,
            kit: '808',
            resolveDownbeat: true,
          },
        },
        clipB: {
          label: 'clip b',
          audio: {
            tracks: {
              kick: 'X...|....|X...|....',
              snare: '....|X...|..g.|X...',
              hat: 'x.x.|x.x.|x.x.|x.x.',
            },
            bpm: 96,
            swing: 0,
            bars: 1,
            kit: '808',
            resolveDownbeat: true,
          },
        },
        correctChoice: 'B',
        explanation: 'clip b places a quiet ghost note (g) on the & of beat 3 before the accented beat 4 snare.',
        focusTag: 'ghost_note',
      },
    },
  },
];
