import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { PickerPage } from '../shared/PickerPage.tsx'

import { ColumnStrip } from './ColumnStrip.tsx'
import { StateKey } from './StateKey.tsx'

/**
 * Column view, states: a made-up application's files in a column view. Choosing a folder lists what it holds in a new
 * column to its right, choosing a file previews it in a last column, and the chosen row stays marked in every column, so
 * that the whole path reads from left to right. The view is one Tab stop: the arrow keys move up and down inside a
 * column, right into the next column and left back to the row they came from, and a press or a tap chooses a row. The
 * columns keep one width at every window, so a long name ends in an ellipsis, and a path longer than the view scrolls it
 * sideways to keep the newest column in sight. A locked folder, an empty one and one whose rows take a moment show their
 * states live, and a key under the view names every state.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `column-view--states`. The state a
 * specimen starts in makes no difference to the view, so it takes no props.
 *
 * @returns The fake application with its column view and its key of states.
 *
 * @example
 * ```tsx
 * <States />
 * ```
 */
export default function States(): ReactElement {
  return (
    <AppScreen>
      <PickerPage
        lead="Choose a folder to list what it holds in a new column to its right, or a file to preview it. Arrow keys: Up and Down inside a column, Right into the next column, Left back."
        title="Project files"
      >
        <ColumnStrip />
        <StateKey />
      </PickerPage>
    </AppScreen>
  )
}
