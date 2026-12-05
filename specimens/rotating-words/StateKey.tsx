import { memo } from 'react'
import type { ReactElement } from 'react'

import { ControlFace } from '../shared/ControlFace.tsx'
import type { ControlFaceProps } from '../shared/ControlFace.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'
import {
  SAMPLE_CONTROLS_CLASS,
  SAMPLE_TAG_CLASS,
} from '../shared/transport-class-names.ts'

import {
  PINNED_HERO_CLASS,
  SAMPLE_HEADLINE_CLASS,
  SAMPLE_HERO_CLASS,
  SAMPLE_POINTER_CLASS,
} from './class-names.ts'
import { WORDS } from './rotation-model.ts'
import { WordSlot } from './WordSlot.tsx'

/** What {@link SampleBlock} draws. */
interface SampleBlockProps {
  /** The id the sample carries as `data-sample`, which the end-to-end spec finds it by. */
  readonly id: string
  /** The index of the word on show. */
  readonly index: number
  /** Whether the list is one word. */
  readonly isSingle?: boolean
  /** What holds the rotation on the block: a key of {@link PINNED_HERO_CLASS}. */
  readonly hold?: keyof typeof PINNED_HERO_CLASS
  /** The name of the state, written on the block. */
  readonly tag: string
  /** Whether a pointer is drawn on the headline. */
  readonly hasPointer?: boolean
  /** The faces of the controls, in order. */
  readonly faces: readonly ControlFaceProps[]
}

/**
 * A small copy of the rotating headline's block, held in one state: the headline with its slot, the name of the state
 * as a word, and the controls in the look that state gives them.
 *
 * @param props - The sample's id, word, hold, tag and faces.
 * @returns The sample.
 */
function SampleBlock({
  id,
  index,
  isSingle = false,
  hold = 'none',
  tag,
  hasPointer = false,
  faces,
}: SampleBlockProps): ReactElement {
  return (
    <div
      className={`${SAMPLE_HERO_CLASS} ${PINNED_HERO_CLASS[hold]}`}
      data-sample={id}
    >
      <p className={SAMPLE_HEADLINE_CLASS}>
        Made for{' '}
        <WordSlot index={index} words={isSingle ? WORDS.slice(0, 1) : WORDS} />
      </p>
      <span className={SAMPLE_TAG_CLASS}>{tag}</span>
      <div className={SAMPLE_CONTROLS_CLASS}>
        {faces.map((face) => (
          <ControlFace key={`${face.icon}-${face.look}`} {...face} />
        ))}
      </div>
      {hasPointer ? (
        <svg
          aria-hidden="true"
          className={SAMPLE_POINTER_CLASS}
          fill="currentColor"
          stroke="#0a0a0a"
          strokeLinejoin="round"
          strokeWidth={1.5}
          viewBox="0 0 24 24"
        >
          <path d="M5 3l14 8-6 1.5L10 19z" />
        </svg>
      ) : null}
    </div>
  )
}

/** The three buttons on a block that rotates: Previous, Pause and Next. */
const ROTATING_FACES: readonly ControlFaceProps[] = [
  { icon: 'previous', look: 'rest' },
  { icon: 'pause', label: 'Pause', look: 'rest' },
  { icon: 'next', look: 'rest' },
]

/**
 * The states of the rotating headline, named. The headline above shows each of them as it is used; here each is held
 * still beside its name.
 */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'playing',
    name: 'Playing',
    description:
      'Every 2.4 seconds the word slides up and out while the next one rises into its place.',
    sample: (
      <SampleBlock
        faces={ROTATING_FACES}
        id="playing"
        index={1}
        tag="Playing"
      />
    ),
  },
  {
    id: 'paused',
    name: 'Paused',
    description:
      'The reader pressed Pause: the word stays, the button says Play, and nothing moves until it is pressed.',
    sample: (
      <SampleBlock
        faces={[
          { icon: 'previous', look: 'rest' },
          { icon: 'play', label: 'Play', look: 'rest' },
          { icon: 'next', look: 'rest' },
        ]}
        id="paused"
        index={1}
        tag="Paused"
      />
    ),
  },
  {
    id: 'held-by-pointer',
    name: 'Held by pointer',
    description:
      'A mouse rests on the headline: its border gets lighter and the word stays until the pointer leaves.',
    sample: (
      <SampleBlock
        faces={ROTATING_FACES}
        hasPointer
        hold="pointer"
        id="held-by-pointer"
        index={1}
        tag="Held by pointer"
      />
    ),
  },
  {
    id: 'held-by-focus',
    name: 'Held by focus',
    description:
      'The keyboard is on one of the controls: the border turns blue, a white outline stands off the button, and the word stays until Play is pressed or the focus leaves.',
    sample: (
      <SampleBlock
        faces={[
          { icon: 'previous', look: 'rest' },
          { icon: 'pause', label: 'Pause', look: 'focus' },
          { icon: 'next', look: 'rest' },
        ]}
        hold="focus"
        id="held-by-focus"
        index={1}
        tag="Held by focus"
      />
    ),
  },
  {
    id: 'single-word',
    name: 'Single word',
    description:
      'With one word there is nothing to swap, so the word stands still and the three buttons are dashed and dim.',
    sample: (
      <SampleBlock
        faces={[
          { icon: 'previous', look: 'disabled' },
          { icon: 'pause', label: 'Pause', look: 'disabled' },
          { icon: 'next', look: 'disabled' },
        ]}
        id="single-word"
        index={0}
        isSingle
        tag="Single word"
      />
    ),
  },
  {
    id: 'reduced-motion',
    name: 'Reduced motion',
    description:
      'When the system asks for less motion the first word waits, nothing slides, and Next and Previous step by hand; Play is still there.',
    sample: (
      <SampleBlock
        faces={[
          { icon: 'previous', look: 'rest' },
          { icon: 'play', label: 'Play', look: 'rest' },
          { icon: 'next', look: 'rest' },
        ]}
        id="reduced-motion"
        index={0}
        tag="Reduced motion"
      />
    ),
  },
  {
    id: 'button-hover',
    name: 'Button hover',
    description:
      'The pointer is over a control: its border and surface get lighter. A touch screen has no hover.',
    sample: (
      <div className={SAMPLE_CONTROLS_CLASS} data-sample="button-hover">
        <ControlFace icon="pause" label="Pause" look="hover" />
      </div>
    ),
  },
  {
    id: 'button-press',
    name: 'Button press',
    description:
      'A mouse button or a finger is down on a control: its surface turns darker and its border brighter.',
    sample: (
      <div className={SAMPLE_CONTROLS_CLASS} data-sample="button-press">
        <ControlFace icon="pause" label="Pause" look="press" />
      </div>
    ),
  },
]

/**
 * The key of the headline's states: a list with a pinned sample of each state beside its name and a sentence. The
 * headline above it is the real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised: a word that swaps re-renders the headline every few
 * seconds and leaves the key alone. The specimen draws it under the controls.
 *
 * @returns The key.
 *
 * @example
 * ```tsx
 * <StateKey />
 * ```
 */
export const StateKey = memo(function StateKey(): ReactElement {
  return (
    <StateKeyList
      intro="Every state of the rotating headline, held still and named. Use the headline above to see each one as it happens."
      states={NAMED_STATES}
    />
  )
})
