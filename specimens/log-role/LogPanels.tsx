import type { ReactElement } from 'react'

import {
  ANNOUNCEMENT_CLASS,
  REPORT_LIST_CLASS,
  SPOKEN_LIST_CLASS,
  STATUS_PANEL_CLASS,
} from './class-names.ts'
import { PHASE_NAMES } from './log-model.ts'
import type { LogPhase, LogReport } from './log-model.ts'

/** What {@link StatusPanel} draws. */
interface StatusPanelProps {
  /** The named state the log is in. */
  readonly phase: LogPhase
  /** The sentence that says what the last press did. */
  readonly message: string
}

/**
 * The panel above the buttons: the name of the log's state and a sentence about the last press. The panel keeps room for
 * its longest sentence, so that a sentence that wraps never moves the buttons under a pointer.
 *
 * The specimen draws it under the heading.
 *
 * @param props - The state's name and the sentence.
 * @returns The panel.
 *
 * @example
 * ```tsx
 * <StatusPanel message="The log is empty." phase="empty" />
 * ```
 */
export function StatusPanel({
  phase,
  message,
}: StatusPanelProps): ReactElement {
  return (
    <div className={STATUS_PANEL_CLASS}>
      <p className="text-xs text-neutral-300">
        State:{' '}
        <strong className="font-semibold text-neutral-50" data-log-phase="">
          {PHASE_NAMES[phase]}
        </strong>
      </p>
      <p className="mt-1 text-sm text-neutral-100" data-log-message="">
        {message}
      </p>
    </div>
  )
}

/** What {@link ReportPanel} draws. */
interface ReportPanelProps {
  /** What the page holds about the container. */
  readonly report: LogReport
}

/**
 * The report of the container: the role it carries, its `aria-live` and `aria-atomic`, and in a labelled strip the words a
 * screen reader says, written out. A real screen reader would speak them; the strip is how a reader who sees the page
 * learns what it would say. A log role reads only the new lines, in order; a plain group reads nothing.
 *
 * The specimen draws it under the log.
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
  const { announcement } = report
  return (
    <section aria-labelledby="log-report-heading" className="grid gap-3">
      <h2
        className="text-base font-semibold text-neutral-50"
        id="log-report-heading"
      >
        What a screen reader says (written out)
      </h2>
      <div className={ANNOUNCEMENT_CLASS} data-log-announcement="">
        <p className="font-semibold">{announcement.headline}</p>
        {announcement.spoken.length === 0 ? null : (
          <ol className={SPOKEN_LIST_CLASS}>
            {announcement.spoken.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
        )}
        <p className="text-neutral-200">{announcement.note}</p>
      </div>
      <dl className={REPORT_LIST_CLASS}>
        <dt className="text-neutral-300">role</dt>
        <dd className="font-mono text-neutral-50" data-log-report="role">
          {report.role}
        </dd>
        <dt className="text-neutral-300">aria-live</dt>
        <dd className="font-mono text-neutral-50" data-log-report="live">
          {report.live}
        </dd>
        <dt className="text-neutral-300">aria-atomic</dt>
        <dd className="font-mono text-neutral-50" data-log-report="atomic">
          {report.atomic}
        </dd>
      </dl>
    </section>
  )
}
