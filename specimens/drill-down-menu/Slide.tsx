import { useEffect, useId, useReducer, useRef } from 'react'
import type { KeyboardEvent, ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { PickerPage } from '../shared/PickerPage.tsx'

import { FRAME_CLASS, MESSAGE_CLASS } from './class-names.ts'
import {
  PANELS,
  currentPanelId,
  frameHeight,
  initialMenuState,
  menuReducer,
} from './menu-model.ts'
import { MenuLevel } from './MenuLevel.tsx'
import { StateKey } from './StateKey.tsx'

/**
 * Drill-down menu, Sliding levels: a menu of supplies whose current list is replaced by the next level, which slides in
 * from the right. Each level has a title, and from the second on a Back button; the frame keeps the height of the
 * tallest level, so the page under it never moves. By mouse and by finger a press opens a level or chooses an item;
 * by keyboard the arrows move within a level, Right opens a level, Left, Backspace and Escape go back, the focus goes to
 * the first item of the new level and returns to the item that opened it. A disabled item says Unavailable. Under
 * reduced motion the levels change at once.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `drill-down-menu--sliding`. The
 * state a specimen starts in makes no difference to a menu, so it takes no props.
 *
 * @returns The page with the menu, its live message and the key of states.
 *
 * @example
 * ```tsx
 * <Slide />
 * ```
 */
export default function Slide(): ReactElement {
  const [state, dispatch] = useReducer(menuReducer, undefined, initialMenuState)
  const rootRef = useRef<HTMLDivElement>(null)
  const titleBase = useId()
  const { focusSerial, focusId, trail } = state
  const showingId = currentPanelId(trail)
  // The row that has the keyboard takes the focus after a move of the menu, and not before the first one
  useEffect(() => {
    // Nothing has moved yet, so the page's own focus stays where the reader left it
    if (focusSerial === 0) {
      return
    }
    rootRef.current
      ?.querySelector<HTMLElement>(
        `[data-panel="${showingId}"] [data-item-id="${focusId}"]`,
      )
      ?.focus({ preventScroll: true })
  }, [focusSerial, focusId, showingId])
  const leave = (event: KeyboardEvent<HTMLDivElement>): void => {
    // Escape goes back a level, and the specimen's frame leaves it alone while a level is open
    if (event.key === 'Escape' && trail.length > 0) {
      event.preventDefault()
      dispatch({ type: 'back' })
    }
  }
  return (
    <AppScreen>
      <PickerPage
        lead="Press an item with an arrow to slide its list in. Arrow keys move, Right opens, Left, Backspace and Escape go back."
        title="Studio supplies"
      >
        <section className="flex flex-col gap-2">
          <div
            className={FRAME_CLASS}
            data-open={trail.length > 0 ? '' : undefined}
            data-specimen-overlay=""
            onKeyDown={leave}
            ref={rootRef}
            style={{ height: frameHeight() }}
          >
            {PANELS.map((panel) => (
              <MenuLevel
                dispatch={dispatch}
                key={panel.id}
                panel={panel}
                state={state}
                titleId={`${titleBase}-${panel.id}`}
              />
            ))}
          </div>
          <p className={MESSAGE_CLASS} role="status">
            {state.message}
          </p>
        </section>
        <StateKey />
      </PickerPage>
    </AppScreen>
  )
}
