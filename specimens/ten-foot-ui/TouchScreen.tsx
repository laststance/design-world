import { Button } from '@base-ui/react/button'
import { useReducer } from 'react'
import type { FocusEvent, ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import {
  CONTROL_BASE_CLASS,
  CONTROL_CLASS,
  EYEBROW_CLASS,
  PAGE_COLUMN_CLASS,
} from '../shared/transport-class-names.ts'
import { useRovingRefs } from '../shared/use-roving-refs.ts'
import type { SpecimenProps } from '../specimen-state.ts'

import {
  CHANGE_LABEL_CLASS,
  CHANGE_ROW_CLASS,
  FEATURED_BUTTON_CLASS,
  FEATURED_PRIMARY_CLASS,
  FEATURED_SECONDARY_CLASS,
  NOW_STRIP_CLASS,
  PHONE_CLASS,
  POSTER_BASE_CLASS,
  POSTER_LIVE_CLASS,
  RAIL_CLASS,
  TAB_BAR_CLASS,
  TAB_CLASS,
} from './touch-class-names.ts'
import { startingTouchState, touchReducer } from './touch-model.ts'
import { TouchStateKey } from './TouchStateKey.tsx'
import { ROW_LABELS, posterBackground, tileOf, tilesOfRow } from './tv-data.ts'
import type { RowId } from './tv-data.ts'

/** The rows of posters the phone shows, in order. */
const POSTER_ROWS: readonly RowId[] = ['continue', 'fresh']

/** One line of the table of what changes: what it is about, and what each way does. */
interface Change {
  readonly topic: string
  readonly remote: string
  readonly touch: string
}

/** What changes between the TV with a remote and the same screen touched. */
const CHANGES: readonly Change[] = [
  {
    topic: 'Distance',
    remote:
      'About three metres away, from a sofa, so type is big and few things fit.',
    touch: "An arm's length, so type is small and many things fit.",
  },
  {
    topic: 'Input',
    remote: 'A d-pad, OK and Back. There is no pointer.',
    touch:
      'A finger or a mouse. Nothing has to be focused before it is pressed.',
  },
  {
    topic: 'Where you are',
    remote:
      'One tile wears a large ring and a lift, always, because nothing else says where you are.',
    touch:
      'No standing mark. A tile answers a press, and a mouse also gets a lift on hover.',
  },
  {
    topic: 'Edges',
    remote:
      'Key content stays inside a safe margin, since a TV may cut the edge off.',
    touch: 'No margin of that kind: rows run to the edge of the glass.',
  },
  {
    topic: 'Scrolling',
    remote: 'Moving the focus scrolls the row to keep it in view.',
    touch: 'A swipe scrolls the row, and the focus does not matter.',
  },
  {
    topic: 'Back',
    remote: "The remote's Back button. No button is drawn on the screen.",
    touch:
      'A visible Close button on the page, since a finger has no Back key.',
  },
]

/**
 * 10-foot UI, touched: the same made-up TV app as the remote variant, drawn for a handheld. The posters become buttons of
 * 144 by 96 px in rows that a swipe scrolls, the featured actions and the tab bar are 44 px or more tall, there is no safe
 * margin and no large focus ring, a mouse lifts a poster on hover, a finger sinks it on press, and a visible Close button
 * stands where the remote's Back was. Close hands the focus back to the control that opened the screen (a poster, Play,
 * My list or a tab), and while nothing shows it stays on the Tab path as a dashed, `aria-disabled` control. A table names
 * what changes, and a key names the states.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `ten-foot-ui--pointer-touch`.
 *
 * @param props - The state the specimen starts in: `open` starts with a poster showing, `closed` with none.
 * @returns The fake application with the handheld screen, the table of changes and the key.
 *
 * @example
 * ```tsx
 * <TouchScreen initialState="closed" />
 * ```
 */
export default function TouchScreen({
  initialState,
}: SpecimenProps): ReactElement {
  const [state, dispatch] = useReducer(
    touchReducer,
    initialState === 'open',
    startingTouchState,
  )
  const buttonClass = `${CONTROL_BASE_CLASS} ${CONTROL_CLASS}`
  // Each control that opens a tile is kept by the tile's id, so that Close can give the focus back to the one that did
  const { register, focusItem } = useRovingRefs()

  return (
    <AppScreen>
      <div className={PAGE_COLUMN_CLASS}>
        <header>
          <p className={EYEBROW_CLASS}>The same screen, touched</p>
          <h1 className="text-2xl font-semibold text-neutral-50">
            10-foot UI by pointer and touch
          </h1>
          <p
            data-specimen-intro
            className="mt-2 max-w-[572px] text-sm text-neutral-300"
          >
            Take the TV away and the same app is a phone app: nothing is ten
            feet off, nothing waits for a d-pad, and every poster is a button
            that a finger or a mouse presses.
          </p>
        </header>
        <div className="grid gap-6 lg:grid-cols-[24rem_1fr] lg:items-start">
          <section
            aria-label="Harbour TV on a handheld"
            className={PHONE_CLASS}
          >
            <div className="flex flex-col gap-2 px-4">
              <h2 className="text-2xl leading-none font-extrabold">
                Harbour Lights
              </h2>
              <p className="text-sm text-white/80">
                A ferry, a fog and one last crossing
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  className={`${FEATURED_BUTTON_CLASS} ${FEATURED_PRIMARY_CLASS}`}
                  data-specimen-start=""
                  onClick={() => {
                    dispatch({ type: 'select', id: 'hero-0' })
                  }}
                  ref={register('hero-0')}
                  type="button"
                >
                  Play
                </button>
                <button
                  className={`${FEATURED_BUTTON_CLASS} ${FEATURED_SECONDARY_CLASS}`}
                  onClick={() => {
                    dispatch({ type: 'select', id: 'hero-1' })
                  }}
                  ref={register('hero-1')}
                  type="button"
                >
                  My list
                </button>
              </div>
            </div>
            {POSTER_ROWS.map((row) => (
              <div className="flex flex-col gap-1" key={row}>
                <h3 className="px-4 text-base font-semibold">
                  {ROW_LABELS[row]}
                </h3>
                {/* A row scrolls sideways, and Firefox makes a box that scrolls a Tab stop of its own before the tiles in
                    it: the tiles are the stops (#1102) */}
                <div
                  className={RAIL_CLASS}
                  onFocus={(event) => {
                    revealTileInRow(event)
                  }}
                  tabIndex={-1}
                >
                  {tilesOfRow(row).map((tile) => (
                    <button
                      aria-disabled={tile.isDisabled ? 'true' : undefined}
                      className={`${POSTER_BASE_CLASS} ${POSTER_LIVE_CLASS}`}
                      data-selected={
                        state.openedId === tile.id ? 'true' : 'false'
                      }
                      data-tile={tile.id}
                      key={tile.id}
                      onClick={() => {
                        dispatch({ type: 'select', id: tile.id })
                      }}
                      ref={register(tile.id)}
                      style={{ background: posterBackground(tile.hue) }}
                      type="button"
                    >
                      <span className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                      <span className="relative">{tile.title}</span>
                      {state.openedId === tile.id ? (
                        <span className="absolute top-1.5 left-1.5 rounded-md bg-emerald-300 px-1.5 py-0.5 text-xs font-bold text-neutral-950">
                          Selected
                        </span>
                      ) : null}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <div className={NOW_STRIP_CLASS} data-now="">
              <span data-now-title="">
                {state.openedId === null
                  ? 'Nothing is showing'
                  : `Now showing: ${tileOf(state.openedId).title}`}
              </span>
              {/* Close is `aria-disabled` while nothing shows, so that it stays on the Tab path and keeps the focus a key press gave it */}
              <Button
                className={`${buttonClass} h-11`}
                disabled={state.openedId === null}
                focusableWhenDisabled
                onClick={() => {
                  // With nothing showing there is nothing to close
                  if (state.openedId === null) {
                    return
                  }
                  dispatch({ type: 'close' })
                  // The control that opened the screen takes the focus back, so that it does not fall to the page, and
                  // where it stands: a poster scrolled into view moved the page 354px under the pointer (#657)
                  focusItem(state.openedId, { preventScroll: true })
                }}
              >
                Close
              </Button>
            </div>
            <nav aria-label="Tabs" className={TAB_BAR_CLASS}>
              {tilesOfRow('nav').map((tile) => (
                <button
                  className={TAB_CLASS}
                  data-selected={state.openedId === tile.id ? 'true' : 'false'}
                  key={tile.id}
                  onClick={() => {
                    dispatch({ type: 'select', id: tile.id })
                  }}
                  ref={register(tile.id)}
                  type="button"
                >
                  {tile.title}
                </button>
              ))}
            </nav>
          </section>
          <section
            aria-labelledby="changes-heading"
            className="flex flex-col gap-3"
          >
            <h2
              className="text-base font-semibold text-neutral-50"
              id="changes-heading"
            >
              What changes
            </h2>
            <p
              className="rounded-lg border border-white/10 bg-neutral-900 px-3 py-2 text-sm text-neutral-100"
              data-message=""
              role="status"
            >
              {state.message}
            </p>
            <div
              aria-hidden="true"
              className="hidden px-3 text-xs font-semibold tracking-wide text-neutral-400 uppercase md:grid md:grid-cols-[9rem_1fr_1fr] md:gap-3"
            >
              <span>About</span>
              <span>With a remote</span>
              <span>Touched</span>
            </div>
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {CHANGES.map((change) => (
                <li className={CHANGE_ROW_CLASS} key={change.topic}>
                  <p className="text-sm font-semibold text-neutral-50">
                    {change.topic}
                  </p>
                  <p className="text-sm text-neutral-300">
                    <span className={CHANGE_LABEL_CLASS}>With a remote </span>
                    {change.remote}
                  </p>
                  <p className="text-sm text-neutral-300">
                    <span className={CHANGE_LABEL_CLASS}>Touched </span>
                    {change.touch}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        </div>
        <TouchStateKey />
      </div>
    </AppScreen>
  )
}

/**
 * Brings a poster tile that the keyboard gave the focus wholly into its row, at the tile's own snap position, when a part
 * of it lies past the row's edge (#1114).
 *
 * A row snaps each tile to its start, so the browser's own scroll to a focused tile, which goes only as far as the
 * nearest edge, snapped back and left a tile cut: by 8px at a phone's width in every engine, by 37px in Firefox at a
 * laptop's. A scroll to the tile's start lands on a snap position, where the tile stands whole (`DESIGN.md`, "a row that
 * a key brings into it stands whole"). A tile that stands whole already, and a focus that a mouse or a finger set going
 * (no ring), move nothing.
 *
 * Each row of the touched screen calls it on every focus inside it.
 *
 * @param event - The focus event the row received; its target is the tile that took the focus.
 */
function revealTileInRow(event: FocusEvent<HTMLDivElement>): void {
  const row = event.currentTarget
  const tile = event.target
  // Only the keyboard's focus on a tile of the row moves the row
  if (tile === row || !tile.matches(':focus-visible')) {
    return
  }
  const rowBox = row.getBoundingClientRect()
  const tileBox = tile.getBoundingClientRect()
  // A tile wholly inside its row is where the reader sees it already
  if (tileBox.left >= rowBox.left && tileBox.right <= rowBox.right) {
    return
  }
  tile.scrollIntoView({ block: 'nearest', inline: 'start' })
}
