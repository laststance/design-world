import type { ReactElement } from 'react'

import { ERROR_ICON_CLASS } from '../shared/form-class-names.ts'
import { ErrorIcon } from '../shared/form-icons.tsx'

import {
  SUMMARY_CLASS,
  SUMMARY_ROW_CLASS,
  SUMMARY_TITLE_CLASS,
} from './class-names.ts'
import { FIELD_LABELS } from './signup-model.ts'
import type { FieldName, Problem } from './signup-model.ts'

/** What {@link ErrorSummary} draws. */
interface ErrorSummaryProps {
  /** The problems to list, in the form's order. There is at least one. */
  readonly problems: readonly Problem[]
  /** Called with the field a row names, to put the focus on its control. */
  readonly onJump: (field: FieldName) => void
}

/**
 * The error summary: a panel at the top of the form that says how many problems there are and lists each one as a row
 * that takes the focus to its field. The same sentence stands beside the field, so a reader can work from the list or
 * from the fields. A row is a button, 44 px tall on a touch screen, and never a link inside a sentence.
 *
 * The signup specimen draws it above its fields from the first press of the button with a field wrong, and takes it
 * away when the last problem is fixed.
 *
 * @param props - The problems and the handler of a press on a row.
 * @returns The summary.
 *
 * @example
 * ```tsx
 * <ErrorSummary onJump={focusField} problems={[{ field: 'email', message: 'Enter your email address.' }]} />
 * ```
 */
export function ErrorSummary({
  problems,
  onJump,
}: ErrorSummaryProps): ReactElement {
  return (
    <section aria-labelledby="summary-title" className={SUMMARY_CLASS}>
      <h2 className={SUMMARY_TITLE_CLASS} id="summary-title">
        <ErrorIcon className={ERROR_ICON_CLASS} />
        {problems.length === 1
          ? 'There is 1 problem'
          : `There are ${String(problems.length)} problems`}
      </h2>
      <ul className="grid gap-0.5">
        {problems.map((problem) => (
          <li key={problem.field}>
            <button
              className={SUMMARY_ROW_CLASS}
              onClick={() => {
                onJump(problem.field)
              }}
              type="button"
            >
              {FIELD_LABELS[problem.field]}: {problem.message}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
