import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'

import { CREATE_INLINE_STATES } from './category-states.tsx'
import { CategoryCombobox } from './CategoryCombobox.tsx'
import { JournalPage, useCategories } from './CategoryParts.tsx'

/**
 * Combobox, Create inline: the journal's category control is a combobox. The field shows the active category with its dot;
 * pressing it or typing opens a list that narrows as the words are typed, and a name that is no category's yet adds a last
 * row, Create "name", which makes the category and switches to it in the same keystroke, so creating never leaves the
 * writing. No Create row is offered for a name that exists (whatever its case), and it is offered even while other
 * categories match. The arrow keys move the highlight, Enter takes it, Escape closes the list. This variant only creates:
 * renaming and deleting are not reachable from it, which is its honest limit.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `combobox--create-inline`. The state
 * a specimen starts in makes no difference to the combobox, so it takes no props.
 *
 * @returns The page with the journal, the combobox and the key of states.
 *
 * @example
 * ```tsx
 * <CreateInline />
 * ```
 */
export default function CreateInline(): ReactElement {
  const { state, dispatch } = useCategories()
  return (
    <AppScreen>
      <JournalPage
        control={<CategoryCombobox dispatch={dispatch} state={state} />}
        dispatch={dispatch}
        lead="Type a name that is not in the list and press Enter: it is created and chosen at once. Try Health, then Studio."
        state={state}
        states={CREATE_INLINE_STATES}
        title="Daybook"
      />
    </AppScreen>
  )
}
