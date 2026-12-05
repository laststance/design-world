import type { ReactElement } from 'react'

import { APP_GLYPHS } from './app-glyphs.ts'
import {
  GLYPH_CLASS,
  LOCKED_GLYPH_CLASS,
  TILE_CLASS,
  TILE_NAME_CLASS,
  TILE_NOTE_CLASS,
  TONE_CLASS,
} from './class-names.ts'
import type { WaffleApp } from './waffle-model.ts'

/** What {@link TileFace} draws. */
interface TileFaceProps {
  /** The app the tile stands for. */
  readonly app: WaffleApp
  /** Whether it is the app the page shows, which the tile says in a word. */
  readonly isCurrent: boolean
}

/**
 * Gives the word under a tile's name: Locked for an app the plan lacks, Current for the app on screen, and nothing for
 * the rest, whose room the tile keeps.
 *
 * @param app - The app.
 * @param isCurrent - Whether it is the app on screen.
 * @returns The word, or an empty string.
 */
function noteOf(app: WaffleApp, isCurrent: boolean): string {
  // A locked app says so first: it cannot be the current one
  if (app.isLocked) {
    return 'Locked'
  }
  return isCurrent ? 'Current' : ''
}

/**
 * The inside of a tile: the app's icon in its coloured square, its name and the word under it. The real tile and the
 * samples of the state key both draw it, so that they cannot drift apart.
 *
 * @param props - The app and whether it is the current one.
 * @returns The tile's content.
 *
 * @example
 * ```tsx
 * <TileFace app={WAFFLE_APPS[0]} isCurrent />
 * ```
 */
export function TileFace({ app, isCurrent }: TileFaceProps): ReactElement {
  return (
    <>
      <span
        aria-hidden="true"
        className={`${GLYPH_CLASS} ${TONE_CLASS[app.tone]} ${app.isLocked ? LOCKED_GLYPH_CLASS : ''}`}
      >
        <svg
          className="size-6"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.8"
          viewBox="0 0 24 24"
        >
          {APP_GLYPHS[app.id].map((path) => (
            <path d={path} key={path} />
          ))}
        </svg>
      </span>
      <span className={TILE_NAME_CLASS}>{app.name}</span>
      <span className={TILE_NOTE_CLASS}>{noteOf(app, isCurrent)}</span>
    </>
  )
}

/** What {@link AppTile} draws and where its press goes. */
interface AppTileProps {
  /** The app the tile stands for. */
  readonly app: WaffleApp
  /** Whether it is the app the page shows. */
  readonly isCurrent: boolean
  /** Whether the tile is the grid's Tab stop: the others are reached by the arrow keys. */
  readonly isTabStop: boolean
  /** Whether the reader's work starts here while the panel is open. */
  readonly isStart: boolean
  /** Called when the tile takes the focus, by a press, a Tab or an arrow key. */
  readonly onFocusTile: () => void
  /** Called when the tile is pressed or activated by Enter or Space. */
  readonly onChoose: () => void
}

/**
 * One tile of the panel: a button with the app's icon over its name. The current app is `aria-current`; a locked app
 * is `aria-disabled` but keeps its place in the focus order, so that the keyboard finds it, hears that it is locked and
 * is told so when it presses it, instead of the tile vanishing from the Tab order.
 *
 * The panel's grid draws one for each app.
 *
 * @param props - The app, whether it is current, whether it is the Tab stop, whether the work starts here and the two
 * handlers.
 * @returns The tile, inside its list item.
 *
 * @example
 * ```tsx
 * <AppTile app={app} isCurrent={false} isStart isTabStop onChoose={choose} onFocusTile={focus} />
 * ```
 */
export function AppTile({
  app,
  isCurrent,
  isTabStop,
  isStart,
  onFocusTile,
  onChoose,
}: AppTileProps): ReactElement {
  return (
    <li>
      <button
        aria-current={isCurrent ? 'true' : undefined}
        aria-disabled={app.isLocked ? 'true' : undefined}
        className={TILE_CLASS}
        data-specimen-start={isStart ? '' : undefined}
        data-tile={app.id}
        onClick={onChoose}
        onFocus={onFocusTile}
        tabIndex={isTabStop ? 0 : -1}
        type="button"
      >
        <TileFace app={app} isCurrent={isCurrent} />
      </button>
    </li>
  )
}
