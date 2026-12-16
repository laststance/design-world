import { Fragment } from 'react'
import type { ReactNode } from 'react'

import { heldRunsOf } from './hold-figures.ts'

/**
 * Draws a sentence of a specimen with each figure held to its unit and each ARIA attribute name in a span that no line
 * breaks ({@link heldRunsOf}): "its header says aria-" stood over "sort ascending" at 390px (#1072).
 *
 * The state key ({@link StateKeyList}) draws every sentence of a key through it, and a specimen draws a note through it
 * where the note names an ARIA attribute (the bottom navigation's bar).
 *
 * @param props - The sentence.
 * @returns The sentence's runs.
 *
 * @example
 * ```tsx
 * <HeldSentence words="Its header says aria-sort ascending." />
 * ```
 */
export function HeldSentence({ words }: { readonly words: string }): ReactNode {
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
