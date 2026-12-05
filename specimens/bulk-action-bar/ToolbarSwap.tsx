import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'

import { PACK_SWAP_ROW_CLASS } from './pack-class-names.ts'
import { TOOLBAR_SWAP_STATES } from './pack-states.tsx'
import {
  MasterCheckbox,
  PackListMessage,
  PackPage,
  PackRows,
  PackSearchFields,
  PackSection,
  SwapRowActions,
  SwapRowText,
} from './PackParts.tsx'
import { usePackList } from './use-pack-list.ts'

/**
 * Bulk action bar, Toolbar swap: a list of made-up packs whose toolbar row holds a master check box and the search. The
 * moment one pack is ticked the same row, at the same height, swaps the search for the count ("3 selected"), a chip that
 * names the search the count belongs to, Copy to… and Delete with the count in the verb, and a cross that clears. The
 * row has one line from 768 px and two below it, the search over the shelf and then the count over the actions, so that
 * it is as tall swapped as it was, on a phone too. Every
 * row has its own check box all the time, Shift-pressing a second box ticks the range between them, Ctrl or Command with
 * A ticks every shown pack and Escape puts the swap away. Delete asks a second question in the row, with the focus on
 * Cancel, and says how many locked packs it will leave alone.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `bulk-action-bar--toolbar-swap`.
 * The state a specimen starts in makes no difference to a list, so it takes no props.
 *
 * @returns The page with the swapping toolbar, the list, its live message and the key of states.
 *
 * @example
 * ```tsx
 * <ToolbarSwap />
 * ```
 */
export default function ToolbarSwap(): ReactElement {
  const { state, dispatch, count, returnFocusRef, onKeyDown } = usePackList()
  return (
    <AppScreen>
      <PackPage
        lead="Tick a pack and the search row turns into the count and the actions, in the same row at the same height. Clear, Escape or unticking the last pack brings the search back."
        states={TOOLBAR_SWAP_STATES}
        title="Template packs"
      >
        <PackSection count={count} onKeyDown={onKeyDown}>
          <PackListMessage dispatch={dispatch} state={state} />
          <div
            aria-label={
              count === 0 ? 'Search and filter' : 'Actions for the ticked packs'
            }
            className={PACK_SWAP_ROW_CLASS}
            role="group"
          >
            <MasterCheckbox
              dispatch={dispatch}
              ref={returnFocusRef}
              state={state}
            />
            {count === 0 ? (
              <PackSearchFields
                dispatch={dispatch}
                isShelfBelow
                state={state}
              />
            ) : (
              <>
                <SwapRowText state={state} />
                <SwapRowActions dispatch={dispatch} state={state} />
              </>
            )}
          </div>
          <PackRows dispatch={dispatch} isCheckShown state={state} />
        </PackSection>
      </PackPage>
    </AppScreen>
  )
}
