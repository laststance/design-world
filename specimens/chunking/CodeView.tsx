import type { ReactElement } from 'react'

import { ariaLabelOf, groupsOf } from './chunking-model.ts'
import type { Form } from './chunking-model.ts'
import { CODE_CLASS, PLACEHOLDER_CLASS, STAGE_CLASS } from './class-names.ts'

/** What {@link CodeView} draws. */
interface CodeViewProps {
  /** The code: twelve digits. */
  readonly digits: string
  /** How to draw it: one run, or three groups of four. */
  readonly form: Form
}

/**
 * The code on its stage: the digits in a large monospace, as one run or as groups with a real gap between them. It is a
 * picture to assistive technology, which hears the digits one by one (a 12-digit number is no way to read a code).
 *
 * {@link TrialPanel} draws it while the phase is `studying`.
 *
 * @param props - The code and its form.
 * @returns The stage with the code.
 *
 * @example
 * ```tsx
 * <CodeView digits="407281936524" form="groups" />
 * ```
 */
export function CodeView({ digits, form }: CodeViewProps): ReactElement {
  return (
    <div className={STAGE_CLASS}>
      <div
        aria-label={ariaLabelOf(digits, form)}
        className={CODE_CLASS}
        data-chunking-code={form}
        role="img"
      >
        {groupsOf(digits, form).map((piece, position) => (
          // The pieces of one code never change order, so the position is a stable key
          <span key={position}>{piece}</span>
        ))}
      </div>
    </div>
  )
}

/** What {@link CodePlaceholder} draws. */
interface CodePlaceholderProps {
  /** The words in the empty box: why the code is not on screen. */
  readonly words: string
}

/**
 * The empty box that stands where the code was, on the same stage and about the size of the code, so that the page does
 * not jump when the code goes.
 *
 * {@link TrialPanel} draws it before the code is shown, while the reader types, and after the test.
 *
 * @param props - The words in the box.
 * @returns The stage with the empty box.
 *
 * @example
 * ```tsx
 * <CodePlaceholder words="Hidden" />
 * ```
 */
export function CodePlaceholder({ words }: CodePlaceholderProps): ReactElement {
  return (
    <div className={STAGE_CLASS}>
      <div className={PLACEHOLDER_CLASS} data-chunking-placeholder="">
        {words}
      </div>
    </div>
  )
}
