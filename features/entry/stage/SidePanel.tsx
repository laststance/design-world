import type { ReactElement } from 'react'

import type { FirstScreenView } from './first-screen-view.ts'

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
          <p className="entry-used-for">{view.usedFor}</p>
        </div>
      )}
      <div className="first-screen-part">
        <p className="first-screen-label">
          Checks <span className="first-screen-count">{view.checkCount}</span>
        </p>
        <ol className="first-screen-checks">
          {view.checks.map((check) => (
            <li key={check}>{check}</li>
          ))}
        </ol>
      </div>
    </div>
  )
}
