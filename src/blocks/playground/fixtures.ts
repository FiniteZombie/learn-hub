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
  {
    id: 'seq-1bar-partial',
    label: 'seq 1b hits',
    step: {
      id: 'pg-seq-1bar-partial',
      blockType: 'step_sequencer_16',
      judge: ['hits'],
      hints: [
        'count four beats from top row to bottom row.',
        'backbeats sit on rows 2 and 4 in column 1.',
        'tap row 2 col 1 and row 4 col 1 on the snare track.',
      ],
      props: {
        prompt: 'place the backbeat snare on beats 2 and 4.',
        bpm: 100,
        swing: 0,
        kit: '808',
        targetTracks: {
          kick: 'X...|....|X...|....',
          snare: '....|X...|....|X...',
          hat: 'x.x.|x.x.|x.x.|x.x.',
        },
        starterTracks: {
          kick: 'X...|....|X...|....',
          snare: '....|....|....|....',
          hat: 'x.x.|x.x.|x.x.|x.x.',
        },
        lockedTracks: ['kick', 'hat'],
        bar2Starter: 'empty_unlocked',
        bar2Label: 'your variation',
        initialFocusTrack: 'snare',
        allowPlayTarget: true,
        explanation: 'snare hits on beats 2 and 4 answer the 1 and 3 kick anchor.',
      },
    },
  },
  {
    id: 'seq-1bar-velocity',
    label: 'seq 1b vel',
    step: {
      id: 'pg-seq-1bar-velocity',
      blockType: 'step_sequencer_16',
      judge: ['hits', 'velocity'],
      tags: ['ghost_note'],
      hints: [
        'transcribe in three passes: kick, then snare, then hat.',
        'long-press weak 16ths on snare for quiet ghost notes (g).',
        'kick lands on 1, 2a, and 3&; snare has ghosts on 2a, 3e, and 4a.',
      ],
      props: {
        prompt: 'transcribe this swung boom-bap pocket by ear.',
        bpm: 86,
        swing: 0.6,
        kit: '808',
        targetTracks: {
          kick: 'X...|...x|..x.|....',
          snare: '....|X..g|.g..|X..g',
          hat: 'X.x.|X.xg|X.x.|X.xg',
        },
        lockedTracks: [],
        bar2Starter: 'empty_unlocked',
        bar2Label: 'your variation',
        allowPlayTarget: true,
        explanation: 'syncopated 2a/3& kicks and quiet g snare pickups lock into the 60% swing pocket.',
      },
    },
  },
  {
    id: 'seq-2bar-fill',
    label: 'seq 2b fill',
    step: {
      id: 'pg-seq-2bar-fill',
      blockType: 'step_sequencer_16',
      judge: ['hits', 'velocity'],
      hints: [
        'listen through bar 1, then focus on beat 4 of bar 2.',
        'clear beat 4 hat so the snare-to-tom turnaround breathes.',
        'snare hits 4 and 4e (Xx), then tom rises on 4& and 4a (xX).',
      ],
      props: {
        prompt: 'match the bar 2 beat-4 snare-to-tom turnaround fill.',
        bpm: 104,
        swing: 0,
        kit: '808',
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
        bar2Starter: 'copy_bar1',
        bar2Label: 'your fill',
        lockedTracks: ['kick'],
        initialFocusTrack: 'tom',
        allowPlayTarget: true,
        explanation: 'dropping beat 4 hat and rising from snare into accented tom launches cleanly back into bar 1 beat 1.',
      },
    },
  },
  {
    id: 'seq-reveal-badges',
    label: 'seq badges',
    step: {
      id: 'pg-seq-reveal-badges',
      blockType: 'step_sequencer_16',
      judge: ['hits', 'velocity'],
      tags: ['ghost_note'],
      hints: [
        'tap check to inspect unfocused-track × and ! badges.',
        'snare has an extra hit on beat 1 and hat velocity is flat.',
      ],
      props: {
        prompt: 'fix the snare placement and hat accents.',
        bpm: 94,
        swing: 0,
        kit: '808',
        targetTracks: {
          kick: 'X...|....|X...|....',
          snare: '....|X..g|....|X...',
          hat: 'X.x.|X.x.|X.x.|X.x.',
        },
        starterTracks: {
          kick: 'X...|....|X...|....',
          snare: 'x...|X..x|....|X...',
          hat: 'x.x.|x.x.|x.x.|x.x.',
        },
        lockedTracks: [],
        bar2Starter: 'empty_unlocked',
        bar2Label: 'your variation',
        initialFocusTrack: 'kick',
        allowPlayTarget: true,
        explanation: 'snare belongs on beats 2 and 4 with a ghost pickup on 2a, and hats accent each beat downbeat.',
      },
    },
  },
  {
    id: 'feel-half-time',
    label: 'feel octave',
    step: {
      id: 'pg-feel-half-time',
      blockType: 'feel_matcher',
      judge: ['bpm'],
      hints: [
        'notice the snare feels half as frequent — try doubling the tempo.',
        'use ×2 to jump straight into the double-time grid around 148 bpm.',
      ],
      props: {
        prompt: 'match the half-time groove tempo using ×2 if needed.',
        tracks: {
          kick: 'X...|....|..x.|....',
          snare: '....|....|X...|....',
          hat: 'x.x.|x.x.|x.x.|x.x.',
        },
        kit: '808',
        targetBpm: 148,
        initialBpm: 80,
        bpmTolerance: 12,
        allowOctaveFlip: true,
        targetSwingPreset: 'straight',
        initialSwingPreset: 'straight',
        swingPresets: ['straight', 'pocket', 'shuffle'],
        explanation: 'a single snare on beat 3 reads as half-time at 148 bpm rather than a slow 74 bpm backbeat.',
      },
    },
  },
  {
    id: 'feel-swing',
    label: 'feel swing',
    step: {
      id: 'pg-feel-swing',
      blockType: 'feel_matcher',
      judge: ['swing'],
      hints: [
        'listen to the e and a 16th ghost notes between beats.',
        'pocket swing leans gently behind straight without full shuffle bounce.',
      ],
      props: {
        prompt: 'pick the swing feel that matches play target.',
        tracks: {
          kick: 'X...|...x|..x.|....',
          snare: '....|X..g|.g..|X..g',
          hat: 'X.x.|X.xg|X.x.|X.xg',
        },
        kit: '808',
        targetBpm: 92,
        initialBpm: 92,
        allowOctaveFlip: false,
        targetSwingPreset: 'pocket',
        initialSwingPreset: 'straight',
        swingPresets: ['straight', 'pocket', 'shuffle'],
        explanation: '58% pocket swing delays the e and a subdivisions just enough for a relaxed groove.',
      },
    },
  },
  {
    id: 'feel-combined',
    label: 'feel bpm+sw',
    step: {
      id: 'pg-feel-combined',
      blockType: 'feel_matcher',
      judge: ['bpm', 'swing'],
      hints: [
        'tap play target, then adjust bpm in 5 bpm steps until the pulse locks.',
        'listen to the quiet 16th ghost snares — they lean behind straight.',
        'target sits near 92 bpm with pocket (58%) swing.',
      ],
      props: {
        prompt: 'match the target groove tempo and swing pocket.',
        tracks: {
          kick: 'X...|...x|..x.|....',
          snare: '....|X..g|.g..|X..g',
          hat: 'X.x.|X.xg|X.x.|X.xg',
        },
        kit: '808',
        targetBpm: 92,
        initialBpm: 120,
        bpmTolerance: 8,
        allowOctaveFlip: true,
        targetSwingPreset: 'pocket',
        initialSwingPreset: 'straight',
        swingPresets: ['straight', 'light', 'pocket', 'shuffle'],
        explanation: '92 bpm with 58% pocket swing delays the e and a ghost snares without turning into a heavy shuffle.',
      },
    },
  },
];
