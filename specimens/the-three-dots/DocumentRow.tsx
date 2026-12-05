import type { Dispatch, ReactElement } from 'react'

import type { SampleFile } from '../shared/sample-files.ts'

import {
  DOCUMENT_MARK_CLASS,
  ROW_CHOSEN_CLASS,
  ROW_CLASS,
  ROW_FACTS_CLASS,
  ROW_NAME_CLASS,
  ROW_STATUS_CLASS,
  ROW_TEXT_CLASS,
} from './class-names.ts'
import { DocumentMenu } from './DocumentMenu.tsx'
import { actionOf } from './documents-model.ts'
import type {
  ActionId,
  DotsOrientation,
  ListAction,
} from './documents-model.ts'

/** What {@link DocumentRow} shows and where its choices go. */
interface DocumentRowProps {
  /** The document the row shows. */
  readonly file: SampleFile
  /** Whether the row's menu is open. */
  readonly isMenuOpen: boolean
  /** The action just chosen in this row, or `null` when none was. */
  readonly chosenAction: ActionId | null
  /** How the dots of the row's button are drawn. */
  readonly orientation: DotsOrientation
  /** The element the row's menu is drawn in; `null` until the page has drawn it. */
  readonly container: HTMLElement | null
  /** Where the row's menu events go. */
  readonly dispatch: Dispatch<ListAction>
}

/**
 * One document of the list: its mark, its name, its facts (or the action just chosen, in words) and its three dots
 * menu at the end. The row that took the last choice is drawn with a green edge and says "chosen" under its name.
 *
 * The list draws one for each document.
 *
 * @param props - The document, whether its menu is open, the action just chosen, the dots' orientation, the element
 * the menu is drawn in and the dispatcher of the list's reducer.
 * @returns The row.
 *
 * @example
 * ```tsx
 * <DocumentRow chosenAction={null} container={box} dispatch={dispatch} file={file} isMenuOpen={false} orientation="horizontal" />
 * ```
 */
export function DocumentRow({
  file,
  isMenuOpen,
  chosenAction,
  orientation,
  container,
  dispatch,
}: DocumentRowProps): ReactElement {
  return (
    <li
      className={ROW_CLASS}
      data-chosen={chosenAction === null ? undefined : ''}
      data-document-id={file.id}
    >
      <span aria-hidden="true" className={DOCUMENT_MARK_CLASS} />
      <div className={ROW_TEXT_CLASS}>
        <p className={ROW_NAME_CLASS}>{file.name}</p>
        {/* The row that took the last choice says it in words instead of its facts */}
        {chosenAction === null ? (
          <p className={ROW_FACTS_CLASS}>
            {file.kind} · {file.edited}
          </p>
        ) : (
          <p className={ROW_CHOSEN_CLASS}>
            {actionOf(chosenAction).verb} chosen
          </p>
        )}
      </div>
      <span className={ROW_STATUS_CLASS}>{file.status}</span>
      <DocumentMenu
        container={container}
        file={file}
        isOpen={isMenuOpen}
        onChoose={(action) => {
          dispatch({ type: 'choose', documentId: file.id, action })
        }}
        onOpenChange={(isOpen, didChoose) => {
          dispatch({
            type: 'menu-open-change',
            documentId: file.id,
            isOpen,
            didChoose,
          })
        }}
        orientation={orientation}
      />
    </li>
  )
}
