import type { ReactElement, ReactNode } from 'react'

import { STATUS_LABEL_CLASS, STATUS_LINE_CLASS } from './popup-class-names.ts'

/** One row of {@link OpenerList}: the button that raises a dialog or a sheet, and a sentence about what it raises. */
interface OpenerItem {
  /** The row's key, unique in the list. */
  readonly id: string
  /** The opener itself, a Base UI trigger with its classes and its id. */
  readonly trigger: ReactNode
  /** A sentence beside the opener that says what kind of dialog or sheet it raises. */
  readonly caption: string
}

/** What {@link OpenerList} draws. */
interface OpenerListProps {
  /** The list's accessible name. */
  readonly label: string
  /** The rows, top to bottom. */
  readonly items: readonly OpenerItem[]
}

/**
 * The list of openers of a dialog or a sheet specimen: each row is a button with a sentence beside it that says what
 * the button raises, so that the page names every kind of overlay it can show.
 *
 * The alert dialog and the action sheet draw their openers with it.
 *
 * @param props - The list's name and its rows.
 * @returns The list.
 *
 * @example
 * ```tsx
 * <OpenerList items={[{ id: 'more', trigger: <button type="button">More</button>, caption: 'No title.' }]} label="Sheets" />
 * ```
 */
export function OpenerList({ label, items }: OpenerListProps): ReactElement {
  return (
    <ul aria-label={label} className="flex flex-col gap-4">
      {items.map((item) => (
        <li
          className="flex flex-wrap items-center gap-x-4 gap-y-2"
          key={item.id}
        >
          {item.trigger}
          <p className="min-w-0 flex-1 basis-56 text-sm text-neutral-300">
            {item.caption}
          </p>
        </li>
      ))}
    </ul>
  )
}

/** What {@link StatusLine} draws. */
interface StatusLineProps {
  /** The words the line starts with, so that a screen reader hears what it is of: "Last answer", "Last event". */
  readonly label: string
  /** What the last press did, in words. */
  readonly message: string
}

/**
 * The line under the live controls of a specimen that says in words what the last action did: a live region, so that a
 * screen reader hears each change.
 *
 * The dialog and sheet specimens of this batch draw it under their openers.
 *
 * @param props - The label and the message.
 * @returns The line.
 *
 * @example
 * ```tsx
 * <StatusLine label="Last answer" message="Draft kept." />
 * ```
 */
export function StatusLine({ label, message }: StatusLineProps): ReactElement {
  return (
    <p className={STATUS_LINE_CLASS} role="status">
      <span className={STATUS_LABEL_CLASS}>{label}: </span>
      {message}
    </p>
  )
}
