import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { ArrowIcon } from '../shared/popup-icons.tsx'

import {
  PACK_COUNT_RIGHT_CLASS,
  PACK_SORT_CLASS,
  PACK_STICKY_HEADER_CLASS,
  PACK_STICKY_ROWS_CLASS,
  PACK_STICKY_SCROLLER_CLASS,
  PACK_STICKY_TOOLBAR_CLASS,
} from './pack-class-names.ts'
import { packsIn, visiblePacks } from './pack-model.ts'
import { STICKY_HEADER_STATES } from './pack-states.tsx'
import {
  ClearButton,
  HeaderDeleteWords,
  MasterCheckbox,
  PackListMessage,
  PackPage,
  PackRows,
  PackSearchFields,
  PackSection,
  SelectedCount,
  SelectionActions,
} from './PackParts.tsx'
import { usePackList } from './use-pack-list.ts'

/**
 * Bulk action bar, Sticky header: a list of made-up packs with its search on top and, right over the rows, a header row
 * that stays at the top of the scroll area, like the header of a database table: the master check box, a Name button
 * that sorts the list and the count of packs. Nothing above the header changes, so the search stays in use while packs
 * are ticked. Ticking a pack swaps the header's own row for the count, Copy to… and Delete with the count in the verb,
 * and a Clear button with its key, in one line of the same height: below 768 px the two actions and Clear are icons,
 * which keep their words as their names. Delete asks again with Delete and Cancel, Cancel where Delete stood, and the
 * question's words beside them, or under the row on a phone. The row check boxes show on hover and stay in sight once
 * anything is ticked. Shift-pressing a second box ticks the range, Ctrl or Command with A ticks every shown pack and
 * Escape puts the selection away.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `bulk-action-bar--sticky-header`.
 * The state a specimen starts in makes no difference to a list, so it takes no props.
 *
 * @returns The page with the sticky toolbar and header, the list, its live message and the key of states.
 *
 * @example
 * ```tsx
 * <StickyHeader />
 * ```
 */
export default function StickyHeader(): ReactElement {
  const { state, dispatch, count, returnFocusRef, onKeyDown } = usePackList()
  const shown = visiblePacks(state).length
  return (
    <AppScreen mainClassName={PACK_STICKY_SCROLLER_CLASS}>
      <PackPage
        lead="Scroll the list: the header stays. Tick a pack and the header turns into the count and the actions in the same line, while the search above it keeps working."
        states={STICKY_HEADER_STATES}
        title="Template packs"
      >
        <PackSection count={count} onKeyDown={onKeyDown}>
          <PackListMessage dispatch={dispatch} state={state} />
          <div className={PACK_STICKY_TOOLBAR_CLASS}>
            <PackSearchFields dispatch={dispatch} state={state} />
          </div>
          <div
            aria-label={
              count === 0 ? 'List header' : 'Actions for the ticked packs'
            }
            className={PACK_STICKY_HEADER_CLASS}
            role="group"
          >
            <MasterCheckbox
              dispatch={dispatch}
              ref={returnFocusRef}
              state={state}
            />
            {count === 0 ? (
              <>
                <button
                  aria-label={
                    state.isAscending
                      ? 'Sort by name, A to Z'
                      : 'Sort by name, Z to A'
                  }
                  className={PACK_SORT_CLASS}
                  onClick={() => {
                    dispatch({ type: 'sort' })
                  }}
                  type="button"
                >
                  Name
                  <span aria-hidden="true">
                    <ArrowIcon
                      className="size-3.5"
                      direction={state.isAscending ? 'down' : 'up'}
                    />
                  </span>
                </button>
                <p className={PACK_COUNT_RIGHT_CLASS}>{packsIn(shown)}</p>
              </>
            ) : (
              <>
                <SelectedCount state={state} />
                {/* Delete's question stands its words apart, and each answer shares a cell with the action it replaces,
                    Cancel in Delete's from 768 px; below it the icons stay 44 px and Cancel, wider than the bin, ends where
                    the bin ended: the confirming Delete came under the pointer that had just pressed Delete (#657, #1104) */}
                <HeaderDeleteWords state={state} />
                <SelectionActions
                  dispatch={dispatch}
                  isCompact
                  isTextApart
                  state={state}
                />
                <ClearButton dispatch={dispatch} isCompact />
              </>
            )}
          </div>
          <div className={PACK_STICKY_ROWS_CLASS}>
            <PackRows
              dispatch={dispatch}
              isCheckShown={count > 0}
              state={state}
            />
          </div>
        </PackSection>
      </PackPage>
    </AppScreen>
  )
}
