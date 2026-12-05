import type { ReactElement } from 'react'

import {
  LOOKS_CAN_HIDE_PROBLEMS_NOTE,
  STUDY_NOTE,
  SUMMARY_CAVEAT,
  describeGap,
  summariseBuilds,
  summaryRow,
} from './aesthetic-usability-model.ts'
import type { Run } from './aesthetic-usability-model.ts'
import {
  GAP_CLASS,
  NOTE_CLASS,
  TABLE_CAPTION_CLASS,
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_ROW_HEAD_CLASS,
} from './class-names.ts'

/** What {@link Summary} draws. */
interface SummaryProps {
  /** Every run the reader rated. */
  readonly runs: readonly Run[]
}

/**
 * The summary after the last run: a table with a row for each build (runs, mean time, total slips, mean rating), one
 * sentence made from those numbers that says which kind of gap this run shows, the caveat that four runs by one reader
 * say nothing about people in general, the caution that a pleasing look can hide problems from a usability test, and
 * what the 1995 study found.
 *
 * The stage draws it in the Finished phase.
 *
 * @param props - Every rated run.
 * @returns The summary section.
 *
 * @example
 * ```tsx
 * <Summary runs={state.runs} />
 * ```
 */
export function Summary({ runs }: SummaryProps): ReactElement {
  const summaries = summariseBuilds(runs)
  return (
    <section
      aria-labelledby="aue-summary-heading"
      className="flex min-w-0 flex-col gap-4"
      data-aue-summary=""
    >
      <h2
        className="text-lg font-semibold text-neutral-50"
        id="aue-summary-heading"
      >
        Summary of your four runs
      </h2>
      <table className={TABLE_CLASS}>
        <caption className={TABLE_CAPTION_CLASS}>
          The two builds, from your own runs
        </caption>
        <thead>
          <tr>
            <th className={TABLE_HEAD_CLASS} scope="col">
              Build
            </th>
            <th className={TABLE_HEAD_CLASS} scope="col">
              Runs
            </th>
            <th className={TABLE_HEAD_CLASS} scope="col">
              Mean time
            </th>
            <th className={TABLE_HEAD_CLASS} scope="col">
              Total slips
            </th>
            <th className={TABLE_HEAD_CLASS} scope="col">
              Mean rating
            </th>
          </tr>
        </thead>
        <tbody>
          {summaries.map((summary) => {
            const row = summaryRow(summary)
            return (
              <tr data-aue-row={summary.build} key={summary.build}>
                <th className={TABLE_ROW_HEAD_CLASS} scope="row">
                  {row.label}
                </th>
                <td className={TABLE_CELL_CLASS}>{row.runs}</td>
                <td className={TABLE_CELL_CLASS}>{row.meanTime}</td>
                <td className={TABLE_CELL_CLASS}>{row.totalSlips}</td>
                <td className={TABLE_CELL_CLASS}>{row.meanRating}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className={GAP_CLASS} data-aue-gap="">
        {describeGap(summaries)}
      </p>
      <p className={NOTE_CLASS}>{SUMMARY_CAVEAT}</p>
      <p className={NOTE_CLASS}>{LOOKS_CAN_HIDE_PROBLEMS_NOTE}</p>
      <p className={NOTE_CLASS}>{STUDY_NOTE}</p>
    </section>
  )
}
