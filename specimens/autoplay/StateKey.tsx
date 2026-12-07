import { memo } from 'react'
import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import { PHASE_NAMES, posterOf } from './autoplay-model.ts'
import type { ClipPhase } from './autoplay-model.ts'
import {
  KEY_TWO_COLUMNS_CLASS,
  SAMPLE_CLASS,
  SAMPLE_CLIP_CLASS,
  SAMPLE_CODE_CLASS,
  SAMPLE_CONTROL_CLASS,
  SAMPLE_DISC_CLASS,
  SAMPLE_POSTER_CLASS,
  SAMPLE_SQUARE_CLASS,
  SAMPLE_SQUARE_TURNED_CLASS,
} from './class-names.ts'

/** What {@link Sample} draws. */
interface SampleProps {
  /** The state the clip is held in: it says the poster words and the control. */
  readonly phase: ClipPhase
  /** The line under the picture: what tells the state apart. */
  readonly code: string
}

/**
 * A clip pinned in one state, for the state key: the clip as the page draws it (its square, its disc and, while it does
 * not move, its poster words), the control the state offers and the words that tell the state apart. It is a picture, so
 * it holds nothing that takes focus.
 *
 * @param props - The state and the line under the picture.
 * @returns The sample.
 */
function Sample({ phase, code }: SampleProps): ReactElement {
  const isPlaying = phase === 'playing'
  const poster = posterOf(phase)
  return (
    <div className={SAMPLE_CLASS}>
      <div className={SAMPLE_CLIP_CLASS}>
        <span
          className={
            isPlaying ? SAMPLE_SQUARE_TURNED_CLASS : SAMPLE_SQUARE_CLASS
          }
        />
        <span className={SAMPLE_DISC_CLASS} />
        {/* A clip that plays has no poster; one that does not move says why */}
        {poster === '' ? null : <p className={SAMPLE_POSTER_CLASS}>{poster}</p>}
      </div>
      <span className={SAMPLE_CONTROL_CLASS}>
        {isPlaying ? 'Pause the loop' : 'Play the loop'}
      </span>
      <code className={SAMPLE_CODE_CLASS}>{code}</code>
    </div>
  )
}

/** The four named states, each with its pinned sample. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'playing',
    name: PHASE_NAMES.playing,
    description:
      'The loop moves. It started by itself because the request was muted, and a Pause control is always there.',
    sample: <Sample code={'muted: granted\nplay() resolved'} phase="playing" />,
  },
  {
    id: 'paused',
    name: PHASE_NAMES.paused,
    description:
      'The reader pressed Pause. The picture stops where it is and the control becomes Play.',
    sample: <Sample code={'stopped by a press\nPlay offered'} phase="paused" />,
  },
  {
    id: 'blocked',
    name: PHASE_NAMES.blocked,
    description:
      'The request wanted sound with no press first, so the browser refused. The poster frame waits for a gesture.',
    sample: (
      <Sample code={'play() rejected\nNotAllowedError'} phase="blocked" />
    ),
  },
  {
    id: 'held',
    name: PHASE_NAMES.held,
    description:
      'The reader asked their system for less motion, so the loop does not start by itself.',
    sample: (
      <Sample code={'prefers-reduced-motion\nnot started'} phase="held" />
    ),
  },
]

/**
 * The key of the clip's four named states, held still and named, each with the words that tell it apart. The live clip
 * above is the real thing; this is the page naming what each look is.
 *
 * The specimen draws it under the facts. It never changes, so it is memoised.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <StateKey />
 * ```
 */
export const StateKey = memo(function StateKey(): ReactElement {
  return (
    // The shared list stands three in a row from 1024 px, which leaves the fourth state alone: two and two instead
    <div className={KEY_TWO_COLUMNS_CLASS}>
      <StateKeyList
        intro="Every state of the clip, held still and named. Choose a request, then Pause, Play and Sound above to put the live clip in each of them."
        states={NAMED_STATES}
      />
    </div>
  )
})
