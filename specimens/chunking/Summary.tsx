import type { ReactElement } from 'react'

import {
  FORMS,
  FORM_LABELS,
  compareForms,
  formatMean,
  progressLine,
  summariseForms,
} from './chunking-model.ts'
import type { Attempt, ChunkingState } from './chunking-model.ts'
import {
  COMPARISON_CLASS,
  PANEL_CLASS,
  TABLE_CAPTION_CLASS,
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_COLUMN_WIDTH_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_ROW_HEAD_CLASS,
} from './class-names.ts'
import { useFocusOnMount } from './use-focus-on-mount.ts'

/** The columns of the table: each heading with its width. */
const COLUMNS = [
  { heading: 'Form', widthClass: TABLE_COLUMN_WIDTH_CLASS.form },
  { heading: 'Tries', widthClass: TABLE_COLUMN_WIDTH_CLASS.tries },
  { heading: 'Right in each', widthClass: TABLE_COLUMN_WIDTH_CLASS.each },
  { heading: 'Total', widthClass: TABLE_COLUMN_WIDTH_CLASS.total },
  { heading: 'Mean per try', widthClass: TABLE_COLUMN_WIDTH_CLASS.mean },
] as const

/** What {@link FinishedSummary} draws. */
interface FinishedSummaryProps {
  /** The four scored trials. */
  readonly attempts: readonly Attempt[]
}

/**
 * What the four tries came to: the sentence that compares the two forms (and says four tries by one reader are no
 * statement about people), and a table with a row for each form. The sentence takes the focus when the test ends, so that
 * a screen reader reads the result and the keyboard stays where the person is.
 *
 * {@link Summary} draws it once the phase is `finished`.
 *
 * @param props - The scored trials.
 * @returns The sentence and the table.
 *
 * @example
 * ```tsx
 * <FinishedSummary attempts={state.attempts} />
 * ```
 */
function FinishedSummary({ attempts }: FinishedSummaryProps): ReactElement {
  const comparisonRef = useFocusOnMount<HTMLParagraphElement>(true)
  const summary = summariseForms(attempts)
  return (
    <>
      <p
        className={COMPARISON_CLASS}
        data-chunking-comparison=""
        ref={comparisonRef}
        tabIndex={-1}
      >
        {compareForms(summary)}
      </p>
      <table className={TABLE_CLASS} data-chunking-table="">
        <caption className={TABLE_CAPTION_CLASS}>
          Digits right in place, by form
        </caption>
        <thead>
          <tr>
            {COLUMNS.map((column) => (
              <th
                className={`${TABLE_HEAD_CLASS} ${column.widthClass}`}
                key={column.heading}
                scope="col"
              >
                {column.heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {FORMS.map((form) => (
            <tr data-chunking-row={form} key={form}>
              <th className={TABLE_ROW_HEAD_CLASS} scope="row">
                {FORM_LABELS[form]}
              </th>
              <td className={TABLE_CELL_CLASS}>{summary[form].attempts}</td>
              <td className={TABLE_CELL_CLASS}>
                {summary[form].digitsRight.join(', ')}
              </td>
              <td className={TABLE_CELL_CLASS}>{summary[form].total}</td>
              <td className={TABLE_CELL_CLASS}>
                {formatMean(summary[form].mean)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}

/** What {@link Summary} draws. */
interface SummaryProps {
  /** The state. */
  readonly state: ChunkingState
}

/**
 * The summary panel. Before the test is finished it says how many trials are scored (or that nothing is scored yet,
 * which is also what Reset leaves); after the fourth trial it shows the comparison and the table.
 *
 * The chunking specimen draws it beside the trial.
 *
 * @param props - The state.
 * @returns The panel.
 *
 * @example
 * ```tsx
 * <Summary state={state} />
 * ```
 */
export function Summary({ state }: SummaryProps): ReactElement {
  return (
    <section aria-labelledby="chunking-summary-heading" className={PANEL_CLASS}>
      <h2
        className="text-base font-semibold text-neutral-50"
        id="chunking-summary-heading"
      >
        Summary
      </h2>
      {state.phase === 'finished' ? (
        <FinishedSummary attempts={state.attempts} />
      ) : (
        <p className="text-sm text-neutral-300" data-chunking-empty="">
          {progressLine(state.attempts.length)}
        </p>
      )}
    </section>
  )
}
