import { memo } from 'react'
import type { ReactElement, ReactNode } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  BOX_CLASS,
  COVER_CLASS,
  ERROR_TEXT_CLASS,
  MARK_BASE_CLASS,
  MARK_SHAPE_CLASS,
  PINNED_MARK_CLASS,
  RATIO_CLASS,
  SKELETON_CLASS,
} from './class-names.ts'

/** What {@link MiniStage} draws. */
interface MiniStageProps {
  /** The id the sample carries as `data-sample`, which the end-to-end spec finds it by. */
  readonly id: string
  /** The mini stage's contents: the box, handles and the like, placed in it. */
  readonly children: ReactNode
  /** What the sample adds to the mini stage's own look: a border on the edge the box is held against. */
  readonly extraClass?: string
}

/**
 * A small stage held still, for the state key: a dusk-coloured field with a 3:2 shape, in which each sample puts a crop
 * box and its handles. It draws no picture; the state is what the sample shows.
 *
 * @param props - The sample's id, its contents and what it adds to its look.
 * @returns The mini stage.
 *
 * @example
 * ```tsx
 * <MiniStage id="idle"><SampleBox /></MiniStage>
 * ```
 */
function MiniStage({
  id,
  children,
  extraClass = '',
}: MiniStageProps): ReactElement {
  return (
    <div
      className={`relative aspect-[3/2] w-full overflow-hidden rounded-[10px] border border-white/15 bg-linear-to-b from-indigo-900 via-purple-700 to-orange-400 ${extraClass}`}
      data-sample={id}
    >
      {children}
    </div>
  )
}

/** The handles a sample shows, each with the left and top of its place on the sample's box and its shape. */
const SAMPLE_HANDLES = [
  { id: 'nw', left: '0%', top: '0%', shape: MARK_SHAPE_CLASS.corner },
  { id: 'n', left: '50%', top: '0%', shape: MARK_SHAPE_CLASS.down },
  { id: 'ne', left: '100%', top: '0%', shape: MARK_SHAPE_CLASS.corner },
  { id: 'e', left: '100%', top: '50%', shape: MARK_SHAPE_CLASS.across },
  { id: 'se', left: '100%', top: '100%', shape: MARK_SHAPE_CLASS.corner },
  { id: 's', left: '50%', top: '100%', shape: MARK_SHAPE_CLASS.down },
  { id: 'sw', left: '0%', top: '100%', shape: MARK_SHAPE_CLASS.corner },
  { id: 'w', left: '0%', top: '50%', shape: MARK_SHAPE_CLASS.across },
] as const

/** What {@link SampleBox} draws. */
interface SampleBoxProps {
  /** Which handle is pinned in a state, and which state: the others rest. */
  readonly pinned?: {
    readonly handle: (typeof SAMPLE_HANDLES)[number]['id']
    readonly state: keyof typeof PINNED_MARK_CLASS
  }
  /** Whether the box is held by a pointer, which lights its surface. */
  readonly isDragging?: boolean
  /** The box's place in the mini stage, as classes. */
  readonly placeClass?: string
  /** Whether the box is at its smallest size, which turns its outline amber. */
  readonly isAtMinimum?: boolean
}

/**
 * A crop box held still, for the state key: the outline, the surface and the eight handles' marks, with one of them
 * pinned in a state the pointer or the keyboard makes. The box takes the real box's classes, so that a lit surface is
 * the real one.
 *
 * @param props - The pinned handle, whether the box is held, its place, and whether it is at its smallest size.
 * @returns The box.
 *
 * @example
 * ```tsx
 * <SampleBox pinned={{ handle: 'nw', state: 'hover' }} />
 * ```
 */
function SampleBox({
  pinned,
  isDragging = false,
  placeClass = 'left-[12%] top-[14%] h-[72%] w-[76%]',
  isAtMinimum = false,
}: SampleBoxProps): ReactElement {
  return (
    <div
      className={`${BOX_CLASS} ${placeClass} border-2 ${isAtMinimum ? 'border-amber-400' : 'border-white'}`}
      data-dragging={isDragging ? '' : undefined}
    >
      {SAMPLE_HANDLES.map((handle) => (
        <span
          className={`${MARK_BASE_CLASS} ${handle.shape} absolute -translate-x-1/2 -translate-y-1/2 ${PINNED_MARK_CLASS[pinned?.handle === handle.id ? pinned.state : 'rest']}`}
          data-sample-mark={handle.id}
          key={handle.id}
          style={{ left: handle.left, top: handle.top }}
        />
      ))}
    </div>
  )
}

/** The pills of the samples that stand for a control: a ratio, checked and not. */
function SampleControls({
  isDisabled,
}: {
  readonly isDisabled: boolean
}): ReactElement {
  return (
    <div className="flex flex-wrap gap-2" data-sample="disabled">
      <span
        className={RATIO_CLASS}
        data-checked=""
        data-disabled={isDisabled ? '' : undefined}
      >
        Free
      </span>
      <span className={RATIO_CLASS} data-disabled={isDisabled ? '' : undefined}>
        1:1
      </span>
      <span className={RATIO_CLASS} data-disabled={isDisabled ? '' : undefined}>
        16:9
      </span>
    </div>
  )
}

/**
 * The states of the specimen, named. The stage and the controls above show each of them as it is used; here each is
 * held still beside its name.
 */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'idle',
    name: 'Idle',
    description:
      'The crop box stands inside the picture with an outline, its thirds and eight handles; the area outside it is dimmed.',
    sample: (
      <MiniStage id="idle">
        <SampleBox />
      </MiniStage>
    ),
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over a handle: its mark grows and turns fully white. A touch screen has no hover.',
    sample: (
      <MiniStage id="hover">
        <SampleBox pinned={{ handle: 'nw', state: 'hover' }} />
      </MiniStage>
    ),
  },
  {
    id: 'focus',
    name: 'Focus',
    description:
      'The keyboard is on a handle, on the box or on a slider: a sky-blue outline stands off the mark. The arrows then move or resize.',
    sample: (
      <MiniStage id="focus">
        <SampleBox pinned={{ handle: 'se', state: 'focus' }} />
      </MiniStage>
    ),
  },
  {
    id: 'dragging',
    name: 'Dragging',
    description:
      'The crop box is being moved by a pointer: its surface lights up, its thirds turn brighter and the header says Dragging.',
    sample: (
      <MiniStage id="dragging">
        <SampleBox isDragging />
      </MiniStage>
    ),
  },
  {
    id: 'resizing',
    name: 'Resizing',
    description:
      'A handle is pressed and dragged: its mark stays lit and large for as long as the press lasts while the box grows or shrinks, and the header says Resizing. A press on a handle starts a resize at once.',
    sample: (
      <MiniStage id="resizing">
        <SampleBox pinned={{ handle: 'e', state: 'resizing' }} />
      </MiniStage>
    ),
  },
  {
    id: 'at-the-edge',
    name: 'At the edge (clamped)',
    description:
      'The box was asked to go past the picture and stays against it: an amber bar shows on that edge, and the message names the edge.',
    sample: (
      <MiniStage
        extraClass="border-l-[6px] border-l-amber-400"
        id="at-the-edge"
      >
        <SampleBox placeClass="left-0 top-[14%] h-[72%] w-[76%]" />
      </MiniStage>
    ),
  },
  {
    id: 'minimum',
    name: 'Smallest size',
    description:
      'The box was asked to shrink below the least it may be (300 units on each side) and stays at that size: its outline turns amber, the header says Smallest size and the message says so.',
    sample: (
      <MiniStage id="minimum">
        <SampleBox
          isAtMinimum
          placeClass="left-[38%] top-[34%] h-[30%] w-[24%]"
        />
      </MiniStage>
    ),
  },
  {
    id: 'disabled',
    name: 'Disabled',
    description:
      'The controls cannot be used: they are dimmed and take no press. This is so while the picture loads or has failed, and Reset is so while the crop is the starting crop.',
    sample: <SampleControls isDisabled />,
  },
  {
    id: 'loading',
    name: 'Loading (the image not ready)',
    description:
      'The picture is on its way: a pulsing block and the words Loading the image stand where it was, and the box and the controls wait.',
    sample: (
      <MiniStage id="loading">
        <div className={`${COVER_CLASS} gap-1`}>
          <div className={SKELETON_CLASS} />
        </div>
      </MiniStage>
    ),
  },
  {
    id: 'error',
    name: 'Error (the image failed)',
    description:
      'The picture could not be loaded: a red message and a Retry button stand where it was, and Retry starts the load again.',
    sample: (
      <MiniStage id="error">
        <div className={`${COVER_CLASS} gap-1`}>
          <p className={ERROR_TEXT_CLASS}>Could not load.</p>
        </div>
      </MiniStage>
    ),
  },
  {
    id: 'applied',
    name: 'Applied',
    description:
      'Apply was pressed: the result of the crop shows under the preview with its size, and the header says Applied until the crop changes.',
    sample: (
      <MiniStage id="applied">
        <SampleBox
          isDragging
          placeClass="left-[28%] top-[28%] h-[44%] w-[44%]"
        />
      </MiniStage>
    ),
  },
]

/**
 * The key of the specimen's states: a list with a pinned sample of each state beside its name and a sentence. The stage
 * and the controls above it are the real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised: every move of the box re-renders the page and leaves the
 * key alone. The specimen draws it under the stage and the controls.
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
      intro="Every state of the stage and its controls, held still and named. Use the stage above to see each one as it happens."
      states={NAMED_STATES}
    />
  )
})
