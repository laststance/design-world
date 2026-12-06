import { useEffect } from 'react'
import type { ActionDispatch, KeyboardEvent, ReactElement } from 'react'

import { useReducedMotion } from '../shared/use-reduced-motion.ts'

import {
  FRAME_CLASS,
  NOW_SHOWING_CLASS,
  ROW_CLASS,
  ROW_LABEL_CLASS,
  SAFE_AREA_CAPTION_CLASS,
  SAFE_AREA_CLASS,
  SCREEN_WINDOW_CLASS,
} from './class-names.ts'
import { TileFace } from './TileFace.tsx'
import type { TileLook } from './TileFace.tsx'
import {
  HOME_TILE_ID,
  MIN_UNIT_PX,
  ROW_LABELS,
  SAFE_X,
  SAFE_Y,
  SCREEN_HEIGHT,
  SCREEN_WIDTH,
  tileOf,
} from './tv-data.ts'
import type { TvTile } from './tv-data.ts'
import { rowsOf } from './tv-model.ts'
import type { Direction, TvAction, TvState } from './tv-model.ts'
import { usePanToFocus } from './use-pan-to-focus.ts'

/** How far the focus ring nudges sideways when it hits an edge, in `em` of the screen. */
const NUDGE_EM = 0.9

/** How long the nudge takes, in milliseconds. */
const NUDGE_MS = 220

/** The keys the remote's arrows are on a keyboard. */
const ARROW_DIRECTIONS: Readonly<Record<string, Direction>> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
}

/** What {@link TvScreen} draws. */
interface TvScreenProps {
  /** The TV's state. */
  readonly state: TvState
  /** Sends a press to the TV's reducer. */
  readonly dispatch: ActionDispatch<[action: TvAction]>
}

/**
 * Works out the look of one tile from the TV's state.
 *
 * @param tile - The tile.
 * @param state - The TV's state.
 * @returns
 * - `selected` for the tile whose screen is showing
 * - `pressed` for the tile that OK is held down on
 * - `focused` or `focused-disabled` for the tile that has the focus
 * - `disabled` for a disabled tile that has no focus
 * - `rest` for every other tile
 *
 * @example
 * ```ts
 * lookOf(tileOf('hero-0'), initialTvState()) // => 'focused'
 * ```
 */
function lookOf(tile: TvTile, state: TvState): TileLook {
  // The tile whose screen is showing is selected
  if (state.openedId === tile.id) {
    return 'selected'
  }
  // The tile that OK is held down on is pressed
  if (state.pressedId === tile.id) {
    return 'pressed'
  }
  // The tile that has the focus wears the focus look, dashed if it is disabled
  if (state.focusedId === tile.id) {
    return tile.isDisabled ? 'focused-disabled' : 'focused'
  }
  return tile.isDisabled ? 'disabled' : 'rest'
}

/**
 * Turns a key press on the screen into what the remote would have sent: an arrow, OK held down, or Back.
 *
 * @param event - The key press.
 * @param dispatch - Sends the press to the TV's reducer.
 */
function onScreenKeyDown(
  event: KeyboardEvent<HTMLElement>,
  dispatch: ActionDispatch<[action: TvAction]>,
): void {
  const direction = ARROW_DIRECTIONS[event.key]
  // An arrow moves the focus, and must not scroll the page
  if (direction !== undefined) {
    event.preventDefault()
    dispatch({ type: 'move', direction })
    return
  }
  // OK is held down once, however long the key is held
  if (event.key === 'Enter') {
    event.preventDefault()
    // A held key repeats, and a repeat is no new press
    if (!event.repeat) {
      dispatch({ type: 'press' })
    }
  }
}

/** What {@link ScreenWords} draws. */
interface ScreenWordsProps {
  /** The left edge in units of the screen. */
  readonly x: number
  /** The top edge in units of the screen. */
  readonly y: number
  /** The size of the words in units of the screen. */
  readonly size: number
  /** The classes of the words. */
  readonly className: string
  /** The words. */
  readonly children: string
}

/**
 * Puts words on the screen at a place. The box is placed in the frame's unit, and the words are sized inside it: an `em`
 * is the font size of the element it is written on, so a place and a size on one element would stretch the place.
 *
 * The screen draws its featured title, its line and its row names with it.
 *
 * @param props - The place, the size, the classes and the words.
 * @returns The placed words.
 *
 * @example
 * ```tsx
 * <ScreenWords className="font-bold" size={7} x={9.6} y={17}>Harbour Lights</ScreenWords>
 * ```
 */
function ScreenWords({
  x,
  y,
  size,
  className,
  children,
}: ScreenWordsProps): ReactElement {
  return (
    <div
      className="absolute whitespace-nowrap"
      style={{ left: `${String(x)}em`, top: `${String(y)}em` }}
    >
      <p
        className={`leading-none ${className}`}
        style={{ fontSize: `${String(size)}em` }}
      >
        {children}
      </p>
    </div>
  )
}

/**
 * The home screen of a made-up TV app, as a grid that a remote's d-pad moves through. Its frame is 16 by 9 and drawn in
 * `em`, so every size in it follows the frame; its tiles are placed by their units, a row of posters scrolls to keep the
 * focused poster in view, a dashed line marks the safe margin, and the focused tile gets a big white ring and a lift.
 *
 * A unit is a 192nd of the window's width but never under 5.3125 px, so the smallest word is 13 px: below 1020 px the frame is
 * wider than the window, which scrolls sideways (a swipe or a wheel moves it) and follows the ring ({@link usePanToFocus}). The
 * window is the grid: it takes one Tab stop and keeps the focus on itself, drawing the focus ring on its own edge so that
 * the ring is in view at every pan, and it names the focused tile through `aria-activedescendant`. The arrows move, Enter
 * is OK, and Escape or Backspace is Back.
 *
 * The remote variant draws it, with the remote's buttons beside it.
 *
 * @param props - The TV's state and its dispatch.
 * @returns The screen.
 *
 * @example
 * ```tsx
 * <TvScreen dispatch={dispatch} state={state} />
 * ```
 */
export function TvScreen({ state, dispatch }: TvScreenProps): ReactElement {
  const isMotionReduced = useReducedMotion()
  const windowRef = usePanToFocus(state)

  // A press at an edge nudges the focused tile once, and never when motion is reduced
  useEffect(() => {
    // There is nothing to nudge before an edge is hit, or when motion is reduced
    if (state.edgeCount === 0 || isMotionReduced) {
      return
    }
    const focused = document.getElementById(`tile-${state.focusedId}`)
    // The focused tile may be gone, and a browser may be unable to animate
    if (focused === null || typeof focused.animate !== 'function') {
      return
    }
    const nudge = focused.animate(
      [
        { translate: '0 0' },
        { translate: `${String(NUDGE_EM)}em 0` },
        { translate: '0 0' },
      ],
      { duration: NUDGE_MS, easing: 'ease-out' },
    )
    return (): void => {
      nudge.cancel()
    }
  }, [state.edgeCount, state.focusedId, isMotionReduced])

  const opened = state.openedId === null ? null : tileOf(state.openedId)
  // Back has work to do unless the focus is on Home with nothing showing: Escape then belongs to the screen
  const hasBackToDo = opened !== null || state.focusedId !== HOME_TILE_ID

  return (
    <div
      aria-activedescendant={`tile-${state.focusedId}`}
      aria-label="TV home screen. Arrow keys move the focus, Enter is OK, Escape is Back."
      className={SCREEN_WINDOW_CLASS}
      data-specimen-start=""
      data-tv-window=""
      onKeyDown={(event) => {
        onScreenKeyDown(event, dispatch)
      }}
      onKeyUp={(event) => {
        // OK lets go: the tile that was held is selected
        if (event.key === 'Enter') {
          dispatch({ type: 'release' })
        }
      }}
      ref={windowRef}
      role="grid"
      tabIndex={0}
    >
      <div
        className={FRAME_CLASS}
        data-tv-frame=""
        style={{
          // One unit is a 192nd of the window, and never under 5.3125 px
          fontSize: `max(calc(100cqw / ${String(SCREEN_WIDTH)}), ${String(MIN_UNIT_PX)}px)`,
          // The frame is as wide as the window, and never narrower than 192 of those units; a width written as 192em would fall
          // short of the window by a pixel where a browser rounds the font size down
          width: `max(100cqw, ${String(SCREEN_WIDTH * MIN_UNIT_PX)}px)`,
        }}
      >
        {/* The featured title and the row names are the screen's words, drawn big; the rows hold what the remote can reach */}
        <div aria-hidden="true">
          <ScreenWords className="font-extrabold" size={7} x={SAFE_X} y={17}>
            Harbour Lights
          </ScreenWords>
          <ScreenWords className="text-white/80" size={3} x={SAFE_X} y={25.5}>
            A ferry, a fog and one last crossing
          </ScreenWords>
          {(['continue', 'fresh'] as const).map((row) => (
            <ScreenWords
              className={ROW_LABEL_CLASS}
              key={row}
              size={3}
              x={SAFE_X}
              y={row === 'continue' ? 43.5 : 72.5}
            >
              {ROW_LABELS[row]}
            </ScreenWords>
          ))}
        </div>
        {rowsOf().map(({ row, tiles }) => (
          <div
            aria-label={ROW_LABELS[row]}
            className={ROW_CLASS}
            key={row}
            role="row"
          >
            {tiles.map((tile) => (
              <TileFace
                aria-disabled={tile.isDisabled ? 'true' : undefined}
                aria-selected={state.focusedId === tile.id}
                data-tile={tile.id}
                id={`tile-${tile.id}`}
                key={tile.id}
                look={lookOf(tile, state)}
                role="gridcell"
                // The tile stands at its place in its row, and the row's scroll slides it (`translate`, which eases without a layout)
                style={{
                  left: `${String(tile.x)}em`,
                  translate: `${String(-state.scrolls[tile.row])}em 0`,
                  top: `${String(tile.y)}em`,
                  width: `${String(tile.width)}em`,
                  height: `${String(tile.height)}em`,
                }}
                tile={tile}
              />
            ))}
          </div>
        ))}
        {/* The safe margin: what a TV may cut off lies outside this line */}
        {state.isSafeAreaShown ? (
          <div
            aria-hidden="true"
            className={SAFE_AREA_CLASS}
            data-safe-area=""
            style={{
              left: `${String(SAFE_X)}em`,
              top: `${String(SAFE_Y)}em`,
              width: `${String(SCREEN_WIDTH - 2 * SAFE_X)}em`,
              height: `${String(SCREEN_HEIGHT - 2 * SAFE_Y)}em`,
            }}
          >
            <span className={SAFE_AREA_CAPTION_CLASS}>Safe margin 5%</span>
          </div>
        ) : null}
        {/* The screen that OK opened; it marks itself as an overlay, so that Escape closes it and does not leave the page */}
        {opened === null ? null : (
          <div
            aria-hidden="true"
            className={NOW_SHOWING_CLASS}
            data-now-showing=""
            data-open=""
            data-specimen-overlay=""
          >
            <p
              className="font-semibold text-white/70"
              style={{ fontSize: '3em' }}
            >
              Now showing
            </p>
            <p className="font-extrabold" style={{ fontSize: '8em' }}>
              {opened.title}
            </p>
            <p className="text-white/80" style={{ fontSize: '3em' }}>
              Back closes this screen
            </p>
          </div>
        )}
      </div>
      {/* While Back has something to do, Escape is the screen's and does not leave the specimen */}
      {hasBackToDo && opened === null ? (
        <span data-open="" data-specimen-overlay="" hidden />
      ) : null}
    </div>
  )
}
