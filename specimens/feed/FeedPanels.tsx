import type { ReactElement } from 'react'

import {
  ANNOUNCEMENT_CLASS,
  REPORT_CLASS,
  REPORT_LIST_CLASS,
  REPORT_NAME_CLASS,
  REPORT_VALUE_CLASS,
  STATUS_PANEL_CLASS,
} from './class-names.ts'
import { FEED_NAME, PHASE_NAMES } from './feed-model.ts'
import type { FeedPhase, FeedReport } from './feed-model.ts'

/** What {@link StatusPanel} draws. */
interface StatusPanelProps {
  /** The named state the feed is in. */
  readonly phase: FeedPhase
  /** The sentence that says what the last key or press did. */
  readonly message: string
  /** The words a screen reader says, written out. */
  readonly announcement: string
}

/**
 * The panel above the feed: the name of the feed's state, a sentence about the last key, and the words a screen reader
 * would say, written out in a labelled strip. A real screen reader would speak them; the strip is how a reader who sees
 * the page learns what it would say. The panel keeps room for its longest sentence, so that a sentence that wraps never
 * moves the feed under a pointer.
 *
 * The specimen draws it under the heading.
 *
 * @param props - The state's name, the sentence and the announcement.
 * @returns The panel.
 *
 * @example
 * ```tsx
 * <StatusPanel announcement="Harbour notes. Feed." message="Press Tab." phase="idle" />
 * ```
 */
export function StatusPanel({
  phase,
  message,
  announcement,
}: StatusPanelProps): ReactElement {
  return (
    <div className="grid gap-3">
      <div className={STATUS_PANEL_CLASS}>
        <p className="text-xs text-neutral-300">
          State:{' '}
          <strong className="font-semibold text-neutral-50" data-feed-phase="">
            {PHASE_NAMES[phase]}
          </strong>
        </p>
        <p className="mt-1 text-sm text-neutral-100" data-feed-message="">
          {message}
        </p>
      </div>
      <div>
        <h2 className="mb-1 text-sm font-semibold text-neutral-200">
          What a screen reader says (written out)
        </h2>
        <p className={ANNOUNCEMENT_CLASS} data-feed-announcement="">
          {announcement}
        </p>
      </div>
    </div>
  )
}

/** What {@link AttributesPanel} draws. */
interface AttributesPanelProps {
  /** What the page holds about the feed now. */
  readonly report: FeedReport
}

/**
 * The attributes of the feed as the page sets them now: the role and the name of the container, whether it is busy, how
 * many articles the DOM holds, what every article's `aria-setsize` says, and the `aria-posinset` of the article that
 * has the focus.
 *
 * The specimen draws it beside the feed.
 *
 * @param props - The report.
 * @returns The panel.
 *
 * @example
 * ```tsx
 * <AttributesPanel report={reportOf(state)} />
 * ```
 */
export function AttributesPanel({
  report,
}: AttributesPanelProps): ReactElement {
  return (
    <section aria-labelledby="attributes-heading" className={REPORT_CLASS}>
      <h2
        className="text-base font-semibold text-neutral-50"
        id="attributes-heading"
      >
        What the page holds
      </h2>
      <dl className={REPORT_LIST_CLASS}>
        <dt className={REPORT_NAME_CLASS}>role</dt>
        <dd className={REPORT_VALUE_CLASS}>feed</dd>
        <dt className={REPORT_NAME_CLASS}>name</dt>
        <dd className={REPORT_VALUE_CLASS}>{FEED_NAME}</dd>
        <dt className={REPORT_NAME_CLASS}>aria-busy</dt>
        <dd className={REPORT_VALUE_CLASS} data-feed-report="busy">
          {String(report.isBusy)}
        </dd>
        <dt className={REPORT_NAME_CLASS}>articles in the DOM</dt>
        <dd className={REPORT_VALUE_CLASS} data-feed-report="loaded">
          {report.loaded}
        </dd>
        <dt className={REPORT_NAME_CLASS}>aria-setsize on each</dt>
        <dd className={REPORT_VALUE_CLASS} data-feed-report="setsize">
          {report.setSize}
        </dd>
        <dt className={REPORT_NAME_CLASS}>focused aria-posinset</dt>
        <dd className={REPORT_VALUE_CLASS} data-feed-report="position">
          {report.focusedPosition ?? '(none)'}
        </dd>
      </dl>
      <p className="text-xs text-neutral-300">
        -1 says the total is not known. Once the feed has ended it says how many
        articles there are.
      </p>
    </section>
  )
}
