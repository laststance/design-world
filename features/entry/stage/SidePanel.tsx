import { Fragment, type ReactElement, type ReactNode } from 'react'

import { proseRunsOf } from '../../../lib/code-spans.ts'

import type { FirstScreenView } from './first-screen-view.ts'

/**
 * Turns a prose sentence into inline text, `<code>` elements for CSS/ARIA hyphenated names and backtick spans, and
 * `.code-punct` spans keeping trailing punctuation attached to its code span.
 *
 * @param sentence - A `usedFor` paragraph or check item.
 * @returns Inline React nodes for the sentence.
 */
function renderProse(sentence: string): ReactNode[] {
  return proseRunsOf(sentence).map((run, index) => {
    const key = `${String(index)}-${run.text}`
    // Code span with a quotation mark before or punctuation after, kept together inside `.code-punct`
    if (run.isCode && (run.punctuation ?? run.opening) !== undefined) {
      return (
        <span className="code-punct" key={key}>
          {run.opening}
          <code>{run.text}</code>
          {run.punctuation}
        </span>
      )
    }
    // Standalone code span
    if (run.isCode) {
      return <code key={key}>{run.text}</code>
    }
    return <Fragment key={key}>{run.text}</Fragment>
  })
}

/**
 * The first screen's side column: what the thing is used for (an entry's own text; a decision has none) and all of its
 * checks, as a numbered list (a numeral is no control, which a ring beside each check looked like). A page says each
 * check once, here. It holds the same words whichever variant is on the stage, so it needs no part of the stage's state
 * and nothing in it moves at a switch.
 *
 * {@link EntryStage} renders it beside the stage, under it or alone when the entry shows no variant.
 *
 * @param props - The first screen's view.
 * @returns The column.
 *
 * @example
 * ```tsx
 * <SidePanel view={view} />
 * ```
 */
export function SidePanel({
  view,
}: {
  readonly view: FirstScreenView
}): ReactElement {
  return (
    <div
      className="first-screen-side"
      id={`${view.subjectId}-first-screen-side`}
      tabIndex={-1}
    >
      {/* A decision has no Used for of its own: the entries it compares each say theirs lower on the page */}
      {view.usedFor !== null && (
        <div className="first-screen-part">
          <p className="first-screen-label">Used for</p>
          <p className="entry-used-for">{renderProse(view.usedFor)}</p>
        </div>
      )}
      <div className="first-screen-part">
        <p className="first-screen-label">
          Checks <span className="first-screen-count">{view.checkCount}</span>
        </p>
        <ol className="first-screen-checks">
          {view.checks.map((check) => (
            <li key={check}>
              <span className="first-screen-check-text">
                {renderProse(check)}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}
