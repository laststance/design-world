import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, ReactElement } from 'react'

import { AppTile } from './AppTile.tsx'
import { GRID_CLASS } from './class-names.ts'
import { nextTileIndex } from './grid-navigation.ts'
import { COLUMNS, WAFFLE_APPS } from './waffle-model.ts'
import type { AppId } from './waffle-model.ts'

/** What {@link AppGrid} shows and where a choice goes. */
interface AppGridProps {
  /** The id of the app the page shows, which its tile marks as current. */
  readonly currentAppId: AppId
  /** Called with the app's id when its tile is pressed or activated. */
  readonly onChoose: (appId: AppId) => void
}

/**
 * The panel's grid of tiles, three to a row, with one Tab stop and the arrow keys inside it (roving focus): the arrows
 * move over the grid, Home and End go to the first and the last tile, and a Tab leaves the grid. Enter and Space press
 * the tile as any button. It is a plain list of buttons, not a `menu`: a waffle's tiles are destinations, and a menu's
 * rules (typeahead, a closing Tab) would be wrong for them.
 *
 * When the tiles replace the placeholders of a slow connection, the focus the panel kept on itself moves onto the first
 * tile, so that the arrow keys work at once.
 *
 * The panel draws it when its apps are ready.
 *
 * @param props - The current app's id and the choice handler.
 * @returns The grid.
 *
 * @example
 * ```tsx
 * <AppGrid currentAppId="notes" onChoose={choose} />
 * ```
 */
export function AppGrid({
  currentAppId,
  onChoose,
}: AppGridProps): ReactElement {
  const [activeIndex, setActiveIndex] = useState(0)
  const gridRef = useRef<HTMLUListElement>(null)

  // Tiles that replace placeholders take the focus the panel itself was holding
  useEffect(() => {
    const grid = gridRef.current
    // Focus on the panel itself (its dialog) means the reader waited for the tiles
    if (
      grid !== null &&
      document.activeElement === grid.closest('[role="dialog"]')
    ) {
      grid.querySelector<HTMLElement>('[data-tile]')?.focus()
    }
  }, [])

  const moveFocus = (event: KeyboardEvent<HTMLUListElement>): void => {
    // A key with a modifier belongs to the browser (Alt+Left is Back)
    if (event.altKey || event.ctrlKey || event.metaKey) {
      return
    }
    const tiles = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>('[data-tile]'),
    )
    const index = tiles.findIndex((tile) => tile === event.target)
    // A key that came from outside a tile stays the page's
    if (index === -1) {
      return
    }
    const next = nextTileIndex(
      { index, columns: COLUMNS, count: tiles.length },
      event.key,
    )
    // A key the grid does not take stays the page's
    if (next === null) {
      return
    }
    event.preventDefault()
    setActiveIndex(next)
    tiles[next]?.focus()
  }

  return (
    <ul className={GRID_CLASS} onKeyDown={moveFocus} ref={gridRef}>
      {WAFFLE_APPS.map((app, index) => (
        <AppTile
          app={app}
          isCurrent={app.id === currentAppId}
          isStart={index === 0}
          isTabStop={index === activeIndex}
          key={app.id}
          onChoose={() => {
            onChoose(app.id)
          }}
          onFocusTile={() => {
            setActiveIndex(index)
          }}
        />
      ))}
    </ul>
  )
}
