import type { ReactElement } from 'react'

/** What {@link ListHeader} draws. */
interface ListHeaderProps {
  /** The name of the list's state: Rest, Menu open, Chosen or Empty list. */
  readonly phaseName: string
  /** The sentence the live region says: what the last open, choice or change did. */
  readonly message: string
  /** How many documents the list holds, which the heading says. */
  readonly count: number
}

/**
 * The top of the page: its title with the count of documents, the sentence that says how to open a menu, and a status
 * panel with the name of the list's state and the live region that says each choice in words. The panel keeps room for
 * the longest message, so that a message that wraps never moves the rows under the reader's pointer.
 *
 * The specimen draws it above the list.
 *
 * @param props - The state's name, the live region's message and the number of documents.
 * @returns The header and the status panel.
 *
 * @example
 * ```tsx
 * <ListHeader count={6} message="Menu closed." phaseName="Rest" />
 * ```
 */
export function ListHeader({
  phaseName,
  message,
  count,
}: ListHeaderProps): ReactElement {
  return (
    <>
      <header className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-xl font-semibold text-neutral-50">Documents</h1>
          <p className="text-sm text-neutral-400">
            {count === 1 ? '1 document' : `${String(count)} documents`}
          </p>
        </div>
        <p className="text-sm text-neutral-300">
          Each row has three dots at its end. Press them, or focus them and
          press Enter, to open the row&apos;s menu. The arrow keys move over the
          items and Escape closes it. An item that ends in an ellipsis, such as
          Rename…, needs a further answer from you before it is done.
        </p>
      </header>
      <div className="min-h-24 rounded-lg border border-white/10 bg-neutral-900 px-3 py-2 sm:min-h-20">
        <p className="text-xs text-neutral-300">
          State:{' '}
          <strong className="font-semibold text-neutral-50" data-list-phase="">
            {phaseName}
          </strong>
        </p>
        <p className="mt-1 text-sm text-neutral-100" role="status">
          {message}
        </p>
      </div>
    </>
  )
}
