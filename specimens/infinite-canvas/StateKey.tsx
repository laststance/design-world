import { memo } from 'react'
import type { ReactElement, ReactNode } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import { gridStyle } from './canvas-style.ts'
import {
  PINNED_NOTE_CLASS,
  PINNED_PANNING_CLASS,
  SAMPLE_CANVAS_CLASS,
  SAMPLE_NOTE_BASE_CLASS,
} from './class-names.ts'

/** The camera of a sample canvas at rest: the grid at its own size. */
const REST_VIEW = { x: 0, y: 0, zoom: 1 }

/** The camera of the zoomed sample: the grid twice as wide. */
const ZOOMED_VIEW = { x: 0, y: 0, zoom: 2 }

/** What {@link SampleCanvas} draws. */
interface SampleCanvasProps {
  /** The id the sample carries as `data-sample`, which the end-to-end spec finds it by. */
  readonly id: string
  /** What stands on the sample canvas. */
  readonly children: ReactNode
  /** The camera whose dot grid the sample draws; the rest view by default. */
  readonly view?: typeof REST_VIEW
  /** Extra classes that pin the canvas's own state. */
  readonly pinnedClass?: string
}

/**
 * A small canvas with its dot grid, for the state key: the same grid the real canvas draws, around a sample of one
 * state.
 *
 * @param props - The sample's id, what stands on it, its view and its pinned classes.
 * @returns The sample canvas.
 */
function SampleCanvas({
  id,
  children,
  view = REST_VIEW,
  pinnedClass = '',
}: SampleCanvasProps): ReactElement {
  return (
    <div
      className={`${SAMPLE_CANVAS_CLASS} ${pinnedClass}`}
      data-sample={id}
      style={gridStyle(view)}
    >
      {children}
    </div>
  )
}

/** What {@link SampleNote} draws. */
interface SampleNoteProps {
  /** The state the note is pinned in: a key of {@link PINNED_NOTE_CLASS}. It is also the note's `data-sample-note`. */
  readonly pinned: keyof typeof PINNED_NOTE_CLASS
}

/**
 * A note pinned in one state, for the state key: the look of a real note with the state held on by plain classes
 * instead of by the pointer, the keyboard or a selection.
 *
 * @param props - The state the note is pinned in.
 * @returns The sample note.
 */
function SampleNote({ pinned }: SampleNoteProps): ReactElement {
  return (
    <div
      className={`${SAMPLE_NOTE_BASE_CLASS} ${PINNED_NOTE_CLASS[pinned]}`}
      data-sample-note={pinned}
    >
      A note
    </div>
  )
}

/**
 * The four arrows of a move in every direction, drawn over the sample of a panned canvas.
 *
 * @returns The icon.
 */
function MoveIcon(): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className="absolute top-1 right-1 size-5 text-white"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      <path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3" />
    </svg>
  )
}

/**
 * The states of the board, named. The board above shows each of them as it happens; here each is held still beside
 * its name.
 */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'idle',
    name: 'Idle',
    description:
      'Nothing is selected and the view is at 100 percent: the objects wait where they were put.',
    sample: (
      <SampleCanvas id="idle">
        <SampleNote pinned="rest" />
      </SampleCanvas>
    ),
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over an object: its fill gets lighter and its border turns white. A touch screen has no hover.',
    sample: (
      <SampleCanvas id="hover">
        <SampleNote pinned="hover" />
      </SampleCanvas>
    ),
  },
  {
    id: 'focus',
    name: 'Focus',
    description:
      'The keyboard is on an object: a white ring stands off its edge, three pixels wide at every zoom.',
    sample: (
      <SampleCanvas id="focus">
        <SampleNote pinned="focus" />
      </SampleCanvas>
    ),
  },
  {
    id: 'selected',
    name: 'Selected',
    description:
      'The object is chosen: it has a white border and a white ring. The arrow keys move it, Delete removes it.',
    sample: (
      <SampleCanvas id="selected">
        <SampleNote pinned="selected" />
      </SampleCanvas>
    ),
  },
  {
    id: 'editing',
    name: 'Editing',
    description:
      "A note's text is open for typing, with a ring on the note. Escape finishes and the note keeps what was typed.",
    sample: (
      <SampleCanvas id="editing">
        <div
          className={`${SAMPLE_NOTE_BASE_CLASS} border-white bg-amber-50 outline-[3px] outline-offset-[5px] outline-white outline-solid`}
          data-sample-note="editing"
        >
          A note
          <span className="inline-block h-4 w-px bg-neutral-950" />
        </div>
      </SampleCanvas>
    ),
  },
  {
    id: 'dragging',
    name: 'Dragging',
    description:
      'A pointer carries the object: its border turns dashed and it turns a little see-through while it moves.',
    sample: (
      <SampleCanvas id="dragging">
        <SampleNote pinned="dragging" />
      </SampleCanvas>
    ),
  },
  {
    id: 'panning',
    name: 'Panning',
    description:
      'A pointer is down on the empty canvas and moves the view: the grid slides under the objects and the canvas border brightens.',
    sample: (
      <SampleCanvas id="panning" pinnedClass={PINNED_PANNING_CLASS}>
        <SampleNote pinned="rest" />
        <MoveIcon />
      </SampleCanvas>
    ),
  },
  {
    id: 'zoomed',
    name: 'Zoomed',
    description:
      'The zoom is not 100 percent: the dots of the grid spread or close up, and the level shows as a number in the toolbar.',
    sample: (
      <SampleCanvas id="zoomed" view={ZOOMED_VIEW}>
        <SampleNote pinned="rest" />
        <span className="absolute right-2 bottom-2 rounded-md bg-white/10 px-2 py-0.5 text-xs font-medium text-neutral-50">
          200%
        </span>
      </SampleCanvas>
    ),
  },
  {
    id: 'empty-canvas',
    name: 'Empty canvas',
    description:
      'No object is left: the canvas says so in words, keeps its grid and still pans and zooms.',
    sample: (
      <SampleCanvas id="empty-canvas">
        <p className="px-2 text-center text-sm text-neutral-300">
          Nothing on the canvas yet.
        </p>
      </SampleCanvas>
    ),
  },
]

/**
 * The key of the board's states: a list with a pinned sample of each state beside its name and a sentence. The board
 * above it is the real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised: a drag re-renders the board on every pointer move and
 * leaves the key alone. The specimen draws it under the canvas.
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
      intro="Every state of the whiteboard, held still and named. Use the canvas above to see each one as it happens."
      states={NAMED_STATES}
    />
  )
})
