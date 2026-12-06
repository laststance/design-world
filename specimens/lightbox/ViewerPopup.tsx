import { Dialog } from '@base-ui/react/dialog'
import type { Dispatch, KeyboardEvent, ReactElement } from 'react'

import { PANEL_TITLE_CLASS } from '../shared/class-names.ts'

import {
  BUTTON_CLASS,
  CONTROLS_CLASS,
  FRAME_CLASS,
  ICON_BUTTON_CLASS,
  SCRIM_CLASS,
  TONE_CLASS,
  VIEWER_CLASS,
  VIEWER_PICTURE_CLASS,
} from './gallery-class-names.ts'
import {
  canGoNext,
  canGoPrevious,
  canZoomIn,
  canZoomOut,
  counterOf,
  zoomOf,
} from './gallery-model.ts'
import type { Picture, ViewerAction, ViewerState } from './gallery-model.ts'
import { ZoomIcon } from './ZoomIcon.tsx'

/** What {@link ViewerControlButton} draws. */
interface ViewerControlButtonProps {
  /** The button's name: shown as words, or, with `icon`, said to a screen reader alone. */
  readonly label: string
  /** The icon the button shows in place of its words, or `undefined` for a button that shows them. */
  readonly icon?: ReactElement
  /** Whether the button has nothing to do now: it stays in the tab order and says so, instead of vanishing. */
  readonly isOff: boolean
  /** What the button asks of the viewer. */
  readonly action: ViewerAction
  /** The viewer's dispatch. */
  readonly dispatch: Dispatch<ViewerAction>
}

/**
 * One of the viewer's buttons (Previous, Next, Zoom in, Zoom out): 44 px tall, marked off with `aria-disabled` when it
 * has nothing to do, so a keyboard user who pressed it is not left without focus. Previous and Next show their words;
 * the two zoom buttons show an icon and keep their words for a screen reader, so that the row stays one row in a window
 * of 342 px.
 *
 * Drawn by {@link ViewerPopup}.
 *
 * @param props - The name, the icon, whether it is off, the action and the dispatch.
 * @returns The button.
 *
 * @example
 * ```tsx
 * <ViewerControlButton action={{ type: 'next' }} dispatch={dispatch} isOff={false} label="Next" />
 * ```
 */
function ViewerControlButton({
  label,
  icon,
  isOff,
  action,
  dispatch,
}: ViewerControlButtonProps): ReactElement {
  return (
    <button
      aria-disabled={isOff}
      className={icon === undefined ? BUTTON_CLASS : ICON_BUTTON_CLASS}
      onClick={() => {
        dispatch(action)
      }}
      type="button"
    >
      {icon}
      {/* An icon has no words of its own: the name is read, never shown */}
      {icon === undefined ? label : <span className="sr-only">{label}</span>}
    </button>
  )
}

/** What {@link ViewerPopup} draws and calls. */
interface ViewerPopupProps {
  /** The viewer's state. */
  readonly viewer: ViewerState
  /** The picture the viewer shows. */
  readonly picture: Picture
  /** Whether the gallery is the single-image form: no counter, no Previous, no Next. */
  readonly isSingle: boolean
  /** The viewer's dispatch. */
  readonly dispatch: Dispatch<ViewerAction>
  /** Gives the id of the tile that holds the picture last shown, which focus returns to. */
  readonly tileIdOf: (index: number) => string
}

/**
 * The viewer layered above the page: a scrim and a popup that holds the picture's title, its counter, Close, the
 * picture in a frame that scrolls once it is zoomed, and the row of Previous, Zoom out, Zoom in and Next. The arrow
 * keys go to the previous and the next picture except in the frame, where they scroll.
 *
 * Drawn by the gallery's main component inside its dialog.
 *
 * @param props - The state, the picture, the form, the dispatch and the tile lookup.
 * @returns The scrim and the popup.
 *
 * @example
 * ```tsx
 * <ViewerPopup dispatch={dispatch} isSingle={false} picture={picture} tileIdOf={tileIdOf} viewer={viewer} />
 * ```
 */
export function ViewerPopup({
  viewer,
  picture,
  isSingle,
  dispatch,
  tileIdOf,
}: ViewerPopupProps): ReactElement {
  const counter = counterOf(viewer)
  const onKeyDown = (event: KeyboardEvent<HTMLElement>): void => {
    // A zoomed picture's frame uses the arrow keys to scroll, so they are its own there
    const isInFrame =
      event.target instanceof HTMLElement &&
      event.target.hasAttribute('data-picture-frame')
    // In the frame the key is not ours
    if (isInFrame) {
      return
    }
    // Left goes to the picture before
    if (event.key === 'ArrowLeft') {
      dispatch({ type: 'previous' })
    }
    // Right goes to the picture after
    if (event.key === 'ArrowRight') {
      dispatch({ type: 'next' })
    }
  }
  return (
    <>
      <Dialog.Backdrop className={SCRIM_CLASS} />
      <Dialog.Popup
        className={VIEWER_CLASS}
        data-specimen-overlay=""
        finalFocus={() => document.getElementById(tileIdOf(viewer.index))}
        onKeyDown={onKeyDown}
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <Dialog.Title className={PANEL_TITLE_CLASS}>
              {picture.title}
            </Dialog.Title>
            <p className="text-sm text-neutral-300">{counter}</p>
          </div>
          <Dialog.Close className={BUTTON_CLASS} data-specimen-start="">
            Close
          </Dialog.Close>
        </div>
        <Dialog.Description className="sr-only">
          {picture.description}
        </Dialog.Description>
        <div
          aria-label="Picture, scrolls when zoomed in"
          className={FRAME_CLASS}
          data-picture-frame=""
          role="region"
          tabIndex={0}
        >
          <div
            aria-label={picture.description}
            className={`${VIEWER_PICTURE_CLASS} ${TONE_CLASS[picture.tone]}`}
            role="img"
            style={{ width: `${zoomOf(viewer) * 100}%` }}
          />
        </div>
        <div className={CONTROLS_CLASS}>
          <PreviousOrSpace
            dispatch={dispatch}
            isSingle={isSingle}
            viewer={viewer}
          />
          <div className="flex items-center gap-2">
            <ViewerControlButton
              action={{ type: 'zoom-out' }}
              dispatch={dispatch}
              icon={<ZoomIcon direction="out" />}
              isOff={!canZoomOut(viewer)}
              label="Zoom out"
            />
            <ViewerControlButton
              action={{ type: 'zoom-in' }}
              dispatch={dispatch}
              icon={<ZoomIcon direction="in" />}
              isOff={!canZoomIn(viewer)}
              label="Zoom in"
            />
          </div>
          <NextOrSpace
            dispatch={dispatch}
            isSingle={isSingle}
            viewer={viewer}
          />
        </div>
      </Dialog.Popup>
    </>
  )
}

/** What {@link PreviousOrSpace} and {@link NextOrSpace} draw. */
interface SideControlProps {
  /** The viewer's state. */
  readonly viewer: ViewerState
  /** Whether the gallery is the single-image form. */
  readonly isSingle: boolean
  /** The viewer's dispatch. */
  readonly dispatch: Dispatch<ViewerAction>
}

/**
 * The Previous button, or an empty space in the single-image form, which has nothing to go back to.
 *
 * @param props - The state, the form and the dispatch.
 * @returns The button or the space.
 */
function PreviousOrSpace({
  viewer,
  isSingle,
  dispatch,
}: SideControlProps): ReactElement {
  // One picture has no neighbour: the space keeps Zoom out and Zoom in where they are
  if (isSingle) {
    return <span />
  }
  return (
    <ViewerControlButton
      action={{ type: 'previous' }}
      dispatch={dispatch}
      isOff={!canGoPrevious(viewer)}
      label="Previous"
    />
  )
}

/**
 * The Next button, or an empty space in the single-image form.
 *
 * @param props - The state, the form and the dispatch.
 * @returns The button or the space.
 */
function NextOrSpace({
  viewer,
  isSingle,
  dispatch,
}: SideControlProps): ReactElement {
  // One picture has no neighbour
  if (isSingle) {
    return <span />
  }
  return (
    <ViewerControlButton
      action={{ type: 'next' }}
      dispatch={dispatch}
      isOff={!canGoNext(viewer)}
      label="Next"
    />
  )
}
