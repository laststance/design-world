import type { ReactElement } from 'react'

import { PHASE_NAMES } from './active-descendant-model.ts'
import type { ListReport, Phase } from './active-descendant-model.ts'
import {
  ANNOUNCEMENT_CLASS,
  REPORT_CLASS,
  REPORT_LIST_CLASS,
  REPORT_NAME_CLASS,
  REPORT_VALUE_CLASS,
  STATUS_PANEL_CLASS,
} from './class-names.ts'

/** What {@link StatusPanel} draws. */
interface StatusPanelProps {
  /** The named state the list is in. */
  readonly phase: Phase
  /** Whether the list keeps its focus in the field (virtual) or gives it to the options (real). */
  readonly modeName: string
  /** The sentence that says what the last key or press did. */
  readonly message: string
}

/**
 * The panel above the report: the name of the list's state, the kind of focus in use, and a sentence about the last
 * key. The panel keeps room for its longest sentence, so that a sentence that wraps never moves what is under it.
 *
 * The specimen draws it under the heading.
 *
 * @param props - The state's name, the focus kind and the sentence.
 * @returns The panel.
 *
 * @example
 * ```tsx
 * <StatusPanel message="The list is closed." modeName="Virtual focus" phase="closed" />
 * ```
 */
export function StatusPanel({
  phase,
  modeName,
  message,
}: StatusPanelProps): ReactElement {
  return (
    <div className={STATUS_PANEL_CLASS}>
      <p className="text-xs text-neutral-300">
        State:{' '}
        <strong className="font-semibold text-neutral-50" data-combo-phase="">
          {PHASE_NAMES[phase]}
        </strong>
        {' · '}
        {modeName}
      </p>
      <p className="mt-1 text-sm text-neutral-100" data-combo-message="">
        {message}
      </p>
    </div>
  )
}

/** What {@link ReportPanel} draws. */
interface ReportPanelProps {
  /** What the DOM holds about the list now. */
  readonly report: ListReport
}

/**
 * The report of the list: the values of the attributes on the field, the element that holds the DOM focus, where a typed
 * letter goes, and the words a screen reader says, written out in a labelled strip. A real screen reader would speak
 * them; the strip is how a reader who sees the page learns what it would say.
 *
 * The specimen draws it beside the field.
 *
 * @param props - The report.
 * @returns The panel.
 *
 * @example
 * ```tsx
 * <ReportPanel report={reportOf(state)} />
 * ```
 */
export function ReportPanel({ report }: ReportPanelProps): ReactElement {
  return (
    <section aria-labelledby="report-heading" className={REPORT_CLASS}>
      <h2
        className="text-base font-semibold text-neutral-50"
        id="report-heading"
      >
        What the page holds
      </h2>
      <dl className={REPORT_LIST_CLASS}>
        <dt className={REPORT_NAME_CLASS}>aria-expanded</dt>
        <dd className={REPORT_VALUE_CLASS} data-report="expanded">
          {String(report.isExpanded)}
        </dd>
        <dt className={REPORT_NAME_CLASS}>aria-activedescendant</dt>
        <dd className={REPORT_VALUE_CLASS} data-report="activedescendant">
          {report.activeDescendant === null
            ? '(not set)'
            : `"${report.activeDescendant}"`}
        </dd>
        <dt className={REPORT_NAME_CLASS}>DOM focus is on</dt>
        <dd className={REPORT_VALUE_CLASS} data-report="focus">
          {report.focusHolder}
        </dd>
        <dt className={REPORT_NAME_CLASS}>A typed letter goes to</dt>
        <dd className={REPORT_VALUE_CLASS} data-report="typing">
          {report.typingGoesTo}
        </dd>
      </dl>
      <div>
        <h3 className="mb-1 text-sm font-semibold text-neutral-200">
          What a screen reader says (written out)
        </h3>
        <p className={ANNOUNCEMENT_CLASS} data-report="announcement">
          {report.announcement}
        </p>
        <p className="mt-1 text-xs text-neutral-300">
          The words differ from one screen reader to another; the shape is the
          same.
        </p>
      </div>
    </section>
  )
}
