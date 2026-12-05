import type { ReactElement } from 'react'

import { KEYCAP_CLASS, KEY_LIST_CLASS } from './class-names.ts'

/** One line of the list: the keys, and what they do. */
interface KeyLine {
  /** The keys, each written as it is printed on a keyboard; they are pressed together when joined by a plus. */
  readonly keys: readonly string[]
  /** What the keys do. */
  readonly does: string
}

/** The keys of the grid, after the grid pattern of the WAI-ARIA Authoring Practices. */
const KEY_LINES: readonly KeyLine[] = [
  {
    keys: ['Tab'],
    does: 'Moves into the grid, and out of it: the whole grid is one stop.',
  },
  {
    keys: ['Arrow keys'],
    does: 'Move the focus one cell; it stops at the edges.',
  },
  {
    keys: ['Home', 'End'],
    does: 'Go to the first or the last cell of the row.',
  },
  {
    keys: ['Ctrl+Home', 'Ctrl+End'],
    does: 'Go to the first or the last cell of the grid.',
  },
  {
    keys: ['Page Up', 'Page Down'],
    does: 'Move a screenful of rows up or down.',
  },
  {
    keys: ['Enter', 'F2'],
    does: 'Open the editor of the cell. Enter saves, Escape cancels.',
  },
  {
    keys: ['Any letter or digit'],
    does: 'Opens the editor of a text or number cell with that character.',
  },
  {
    keys: ['Space'],
    does: 'Sorts a column from its header, and turns over a check box or a selection.',
  },
  {
    keys: ['Shift+Space'],
    does: 'Selects or clears the row of the focused cell.',
  },
  {
    keys: ['Shift+Up', 'Shift+Down'],
    does: 'Select the rows the focus passes over.',
  },
  { keys: ['Ctrl+A'], does: 'Selects every row shown.' },
  {
    keys: ['Shift+Left', 'Shift+Right'],
    does: 'On a header: make its column 16 px narrower or wider.',
  },
]

/**
 * The list of the grid's keys, under the grid: each line names the keys and what they do. It stands for the reader who
 * has no pointer, and it is the one place the page writes them all.
 *
 * The specimen draws it between the grid and the key of states.
 *
 * @returns The section with the list.
 *
 * @example
 * ```tsx
 * <KeyList />
 * ```
 */
export function KeyList(): ReactElement {
  return (
    <section aria-labelledby="data-grid-keys-heading">
      <h2
        className="text-base font-semibold text-neutral-50"
        id="data-grid-keys-heading"
      >
        Keys
      </h2>
      <ul className={`mt-2 ${KEY_LIST_CLASS}`}>
        {KEY_LINES.map((line) => (
          <li
            className="flex flex-wrap items-baseline gap-x-2 gap-y-1"
            key={line.does}
          >
            <span className="flex flex-wrap gap-1">
              {line.keys.map((key) => (
                <kbd className={KEYCAP_CLASS} key={key}>
                  {key}
                </kbd>
              ))}
            </span>
            <span>{line.does}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
