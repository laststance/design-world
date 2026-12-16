import { useState } from 'react'
import type { KeyboardEvent, ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'

import {
  FLOATING_BAR_ACTIONS_CLASS,
  FLOATING_BAR_CLASS,
  FLOATING_BAR_CROSS_CLASS,
  LIST_FOCUS_CLASS,
} from './class-names.ts'
import { PACK_TOOLBAR_CLASS } from './pack-class-names.ts'
import { FLOATING_BAR_STATES } from './pack-states.tsx'
import {
  ClearButton,
  FloatingBarWords,
  PackListMessage,
  PackPage,
  PackRows,
  PackSearchFields,
  PackSection,
  SelectionActions,
} from './PackParts.tsx'
import { useBarExit } from './use-bar-exit.ts'
import { usePackList } from './use-pack-list.ts'

/**
 * Finds the pack a key press is about when no pointer is on a row: the row the keyboard is inside.
 *
 * @param target - The element the key press came from.
 * @returns The pack's id, or `null` when the key came from outside every row.
 */
function packIdOf(target: EventTarget): string | null {
  return target instanceof Element
    ? (target.closest('[data-pack]')?.getAttribute('data-pack') ?? null)
    : null
}

/**
 * Bulk action bar, Floating bar: a list of made-up packs with its search on top that never changes. A row shows its
 * check box only while the pointer is on it, the keyboard is inside it or the pack is ticked, and a touch screen shows
 * them all. Ticking a pack makes a bar rise at the bottom centre with the count, Copy to… and Delete with the count in
 * the verb and a cross, and the end of the list keeps room for it. Below 30rem the count and the cross share the bar's
 * first row and the two actions its second, as two equal halves. While Delete asks, its question and what it will do
 * take the count's place, its answers the actions' places (Delete, then Cancel where Delete stood, each in a cell as
 * wide as the wider of the action and the answer) and the cross keeps its own, so that the press moves no control of
 * the bar and a second press anywhere Delete stood answers Cancel (#1079). The bar leaves as it came, sinking and
 * fading over the same 150 ms (with no motion it is gone at once), and is out of reach while it goes; the list takes
 * the focus back from a button of the bar that goes. The x key ticks or unticks the row under the pointer, or the row
 * the keyboard is in. Shift-pressing a second box ticks a range, Ctrl or Command with A ticks every shown pack and
 * Escape puts the bar away.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `bulk-action-bar--floating-bar`.
 * The state a specimen starts in makes no difference to a list, so it takes no props.
 *
 * @returns The page with the list, the bar while something is ticked, its live message and the key of states.
 *
 * @example
 * ```tsx
 * <FloatingBar />
 * ```
 */
export default function FloatingBar(): ReactElement {
  const { state, dispatch, count, returnFocusRef, onKeyDown } =
    usePackList<HTMLDivElement>()
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  // The bar stays on the page while it leaves, drawn from the selection it was last drawn from
  const { shown: barState, isLeaving } = useBarExit(state, count > 0)
  const onKeys = (event: KeyboardEvent<HTMLElement>): void => {
    onKeyDown(event)
    const isTyping =
      event.target instanceof HTMLInputElement ||
      event.target instanceof HTMLSelectElement
    // The x key ticks the row under the pointer, else the row the keyboard is in, unless a field is being typed in
    if (event.key === 'x' && !isTyping) {
      const id = hoveredId ?? packIdOf(event.target)
      // A key press with no row to act on does nothing
      if (id !== null) {
        dispatch({ type: 'toggle', id })
      }
    }
  }
  return (
    <AppScreen>
      <PackPage
        hasFloatingBar
        lead="Tick a pack and a bar rises at the bottom. Check boxes show under the pointer, and the x key ticks the row you are on."
        states={FLOATING_BAR_STATES}
        title="Template packs"
      >
        <PackSection count={count} onKeyDown={onKeys}>
          <PackListMessage dispatch={dispatch} state={state} />
          <div className={PACK_TOOLBAR_CLASS}>
            <PackSearchFields dispatch={dispatch} state={state} />
          </div>
          {/* The list takes the focus back when Copy to…, Delete or Clear takes the bar away from under it: the bar has
              no check box of the page to hand it to, and the focus fell to the page's body (#657) */}
          <div className={LIST_FOCUS_CLASS} ref={returnFocusRef} tabIndex={-1}>
            <PackRows
              dispatch={dispatch}
              isCheckShown={false}
              onHover={(id, isOver) => {
                setHoveredId(isOver ? id : null)
              }}
              state={state}
            />
          </div>
          {barState === null ? null : (
            <div
              aria-label="Actions for the ticked packs"
              className={FLOATING_BAR_CLASS}
              data-leaving={isLeaving ? '' : undefined}
              inert={isLeaving}
              role="region"
            >
              <FloatingBarWords state={barState} />
              {/* While Delete asks, its answers take the actions' cells, Cancel where Delete stood, and the cross keeps its own */}
              <div className={FLOATING_BAR_ACTIONS_CLASS}>
                <SelectionActions
                  dispatch={dispatch}
                  isTextApart
                  state={barState}
                />
              </div>
              <ClearButton
                className={FLOATING_BAR_CROSS_CLASS}
                dispatch={dispatch}
                isIcon
              />
            </div>
          )}
        </PackSection>
      </PackPage>
    </AppScreen>
  )
}
