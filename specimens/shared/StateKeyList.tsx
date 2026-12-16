import { Fragment } from 'react'
import type { ReactElement, ReactNode } from 'react'

import { heldRunsOf } from './hold-figures.ts'
import {
  STATE_LIST_CLASS,
  STATE_WORDS_CLASS,
  stateItemClassOf,
} from './state-key-class-names.ts'

/** One named state: its name, one sentence about it and a pinned sample of it. */
export interface NamedState {
  /** The state's id, unique in its list. */
  readonly id: string
  /** The state's name, which the page shows as a heading. */
  readonly name: string
  /** One sentence about what the state looks like. */
  readonly description: string
  /** The sample, held still in the state: a picture, `aria-hidden` and `inert`, so that nothing in it takes focus or a press. */
  readonly sample: ReactElement
}

/** What {@link StateKeyList} draws. */
interface StateKeyListProps {
  /** The sentence under the heading, which says what the key is of and where the live thing is. */
  readonly intro: string
  /** The states, in the order the page names them. */
  readonly states: readonly NamedState[]
}

/**
 * The key of a specimen's states: a heading, a sentence, and a list with a pinned sample of each state over its name and
 * a sentence. The specimen's live part is the real thing; this is the page naming what each look is.
 *
 * The list has as many columns as its own width holds (each 18rem or more), so one component serves a key beside a
 * panel, a key in a narrow column and a key that has the page; a sample stands over its words in the whole width of its
 * column and never beside them (`DESIGN.md`, "State key"). Every key of the site's specimens draws it from its own states.
 * Each sentence goes through {@link heldRunsOf}, so that a number never leaves its unit at the end of a line and an ARIA
 * attribute name stands whole on its line (#1072).
 *
 * @param props - The sentence under the heading and the states.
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
}: StateKeyListProps): ReactElement {
  return (
    <section aria-labelledby="states-heading" className="@container w-full">
      <h2
        className="text-base font-semibold text-neutral-50"
        id="states-heading"
      >
        States
      </h2>
      <p className="mt-1 mb-3 text-sm text-neutral-300">
        <HeldSentence words={intro} />
      </p>
      <ul className={STATE_LIST_CLASS}>
        {states.map((state, index) => (
          <li className={stateItemClassOf(index, states.length)} key={state.id}>
            {/* A sample is a picture: out of the reading order and out of reach of Tab and of a press (`DESIGN.md`, "State key") */}
            <div aria-hidden="true" inert>
              {state.sample}
            </div>
            <div className={STATE_WORDS_CLASS}>
              <h3 className="text-sm font-semibold text-neutral-50">
                {state.name}
              </h3>
              <p className="mt-1 text-sm text-neutral-300">
                <HeldSentence words={state.description} />
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

/**
 * Draws a sentence of a key with each figure held to its unit and each ARIA attribute name in a span that no line breaks
 * ({@link heldRunsOf}): "its header says aria-" stood over "sort ascending" at 390px (#1072).
 *
 * @param props - The sentence.
 * @returns The sentence's runs.
 */
function HeldSentence({ words }: { readonly words: string }): ReactNode {
  return heldRunsOf(words).map((run, index) =>
    run.isName ? (
      <span className="whitespace-nowrap" key={index}>
        {run.text}
      </span>
    ) : (
      <Fragment key={index}>{run.text}</Fragment>
    ),
  )
}
