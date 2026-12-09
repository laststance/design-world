import { Button } from '@base-ui/react/button'
import type { Dispatch, ReactElement } from 'react'

import { QUIET_BUTTON_CLASS } from '../shared/class-names.ts'

import {
  BOX_CLASS,
  COVER_CLASS,
  ERROR_TEXT_CLASS,
  HANDLE_CLASS,
  HANDLE_CURSORS,
  MARK_BASE_CLASS,
  MARK_SHAPE_CLASS,
  MARK_STATE_CLASS,
  SKELETON_CLASS,
  STAGE_CLASS,
  STAGE_ROOM_CLASS,
  STAGE_SVG_CLASS,
  STAGE_WELL_CLASS,
} from './class-names.ts'
import { HANDLE_IDS, frameOf } from './crop-geometry.ts'
import type { HandleId, Rect, Size } from './crop-geometry.ts'
import {
  HANDLE_NAMES,
  edgeValueOf,
  isEdgeHandle,
  snapshotOf,
} from './crop-model.ts'
import type { CropAction, CropState } from './crop-model.ts'
import { CropPicture, PICTURE_DESCRIPTION } from './CropPicture.tsx'
import { GRAB_ATTRIBUTE, useCropGestures } from './use-crop-gestures.ts'

/** The share of the window's height the stage may take, so that a tall picture still fits the screen. */
const STAGE_HEIGHT_SHARE = '62dvh'

/** Where each handle stands on the box, as the share of the box's width and height from its top left corner. */
const HANDLE_PLACES: Readonly<Record<HandleId, { x: number; y: number }>> = {
  nw: { x: 0, y: 0 },
  n: { x: 0.5, y: 0 },
  ne: { x: 1, y: 0 },
  e: { x: 1, y: 0.5 },
  se: { x: 1, y: 1 },
  s: { x: 0.5, y: 1 },
  sw: { x: 0, y: 1 },
  w: { x: 0, y: 0.5 },
}

/**
 * Writes a number of frame units as a share of the frame, for the percent that places an element on the stage.
 *
 * @param value - The length in frame units.
 * @param whole - The frame's length the same way.
 * @returns The percent, as a CSS length.
 *
 * @example
 * ```ts
 * percentOf(150, 1200) // => '12.5%'
 * ```
 */
function percentOf(value: number, whole: number): string {
  return `${String((value / whole) * 100)}%`
}

/** The tag of the shape each handle's mark takes: a bracket on a corner, a bar along an edge. */
function markShapeOf(handle: HandleId): string {
  // The left and right edges' bars stand upright, the top and bottom edges' lie flat, and a corner's is a square
  if (handle === 'w' || handle === 'e') {
    return MARK_SHAPE_CLASS.across
  }
  return handle === 'n' || handle === 's'
    ? MARK_SHAPE_CLASS.down
    : MARK_SHAPE_CLASS.corner
}

/** What {@link Shade} draws. */
interface ShadeProps {
  readonly box: Rect
  readonly frame: Size
  readonly stopped: CropState['stopped']
  readonly isHeld: boolean
  /** Whether the box is at its smallest size, which turns its outline amber. */
  readonly isAtMinimum: boolean
}

/**
 * The picture's overlay: the dim outside the crop box, the box's outline, its thirds, and a bar on each edge of the
 * image that held the box back. It is drawn in the frame's units, so it follows the box exactly at any width.
 *
 * @param props - The box, the frame, the edges that held the box back, whether a pointer holds it, and whether the box is
 * at its smallest size.
 * @returns The shapes, to put in the stage's `<svg>`.
 *
 * @example
 * ```tsx
 * <svg viewBox="0 0 1200 800"><Shade box={box} frame={frame} isAtMinimum={false} isHeld={false} stopped={[]} /></svg>
 * ```
 */
function Shade({
  box,
  frame,
  stopped,
  isHeld,
  isAtMinimum,
}: ShadeProps): ReactElement {
  const right = box.x + box.width
  const bottom = box.y + box.height
  const thirdX = box.width / 3
  const thirdY = box.height / 3
  const edgeLines: Readonly<
    Record<CropState['stopped'][number], [number, number, number, number]>
  > = {
    top: [0, 0, frame.width, 0],
    right: [frame.width, 0, frame.width, frame.height],
    bottom: [0, frame.height, frame.width, frame.height],
    left: [0, 0, 0, frame.height],
  }
  return (
    <>
      <path
        d={`M0 0H${String(frame.width)}V${String(frame.height)}H0ZM${String(box.x)} ${String(box.y)}V${String(bottom)}H${String(right)}V${String(box.y)}Z`}
        data-shade=""
        fill="black"
        fillOpacity="0.55"
        fillRule="evenodd"
      />
      <g
        className="stroke-white/35 data-held:stroke-white/80"
        data-held={isHeld ? '' : undefined}
        fill="none"
        strokeWidth="1"
      >
        {[1, 2].map((index) => (
          <path
            d={`M${String(box.x + thirdX * index)} ${String(box.y)}V${String(bottom)}M${String(box.x)} ${String(box.y + thirdY * index)}H${String(right)}`}
            key={index}
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </g>
      <rect
        data-minimum={isAtMinimum ? '' : undefined}
        fill="none"
        height={box.height}
        stroke={isAtMinimum ? '#fbbf24' : 'white'}
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
        width={box.width}
        x={box.x}
        y={box.y}
      />
      {stopped.map((edge) => {
        const [x1, y1, x2, y2] = edgeLines[edge]
        return (
          <line
            data-edge={edge}
            key={edge}
            stroke="#fbbf24"
            strokeWidth="8"
            vectorEffect="non-scaling-stroke"
            x1={x1}
            x2={x2}
            y1={y1}
            y2={y2}
          />
        )
      })}
    </>
  )
}

/** What {@link Handle} draws. */
interface HandleProps {
  readonly handle: HandleId
  readonly box: Rect
  readonly frame: Size
  readonly state: CropState
  /** The id of the element that says the crop, which every handle that is no slider takes as its description. */
  readonly readoutId: string
}

/**
 * One handle of the crop box. A handle on the middle of an edge is a slider in the sense of the WAI-ARIA Authoring
 * Practices (`role="slider"`, with its value, its limits and its orientation), and moves along its own axis; a handle on
 * a corner moves two axes, which no slider does, so it is a named group that takes the four arrows, described by the
 * sentence that says the crop.
 *
 * It stands on the box's corner or edge in a square of 24 px (44 px on a touch screen) and draws a smaller mark; a mouse,
 * a finger or a pen that goes down on the square resizes the box.
 *
 * @param props - The handle, the box, the frame, the state and the id of the readout.
 * @returns The handle.
 *
 * @example
 * ```tsx
 * <Handle box={box} frame={frame} handle="nw" readoutId="readout" state={state} />
 * ```
 */
function Handle({
  handle,
  box,
  frame,
  state,
  readoutId,
}: HandleProps): ReactElement {
  const place = HANDLE_PLACES[handle]
  const name = `Crop box ${HANDLE_NAMES[handle]}`
  const isResizing = state.gesture?.target === handle
  const common = {
    [GRAB_ATTRIBUTE]: handle,
    'aria-label': name,
    className: `${HANDLE_CLASS} ${HANDLE_CURSORS[handle]}`,
    'data-resizing': isResizing ? '' : undefined,
    style: {
      left: percentOf(box.x + box.width * place.x, frame.width),
      top: percentOf(box.y + box.height * place.y, frame.height),
    },
    tabIndex: 0,
  }
  const mark = (
    <span
      className={`${MARK_BASE_CLASS} ${MARK_STATE_CLASS} ${markShapeOf(handle)}`}
      data-mark=""
    />
  )
  // A handle on the middle of an edge is a slider with its own value
  if (isEdgeHandle(handle)) {
    const value = edgeValueOf(handle, snapshotOf(state))
    return (
      <div
        {...common}
        aria-orientation={
          handle === 'w' || handle === 'e' ? 'horizontal' : 'vertical'
        }
        aria-valuemax={value.greatest}
        aria-valuemin={value.least}
        aria-valuenow={value.now}
        aria-valuetext={value.text}
        role="slider"
      >
        {mark}
      </div>
    )
  }
  return (
    <div
      {...common}
      aria-describedby={readoutId}
      aria-roledescription="resize handle"
      role="group"
    >
      {mark}
    </div>
  )
}

/** What {@link CropStage} draws. */
interface CropStageProps {
  /** The cropper's state. */
  readonly state: CropState
  /** The cropper's dispatch. */
  readonly dispatch: Dispatch<CropAction>
  /** The id of the element that says the crop, which the box and the corners are described by. */
  readonly readoutId: string
  /** The id of the element that says which keys the stage takes, which the box is described by. */
  readonly helpId: string
}

/**
 * The stage: the picture in its frame with the crop box over it. The box moves by a mouse, a finger or a pen (and by the
 * arrow keys, 10 units each and 50 with Shift), the eight handles resize it, two fingers pinch the zoom, and Escape
 * calls a drag off. While the picture loads or has failed, a cover stands where it was, with Retry on a failure.
 *
 * The box is a named group that takes the four arrows (a box moves along two axes, which no slider does); it is described
 * by the sentence that says the crop and by the line of keys. The stage lets the page scroll under a finger, except on the
 * box and on a handle. It stands in a margin ({@link STAGE_ROOM_CLASS}) and does not clip, so a handle on the picture's
 * edge keeps the whole of its press.
 *
 * @param props - The state, the dispatch and the ids of the readout and the help line.
 * @returns The stage.
 *
 * @example
 * ```tsx
 * <CropStage dispatch={dispatch} helpId="help" readoutId="readout" state={state} />
 * ```
 */
export function CropStage({
  state,
  dispatch,
  readoutId,
  helpId,
}: CropStageProps): ReactElement {
  const frame = frameOf(state.view.turns)
  const handlers = useCropGestures(state, frame.width, dispatch)
  const isReady = state.image === 'ready'
  const { box } = state
  return (
    <div className={STAGE_ROOM_CLASS}>
      <div className={STAGE_WELL_CLASS}>
        <div
          {...handlers}
          aria-busy={state.image === 'loading'}
          className={STAGE_CLASS}
          data-crop-stage=""
          data-dragging={state.gesture === null ? undefined : ''}
          data-open={state.gesture === null ? undefined : ''}
          data-specimen-overlay=""
          style={{
            aspectRatio: `${String(frame.width)} / ${String(frame.height)}`,
            width: `min(100%, calc(${String(frame.width / frame.height)} * min(100cqw, ${STAGE_HEIGHT_SHARE})))`,
          }}
        >
          <svg
            aria-label={PICTURE_DESCRIPTION}
            className={STAGE_SVG_CLASS}
            role="img"
            viewBox={`0 0 ${String(frame.width)} ${String(frame.height)}`}
          >
            <CropPicture frame={frame} view={state.view} />
            {isReady ? (
              <Shade
                box={box}
                frame={frame}
                isAtMinimum={state.atMinimum}
                isHeld={state.gesture !== null}
                stopped={state.stopped}
              />
            ) : null}
          </svg>
          {isReady ? (
            <>
              <div
                {...{ [GRAB_ATTRIBUTE]: 'move' }}
                aria-describedby={`${readoutId} ${helpId}`}
                aria-label="Crop box"
                aria-roledescription="movable crop box"
                className={BOX_CLASS}
                data-dragging={
                  state.gesture?.target === 'move' ? '' : undefined
                }
                data-specimen-start=""
                role="group"
                style={{
                  left: percentOf(box.x, frame.width),
                  top: percentOf(box.y, frame.height),
                  width: percentOf(box.width, frame.width),
                  height: percentOf(box.height, frame.height),
                }}
                tabIndex={0}
              />
              {HANDLE_IDS.map((handle) => (
                <Handle
                  box={box}
                  frame={frame}
                  handle={handle}
                  key={handle}
                  readoutId={readoutId}
                  state={state}
                />
              ))}
            </>
          ) : (
            <Cover dispatch={dispatch} image={state.image} />
          )}
        </div>
      </div>
    </div>
  )
}

/** What {@link Cover} draws. */
interface CoverProps {
  readonly image: CropState['image']
  readonly dispatch: Dispatch<CropAction>
}

/**
 * What stands where the picture was while it is not there: a pulsing block that says it is loading, or the failure with a
 * Retry button.
 *
 * @param props - Whether the picture is loading or failed, and the dispatch that Retry starts a load with.
 * @returns The cover.
 *
 * @example
 * ```tsx
 * <Cover dispatch={dispatch} image="error" />
 * ```
 */
function Cover({ image, dispatch }: CoverProps): ReactElement {
  // A picture that is on its way shows a pulse and says so
  if (image === 'loading') {
    return (
      <div className={COVER_CLASS} data-cover="loading">
        <div aria-hidden="true" className={SKELETON_CLASS} />
        <p className="text-sm text-neutral-300">Loading the image…</p>
      </div>
    )
  }
  return (
    <div className={COVER_CLASS} data-cover="error">
      <p className={ERROR_TEXT_CLASS}>The image could not be loaded.</p>
      <Button
        className={QUIET_BUTTON_CLASS}
        data-specimen-start=""
        onClick={() => {
          dispatch({ type: 'reload' })
        }}
      >
        Retry
      </Button>
    </div>
  )
}
