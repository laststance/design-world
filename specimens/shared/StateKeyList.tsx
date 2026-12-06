import type { ReactElement } from 'react'

import {
  STATE_ITEM_CLASS,
  STATE_LIST_CLASS,
  STATE_STACKED_ITEM_CLASS,
  STATE_STACKED_LIST_CLASS,
} from './state-key-class-names.ts'

/** One named state: its name, one sentence about it and a pinned sample of it. */
export interface NamedState {
  /** The state's id, unique in its list. */
  readonly id: string
  /** The state's name, which the page shows as a heading. */
  readonly name: string
  /** One sentence about what the state looks like. */
  readonly description: string
  /** The sample, held still in the state; it is hidden from assistive technology, so it holds nothing that takes focus. */
  readonly sample: ReactElement
}

/** What {@link StateKeyList} draws. */
interface StateKeyListProps {
  /** The sentence under the heading, which says what the key is of and where the live thing is. */
  readonly intro: string
  /** The states, in the order the page names them. */
  readonly states: readonly NamedState[]
  /**
   * How the list stands: `columns` (the default) puts the states in one column on a phone, two from 768 px and three
   * from 1024 px, each sample beside its words from 640 px; `stacked` keeps one column at every width and each sample
   * above its words, for a page whose column is narrower than that and whose samples are wider than 9.5rem.
   */
  readonly layout?: 'columns' | 'stacked'
  /**
   * The classes of the list where neither layout fits; the layout's own by default. A key that shares the window with
   * another column (the drawers') lays itself out by the room it has.
   */
  readonly listClass?: string
  /** The classes of one state where the layout's own do not fit; the layout's own by default. */
  readonly itemClass?: string
}

/**
 * The key of a specimen's states: a heading, a sentence, and a list with a pinned sample of each state beside its name
 * and a sentence. The specimen's live part is the real thing; this is the page naming what each look is.
 *
 * The Kanban board's key and the file upload's key both draw it from their own states.
 *
 * @param props - The sentence under the heading, the states, how the list stands, and the classes of the list and of a
 *   state where the layout's own do not fit.
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <StateKeyList intro="Every state of the board, held still and named." states={NAMED_STATES} />
 * ```
 */
export function StateKeyList({
  intro,
  states,
  layout = 'columns',
  listClass,
  itemClass,
}: StateKeyListProps): ReactElement {
  const isStacked = layout === 'stacked'
  return (
    <section aria-labelledby="states-heading">
      <h2
        className="text-base font-semibold text-neutral-50"
        id="states-heading"
      >
        States
      </h2>
      <p className="mt-1 mb-3 text-sm text-neutral-300">{intro}</p>
      <ul
        className={
          listClass ?? (isStacked ? STATE_STACKED_LIST_CLASS : STATE_LIST_CLASS)
        }
      >
        {states.map((state) => (
          <li
            className={
              itemClass ??
              (isStacked ? STATE_STACKED_ITEM_CLASS : STATE_ITEM_CLASS)
            }
            key={state.id}
          >
            <div aria-hidden="true">{state.sample}</div>
            <div>
              <h3 className="text-sm font-semibold text-neutral-50">
                {state.name}
              </h3>
              <p className="mt-1 text-sm text-neutral-300">
                {state.description}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
