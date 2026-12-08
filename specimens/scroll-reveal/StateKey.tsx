import { memo } from 'react'
import type { ReactElement, ReactNode } from 'react'

import { ArrowIcon } from '../shared/popup-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'
import { TransportIcon } from '../shared/transport-icons.tsx'

import {
  PINNED_REPLAY_CLASS,
  SAMPLE_BAR_CLASS,
  SAMPLE_BLOCK_CLASS,
  SAMPLE_CORNER_CLASS,
  SAMPLE_FRAME_CLASS,
  SAMPLE_LOOK_CLASS,
  SAMPLE_REPLAY_BASE_CLASS,
  SAMPLE_TOP_CLASS,
} from './class-names.ts'

/** One block of a sample: where it stands and how it is drawn. */
interface SampleBlock {
  /** Where the block stands: a key of {@link SAMPLE_TOP_CLASS}. */
  readonly top: keyof typeof SAMPLE_TOP_CLASS
  /** How the block is drawn: a key of {@link SAMPLE_LOOK_CLASS}. */
  readonly look: keyof typeof SAMPLE_LOOK_CLASS
}

/** What {@link SampleFrame} draws. */
interface SampleFrameProps {
  /** The id the sample carries as `data-sample`, which the end-to-end spec finds it by. */
  readonly id: string
  /** The blocks the sample holds, top to bottom. */
  readonly blocks: readonly SampleBlock[]
  /** The arrow or the words in the sample's corner, or none. */
  readonly corner?: ReactNode
}

/**
 * A small frame with blocks pinned in one state, for the state key: each block is a small card in the place, and the
 * look, that the state gives it. It is a picture, so it holds nothing that takes focus.
 *
 * @param props - The sample's id, its blocks and its corner words.
 * @returns The sample frame.
 */
function SampleFrame({ id, blocks, corner }: SampleFrameProps): ReactElement {
  return (
    <div className={SAMPLE_FRAME_CLASS} data-sample={id}>
      {blocks.map((block) => (
        <div
          className={`${SAMPLE_BLOCK_CLASS} ${SAMPLE_TOP_CLASS[block.top]} ${SAMPLE_LOOK_CLASS[block.look]}`}
          key={block.top}
        >
          <span className="size-4 shrink-0 rounded-sm bg-white/40" />
          <span className="flex flex-1 flex-col gap-1">
            <span className={`${SAMPLE_BAR_CLASS} w-2/3`} />
            <span className={`${SAMPLE_BAR_CLASS} w-full`} />
          </span>
        </div>
      ))}
      {corner === undefined ? null : (
        <span className={SAMPLE_CORNER_CLASS}>{corner}</span>
      )}
    </div>
  )
}

/**
 * A sample of the Replay button pinned in one state: the button's shape and icon with the look the pointer or the
 * keyboard gives it, held on by plain classes.
 *
 * @param props - The sample's id and the pinned look: a key of {@link PINNED_REPLAY_CLASS}.
 * @returns The sample button.
 */
function SampleReplay({
  id,
  pinned,
}: {
  readonly id: string
  readonly pinned: keyof typeof PINNED_REPLAY_CLASS
}): ReactElement {
  return (
    <span
      className={`${SAMPLE_REPLAY_BASE_CLASS} ${PINNED_REPLAY_CLASS[pinned]}`}
      data-sample={id}
    >
      <TransportIcon name="replay" />
      Replay
    </span>
  )
}

/**
 * The states of the reveal, named. The page above shows each of them as it happens; here each is held still beside its
 * name. A waiting block is invisible on the real page, so its sample draws it as a faint ghost, and the place it will
 * rest in as a dashed outline.
 */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'waiting',
    name: 'Waiting',
    description:
      'A block below the fold is invisible and 24 px low. It takes its room, so nothing below it jumps when it arrives.',
    sample: (
      <SampleFrame
        blocks={[
          { top: 'first', look: 'solid' },
          { top: 'rest', look: 'outline' },
          { top: 'lowered', look: 'ghost' },
        ]}
        corner={<ArrowIcon className="size-3.5" direction="up" />}
        id="waiting"
      />
    ),
  },
  {
    id: 'revealing',
    name: 'Revealing',
    description:
      'The block crossed the trigger line near the bottom of the page: it fades up into its place in half a second, after the blocks before it.',
    sample: (
      <SampleFrame
        blocks={[
          { top: 'first', look: 'solid' },
          { top: 'rest', look: 'outline' },
          { top: 'halfway', look: 'fading' },
        ]}
        corner={<ArrowIcon className="size-3.5" direction="up" />}
        id="revealing"
      />
    ),
  },
  {
    id: 'revealed',
    name: 'Revealed',
    description:
      'The block is in its place and fully opaque. With Reveal once on, it stays like this for good.',
    sample: (
      <SampleFrame
        blocks={[
          { top: 'first', look: 'solid' },
          { top: 'rest', look: 'solid' },
        ]}
        id="revealed"
      />
    ),
  },
  {
    id: 'every-time',
    name: 'Reveal every time',
    description:
      'With Reveal once off, a block that leaves the view waits again, and fades up again the next time it comes in.',
    sample: (
      <SampleFrame
        blocks={[
          { top: 'above', look: 'ghost' },
          { top: 'rest', look: 'solid' },
        ]}
        corner={<TransportIcon name="replay" />}
        id="every-time"
      />
    ),
  },
  {
    id: 'replay',
    name: 'Replay',
    description:
      'Replay makes every block wait again and scrolls back to the top, so that the first blocks fade up once more.',
    sample: (
      <SampleFrame
        blocks={[
          { top: 'first', look: 'outline' },
          { top: 'rest', look: 'outline' },
        ]}
        corner={
          <>
            Replay <TransportIcon name="replay" />
          </>
        }
        id="replay"
      />
    ),
  },
  {
    id: 'before-the-script',
    name: 'Before the script runs',
    description:
      'Until the script has run, every block is shown, so a page whose script never comes loses nothing. Only then are the blocks below the fold hidden.',
    sample: (
      <SampleFrame
        blocks={[
          { top: 'first', look: 'solid' },
          { top: 'rest', look: 'solid' },
          { top: 'lowered', look: 'solid' },
        ]}
        id="before-the-script"
      />
    ),
  },
  {
    id: 'reduced-motion',
    name: 'Reduced motion',
    description:
      'With less motion asked for, every block is shown at once, in its place: nothing waits, fades or moves.',
    sample: (
      <SampleFrame
        blocks={[
          { top: 'first', look: 'solid' },
          { top: 'rest', look: 'solid' },
          { top: 'lowered', look: 'solid' },
        ]}
        corner="no fade"
        id="reduced-motion"
      />
    ),
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over Replay: its border and its surface get lighter. A touch screen has no hover.',
    sample: <SampleReplay id="hover" pinned="hover" />,
  },
  {
    id: 'focus',
    name: 'Focus',
    description:
      'The keyboard is on Replay, the switch or the page: a white outline stands off its edge.',
    sample: <SampleReplay id="focus" pinned="focus" />,
  },
  {
    id: 'press',
    name: 'Press',
    description:
      'A mouse button or a finger is down on Replay: it turns darker and its border brighter.',
    sample: <SampleReplay id="press" pinned="press" />,
  },
]

/**
 * The key of the reveal's states: a list with a pinned sample of each state beside its name and a sentence. The page
 * above it is the real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised: a scroll re-renders the page as blocks arrive and leaves
 * the key alone. The specimen draws it under the made-up page.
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
      intro="Every state of the reveal, held still and named. Scroll the page above to see each one as it happens."
      states={NAMED_STATES}
    />
  )
})
