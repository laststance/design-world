import { useState } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'

import {
  PACK_BANNER_CLASS,
  PACK_SWAP_ROW_CLASS,
  PACK_TEXT_BUTTON_CLASS,
} from './pack-class-names.ts'
import {
  isEscalationOffered,
  packsIn,
  remainingPacks,
  visiblePacks,
} from './pack-model.ts'
import { SMART_SELECT_STATES } from './pack-states.tsx'
import {
  ClearButton,
  FilterContext,
  MasterCheckbox,
  PackListMessage,
  PackPage,
  PackRows,
  PackSearchFields,
  PackSection,
  SelectedCount,
  SelectionActions,
} from './PackParts.tsx'
import { ScopeMenu } from './ScopeMenu.tsx'
import { usePackList } from './use-pack-list.ts'

/**
 * Bulk action bar, Smart select: the toolbar swap with two additions that answer "all of what?". An arrow beside the master
 * check box opens a menu that selects all the shown packs, none, the packs of one state (not linked, broken link) or the
 * packs of one shelf, with a count beside each. And when a search hides packs while every shown pack is ticked, a banner
 * under the row says so ("All 6 packs in this view are selected") and offers "Select all 24 packs", which ticks the hidden
 * ones too and clears the search. Delete keeps the count in its verb and asks a second question.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `bulk-action-bar--smart-select`.
 * The state a specimen starts in makes no difference to a list, so it takes no props.
 *
 * @returns The page with the swapping toolbar, the scope menu, the banner, the list, its live message and the key of states.
 *
 * @example
 * ```tsx
 * <SmartSelect />
 * ```
 */
export default function SmartSelect(): ReactElement {
  const { state, dispatch, count, returnFocusRef, onKeyDown } = usePackList()
  const hasBanner = isEscalationOffered(state)
  // The element inside the main area that the scope menu is drawn into
  const [popupHost, setPopupHost] = useState<HTMLDivElement | null>(null)
  return (
    <AppScreen>
      <div className="contents" ref={setPopupHost}>
        <PackPage
          lead="Type a search, tick the master box, and a banner offers every pack, not only the ones shown. The arrow beside the box selects by state or shelf."
          states={SMART_SELECT_STATES}
          title="Template packs"
        >
          <PackSection count={count} onKeyDown={onKeyDown}>
            <PackListMessage dispatch={dispatch} state={state} />
            <div
              aria-label={
                count === 0
                  ? 'Search and filter'
                  : 'Actions for the ticked packs'
              }
              className={PACK_SWAP_ROW_CLASS}
              role="group"
            >
              <MasterCheckbox
                dispatch={dispatch}
                ref={returnFocusRef}
                state={state}
              />
              <ScopeMenu dispatch={dispatch} host={popupHost} state={state} />
              {count === 0 ? (
                <PackSearchFields dispatch={dispatch} state={state} />
              ) : (
                <>
                  <SelectedCount state={state} />
                  {hasBanner ? null : <FilterContext state={state} />}
                  <SelectionActions dispatch={dispatch} state={state} />
                  <ClearButton dispatch={dispatch} isIcon />
                </>
              )}
            </div>
            {hasBanner ? (
              <div className={PACK_BANNER_CLASS} role="status">
                <p>
                  All {packsIn(visiblePacks(state).length)} in this view are
                  selected.
                </p>
                <button
                  className={PACK_TEXT_BUTTON_CLASS}
                  onClick={() => {
                    dispatch({ type: 'scope', scope: { kind: 'everything' } })
                  }}
                  type="button"
                >
                  Select all {packsIn(remainingPacks(state).length)}
                </button>
                <button
                  className={PACK_TEXT_BUTTON_CLASS}
                  onClick={() => {
                    dispatch({ type: 'clear' })
                  }}
                  type="button"
                >
                  Clear selection
                </button>
              </div>
            ) : null}
            <PackRows dispatch={dispatch} isCheckShown state={state} />
          </PackSection>
        </PackPage>
      </div>
    </AppScreen>
  )
}
