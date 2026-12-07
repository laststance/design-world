import type { ReactElement } from 'react'

/** The id of the sentence that says how to use the grid, which the grid names as its description. */
export const HELP_ID = 'sheet-help'

/** What {@link SheetHeader} draws. */
interface SheetHeaderProps {
  /** The name of the sheet's state: Idle, Selected cell, Editing and the others. */
  readonly phaseName: string
  /** The sentence the live region says: what the last change did. */
  readonly message: string
}

/**
 * The top of the specimen: its title, the sentences that say how to work the grid, and a status panel with the name of
 * the sheet's state and the live region that says each change in words. The panel keeps room for a long sentence, so
 * that a message that wraps never moves the grid under a pointer.
 *
 * The specimen draws it above its buttons.
 *
 * @param props - The state's name and the message of the live region.
 * @returns The header and the status panel.
 *
 * @example
 * ```tsx
 * <SheetHeader message="B2 is now 900." phaseName="Selected cell" />
 * ```
 */
export function SheetHeader({
  phaseName,
  message,
}: SheetHeaderProps): ReactElement {
  return (
    <>
      <header className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold text-neutral-50">
          Quarterly budget
        </h1>
        <p
          data-specimen-intro
          className="text-sm text-neutral-300"
          id={HELP_ID}
        >
          Arrow keys move and Shift with an arrow selects a block. Type to
          replace a cell; F2 or a double click edits it in place; Enter finishes
          and Escape cancels. A value that starts with = is a formula. Tab moves
          between cells once you have started and leaves the grid at the last
          one. By touch: tap to select, double tap to edit, Select range to
          extend.
        </p>
      </header>
      <div className="min-h-28 rounded-lg border border-white/10 bg-neutral-900 px-3 py-2 sm:min-h-20">
        <p className="text-xs text-neutral-300">
          State:{' '}
          <strong className="font-semibold text-neutral-50" data-sheet-phase="">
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
