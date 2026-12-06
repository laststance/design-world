import type { ReactElement } from 'react'

import {
  STATE_ITEM_CLASS,
  STATE_ITEM_WIDE_CLASS,
  STATE_LIST_CLASS,
  STATE_LIST_WIDE_CLASS,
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
  /** Whether each sample needs the width of a column (a pill, a line of a terminal): one state to a row, the sample above its words. */
  readonly isWide?: boolean
}

/**
 * The key of a specimen's states: a heading, a sentence, and a list with a pinned sample of each state beside its name
 * and a sentence. The specimen's live part is the real thing; this is the page naming what each look is.
 *
 * The Kanban board's key and the file upload's key both draw it from their own states.
 *
 * @param props - The sentence under the heading, the states, and whether the samples are wide.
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
  isWide = false,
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
      <ul className={isWide ? STATE_LIST_WIDE_CLASS : STATE_LIST_CLASS}>
        {states.map((state) => (
          <li
            className={isWide ? STATE_ITEM_WIDE_CLASS : STATE_ITEM_CLASS}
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
