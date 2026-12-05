import { useId } from 'react'
import type { ReactElement } from 'react'

/** One line of a list of keys: the key or keys and what they do. */
export interface KeyRow {
  /** The key or keys, as a reader reads them. */
  readonly keys: string
  /** What they do, and where. */
  readonly words: string
}

/** What {@link KeyList} draws. */
interface KeyListProps {
  /** The heading above the list. */
  readonly heading: string
  /** The keys, in the order the page lists them. */
  readonly rows: readonly KeyRow[]
}

/** The list of keys: a key and its words on one line from 640 px, one above the other below it. */
const KEY_LIST_CLASS =
  'grid items-center gap-x-4 gap-y-1.5 text-sm text-neutral-300 sm:grid-cols-[max-content_1fr]'

/** The name of a key, drawn as a key cap. */
const KEY_CAP_CLASS =
  'justify-self-start rounded border border-white/20 bg-white/10 px-1.5 py-0.5 font-mono text-xs text-neutral-100'

/**
 * A heading and the keys a widget takes, each as a key cap beside what it does. It is plain text: it holds nothing that
 * takes focus, so it adds no Tab stop. The pattern's keys are what a keyboard reader cannot see in the widget itself.
 *
 * The listbox, tree grid, action list, menu and app shortcut specimens draw it under their live part.
 *
 * @param props - The heading and the keys.
 * @returns The section.
 *
 * @example
 * ```tsx
 * <KeyList heading="Keys" rows={[{ keys: 'Down', words: 'Move to the next option.' }]} />
 * ```
 */
export function KeyList({ heading, rows }: KeyListProps): ReactElement {
  const headingId = useId()
  return (
    <section aria-labelledby={headingId}>
      <h2 className="mb-2 text-sm font-semibold text-neutral-50" id={headingId}>
        {heading}
      </h2>
      <dl className={KEY_LIST_CLASS}>
        {rows.map((row) => (
          <div className="contents" key={row.keys}>
            <dt>
              <kbd className={KEY_CAP_CLASS}>{row.keys}</kbd>
            </dt>
            <dd>{row.words}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
