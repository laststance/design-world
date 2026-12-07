import { memo } from 'react'
import type { ReactElement } from 'react'

import { ControlFace } from '../shared/ControlFace.tsx'
import { ArrowIcon } from '../shared/popup-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  MINI_CAPTION_CLASS,
  MINI_FRAME_CLASS,
  MINI_FRAME_SMALL_CLASS,
  MINI_GRID_CLASS,
  MINI_OUTLINE_CLASS,
} from './class-names.ts'
import { POSTCARDS } from './postcards.ts'

/** The tile drawn small, in the picture of a view: a gradient and nothing else. */
const MINI_TILE_CLASS = 'block rounded-sm'

/** The same tile in the small frame, whose own corner is 4px: a corner of 2px is under it, as a tile inside a frame must be. */
const MINI_TILE_SMALL_CLASS = 'block rounded-xs'

/** What {@link MiniList} and {@link MiniDetail} draw. */
interface MiniViewProps {
  /** Whether the picture is the small one, for the pair of a plain swap. */
  readonly isSmall?: boolean
}

/**
 * A picture of the list view: six small tiles in a grid.
 *
 * @param props - Whether the picture is the small one.
 * @returns The picture.
 */
function MiniList({ isSmall = false }: MiniViewProps): ReactElement {
  return (
    <span className={isSmall ? MINI_FRAME_SMALL_CLASS : MINI_FRAME_CLASS}>
      <span className={MINI_GRID_CLASS}>
        {POSTCARDS.map((postcard) => (
          <span
            // The small frame has a smaller corner, so its tiles take a smaller one
            className={`${isSmall ? MINI_TILE_SMALL_CLASS : MINI_TILE_CLASS} ${postcard.tileClass}`}
            key={postcard.id}
          />
        ))}
      </span>
    </span>
  )
}

/**
 * A picture of the detail view: one large tile and two lines of words.
 *
 * @param props - Whether the picture is the small one.
 * @returns The picture.
 */
function MiniDetail({ isSmall = false }: MiniViewProps): ReactElement {
  return (
    <span className={isSmall ? MINI_FRAME_SMALL_CLASS : MINI_FRAME_CLASS}>
      <span
        // The small frame has a smaller corner, so its tile takes a smaller one
        className={`absolute inset-x-[6%] top-[8%] h-[50%] ${isSmall ? 'rounded-xs' : 'rounded'} ${POSTCARDS[0]?.tileClass ?? ''}`}
      />
      <span className="absolute top-[68%] left-[6%] block h-[8%] w-[35%] rounded bg-white/60" />
      <span className="absolute top-[82%] left-[6%] block h-[6%] w-[55%] rounded bg-white/25" />
    </span>
  )
}

/**
 * A picture of a transition half way: the place the tile left and the place it goes to are dashed outlines, and the tile
 * stands between them, half see-through, as the browser draws it while it moves.
 *
 * @returns The picture.
 */
function MiniRunning(): ReactElement {
  return (
    <span className={MINI_FRAME_CLASS}>
      <span
        className={`${MINI_OUTLINE_CLASS} top-2 left-2 h-6 w-8`}
        data-sample-outline="from"
      />
      <span
        className={`${MINI_OUTLINE_CLASS} top-1.5 right-1.5 h-12 w-[4.5rem]`}
        data-sample-outline="to"
      />
      <span
        className={`absolute top-1.5 left-9 block h-9 w-14 rounded opacity-70 ${POSTCARDS[0]?.tileClass ?? ''}`}
        data-sample-tile="moving"
      />
    </span>
  )
}

/** What {@link PlainSwap} draws. */
interface PlainSwapProps {
  /** The words under the picture: why the change had no animation. */
  readonly why: string
}

/**
 * A picture of a plain swap: the list and the detail view side by side with an arrow between, and the reason under them.
 * Nothing in it is half way, because a plain swap has no middle.
 *
 * @param props - The reason the change was a plain swap.
 * @returns The picture.
 */
function PlainSwap({ why }: PlainSwapProps): ReactElement {
  return (
    <span className="flex flex-col">
      <span className="flex items-center gap-1">
        <MiniList isSmall />
        {/* A drawn arrow, never a typed one: the machine's own face draws the character at its own width, which moved the picture beside it */}
        <ArrowIcon className="size-3 text-neutral-300" direction="right" />
        <MiniDetail isSmall />
      </span>
      <span className={MINI_CAPTION_CLASS}>{why}</span>
    </span>
  )
}

/**
 * The states of the view transition specimen, named. The gallery above shows each of them as it happens; here each is
 * held still beside its name.
 */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'list',
    name: 'List',
    description:
      'Six cards in a grid. Press one to open it. The tile of the card that was opened last carries the shared name.',
    sample: <MiniList />,
  },
  {
    id: 'detail',
    name: 'Detail',
    description:
      'One postcard, with a large tile at the top. It carries the same shared name, so it is the other end of the tile that was pressed.',
    sample: <MiniDetail />,
  },
  {
    id: 'transition-running',
    name: 'Transition running',
    description:
      'The browser has taken a picture of the old view and one of the new, and moves the shared tile from its old place to its new one while the rest fades. The cards and Back wait until it ends.',
    sample: <MiniRunning />,
  },
  {
    id: 'plain-swap-unsupported',
    name: 'Plain swap, unsupported',
    description:
      'The browser has no startViewTransition, or the reader pretends it has none. The new view comes at once and the page works the same.',
    sample: <PlainSwap why="at once" />,
  },
  {
    id: 'plain-swap-reduced-motion',
    name: 'Plain swap, reduced motion',
    description:
      'The reader asked their system for less motion, so the change is a plain swap even where the browser could animate it.',
    sample: <PlainSwap why="reduce" />,
  },
  {
    id: 'waiting',
    name: 'Waiting',
    description:
      'While a transition runs, the cards and Back are dashed and dim and stay on the Tab path; a press does nothing until it ends.',
    sample: <ControlFace icon="previous" label="Back" look="disabled" />,
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over a card or Back: its border gets lighter. A touch screen has no hover.',
    sample: <ControlFace icon="previous" label="Back" look="hover" />,
  },
  {
    id: 'focus',
    name: 'Focus',
    description:
      'The keyboard is on a card or Back: a white outline stands off its edge.',
    sample: <ControlFace icon="previous" label="Back" look="focus" />,
  },
  {
    id: 'press',
    name: 'Press',
    description:
      'A mouse button or a finger is down on a card or Back: its border gets brighter.',
    sample: <ControlFace icon="previous" label="Back" look="press" />,
  },
]

/**
 * The key of the view transition's states: a list with a held picture of each state beside its name and a sentence. The
 * gallery above it is the real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised: a change of view re-renders the page on its own and leaves
 * the key alone. The specimen draws it under the gallery.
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
      intro="Every state of the gallery, held still and named. Press a postcard above to see each one as it happens."
      states={NAMED_STATES}
    />
  )
})
