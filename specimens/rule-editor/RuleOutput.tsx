import type { ReactElement } from 'react'

import {
  NO_RESULTS_CLASS,
  PANEL_CLASS,
  PANEL_HEADING_CLASS,
  RESULT_CLASS,
  RESULTS_LIST_CLASS,
  SENTENCE_CLASS,
} from './class-names.ts'
import { DOCUMENTS } from './documents.ts'
import type { SampleDocument } from './documents.ts'
import { factsOf } from './result-format.ts'
import type { Group } from './rule-model.ts'
import { describeRule } from './rule-text.ts'

/** What {@link Results} draws. */
interface ResultsProps {
  /** The files that pass the rule, in the list's order. */
  readonly files: readonly SampleDocument[]
}

/**
 * The files that pass the rule: a heading with how many of all of them, then one box for each with its name and its facts.
 * A rule that keeps every file out shows a box that says so and what to do about it.
 *
 * The editor draws it under the rows, and it follows every change of the rule.
 *
 * @param props - The files that pass.
 * @returns The results panel.
 *
 * @example
 * ```tsx
 * <Results files={filterDocuments(rule, DOCUMENTS)} />
 * ```
 */
export function Results({ files }: ResultsProps): ReactElement {
  return (
    <section
      aria-labelledby="results-heading"
      className={PANEL_CLASS}
      data-results=""
    >
      <h2 className={PANEL_HEADING_CLASS} id="results-heading">
        Matching files:{' '}
        <span className="tabular-nums" data-result-count="">
          {files.length} of {DOCUMENTS.length}
        </span>
      </h2>
      {files.length === 0 ? (
        <p className={NO_RESULTS_CLASS} data-no-results="">
          No file matches these rules. Remove a rule or change a value to see
          files again.
        </p>
      ) : (
        <ul aria-label="Matching files" className={RESULTS_LIST_CLASS}>
          {files.map((file) => (
            <li className={RESULT_CLASS} data-file-id={file.id} key={file.id}>
              <span className="text-sm font-medium text-neutral-50">
                {file.name}
              </span>
              <span className="text-xs text-neutral-300">{factsOf(file)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** What {@link Sentence} draws. */
interface SentenceProps {
  /** The root group: the whole rule. */
  readonly rule: Group
}

/**
 * The rule as one plain sentence, so that the rows can be checked against words, with a note of the rows it leaves out
 * because their value is empty or cannot be used.
 *
 * The editor draws it beside the results.
 *
 * @param props - The rule.
 * @returns The sentence panel.
 *
 * @example
 * ```tsx
 * <Sentence rule={state.rule} />
 * ```
 */
export function Sentence({ rule }: SentenceProps): ReactElement {
  return (
    <section
      aria-labelledby="sentence-heading"
      className={PANEL_CLASS}
      data-sentence-panel=""
    >
      <h2 className={PANEL_HEADING_CLASS} id="sentence-heading">
        Rules as a sentence
      </h2>
      <p className={SENTENCE_CLASS} data-rule-sentence="">
        {describeRule(rule)}
      </p>
    </section>
  )
}
