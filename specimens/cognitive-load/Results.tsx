import { useEffect, useId, useRef } from 'react'
import type { ReactElement } from 'react'

import { handFocusWherePressed } from '../shared/hand-focus.ts'

import {
  CARD_HEADING_CLASS,
  COMPARISON_CLASS,
  COMPARISON_SENTENCE_CLASS,
  RESULT_CARD_CLASS,
  RESULT_LIST_CLASS,
  RESULT_MEASURE_CLASS,
  RESULT_ROW_CLASS,
  RESULT_VALUE_CLASS,
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_ROW_HEAD_CLASS,
} from './class-names.ts'
import {
  compareRuns,
  comparisonRows,
  resultRows,
} from './cognitive-load-model.ts'
import type { ComparedResults, RunResult } from './cognitive-load-model.ts'
import { VERSION_NAMES } from './parcel-desk.ts'

/** What {@link ResultCard} draws. */
interface ResultCardProps {
  /** The run that just finished. */
  readonly result: RunResult
}

/** What {@link Comparison} draws. */
interface ComparisonProps {
  /** The latest result of each version. */
  readonly results: ComparedResults
}

/**
 * The card of the run that just finished: the time, the looks back at the task, the requirements missed in words, and the
 * counts of the screen that held the most. Every number is the reader's own, measured on their run.
 *
 * The page draws it after Place order, and it takes the focus on its heading, because the form the reader pressed Place
 * order in has just gone.
 *
 * @param props - The result.
 * @returns The card.
 *
 * @example
 * ```tsx
 * <ResultCard result={state.last} />
 * ```
 */
export function ResultCard({ result }: ResultCardProps): ReactElement {
  const headingId = useId()
  const headingRef = useRef<HTMLHeadingElement>(null)
  // Place order took the form away: the focus goes to the result
  useEffect(() => {
    handFocusWherePressed(headingRef.current)
  }, [])
  return (
    <section
      aria-labelledby={headingId}
      className={RESULT_CARD_CLASS}
      data-load-result={result.version}
    >
      <h2
        className={CARD_HEADING_CLASS}
        id={headingId}
        ref={headingRef}
        tabIndex={-1}
      >
        {VERSION_NAMES[result.version]}: your run
      </h2>
      <dl className={RESULT_LIST_CLASS}>
        {resultRows(result).map((row) => (
          <div className={RESULT_ROW_CLASS} key={row.measure}>
            <dt className={RESULT_MEASURE_CLASS}>{row.measure}</dt>
            <dd className={RESULT_VALUE_CLASS}>{row.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

/**
 * The comparison of the two versions once both have a result: a table with a column for each version and a row for each
 * measure, and a few sentences made of those numbers alone. It never says which version is better.
 *
 * The page draws it in the Compared state, under the result card.
 *
 * @param props - The latest result of each version.
 * @returns The comparison.
 *
 * @example
 * ```tsx
 * <Comparison results={{ crowded, staged }} />
 * ```
 */
export function Comparison({ results }: ComparisonProps): ReactElement {
  const headingId = useId()
  return (
    <section
      aria-labelledby={headingId}
      className={COMPARISON_CLASS}
      data-load-comparison=""
    >
      <h2 className="text-base font-semibold text-neutral-50" id={headingId}>
        Side by side
      </h2>
      <table className={TABLE_CLASS}>
        <caption className="sr-only">
          Your latest run of each version, measure by measure
        </caption>
        <thead>
          <tr>
            <th className={TABLE_HEAD_CLASS} scope="col">
              Measure
            </th>
            <th className={TABLE_HEAD_CLASS} scope="col">
              {VERSION_NAMES.crowded}
            </th>
            <th className={TABLE_HEAD_CLASS} scope="col">
              {VERSION_NAMES.staged}
            </th>
          </tr>
        </thead>
        <tbody>
          {comparisonRows(results).map((row) => (
            <tr key={row.measure}>
              <th className={TABLE_ROW_HEAD_CLASS} scope="row">
                {row.measure}
              </th>
              <td className={TABLE_CELL_CLASS}>{row.crowded}</td>
              <td className={TABLE_CELL_CLASS}>{row.staged}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className={COMPARISON_SENTENCE_CLASS} data-load-sentence="">
        {compareRuns(results)}
      </p>
    </section>
  )
}
