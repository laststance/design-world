import type { ReactElement } from 'react'

import {
  STATE_ITEM_ABOVE_CLASS,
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

/** The classes of a key's list for each layout. */
const LIST_CLASS = {
  columns: STATE_LIST_CLASS,
  stacked: STATE_STACKED_LIST_CLASS,
  'samples-above': STATE_LIST_CLASS,
} as const

/** The classes of one state of a key for each layout. */
const ITEM_CLASS = {
  columns: STATE_ITEM_CLASS,
  stacked: STATE_STACKED_ITEM_CLASS,
  'samples-above': STATE_ITEM_ABOVE_CLASS,
} as const

/** What {@link StateKeyList} draws. */
interface StateKeyListProps {
  /** The sentence under the heading, which says what the key is of and where the live thing is. */
  readonly intro: string
  /** The states, in the order the page names them. */
  readonly states: readonly NamedState[]
  /**
   * How the list stands: `columns` (the default) puts the states in one column on a phone, two from 768 px and three
   * from 1024 px, each sample beside its words from 640 px; `stacked` keeps one column at every width and each sample
   * above its words, for a page whose column is narrower than that and whose samples are wider than 9.5rem;
   * `samples-above` keeps the columns of `columns` and puts each sample above its words at the item's whole width, for
   * samples too wide to stand beside them.
   */
  readonly layout?: 'columns' | 'stacked' | 'samples-above'
  /**
   * The classes of the list where no layout fits; the layout's own by default. A key that shares the window with
   * another column (the drawers') lays itself out by the room it has.
   */
  readonly listClass?: string
  /** The classes of one state where no layout fits; the layout's own by default. */
  readonly itemClass?: string
}

/**
 * The key of a specimen's states: a heading, a sentence, and a list with a pinned sample of each state beside its name
 * and a sentence. The specimen's live part is the real thing; this is the page naming what each look is.
 *
 * The Kanban board's key and the file upload's key both draw it from their own states.
 *
 * @param props - The sentence under the heading, the states, how the list stands, and the classes of the list and of a
 *   state where no layout fits.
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
  return (
    <section aria-labelledby="states-heading">
      <h2
        className="text-base font-semibold text-neutral-50"
        id="states-heading"
      >
        States
      </h2>
      <p className="mt-1 mb-3 text-sm text-neutral-300">{intro}</p>
      <ul className={listClass ?? LIST_CLASS[layout]}>
        {states.map((state) => (
          <li className={itemClass ?? ITEM_CLASS[layout]} key={state.id}>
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
