import type { ReactElement } from 'react'

import type { FirstScreenView } from './first-screen-view.ts'

/**
 * The first screen's side column: what the thing is used for (an entry's own text; a decision has none) and the
 * checks, five at most with a link to the rest. It holds the same words whichever variant is on the stage, so it
 * needs no part of the stage's state and nothing in it moves at a switch.
 *
 * {@link EntryStage} renders it beside the stage, or alone when the entry shows no variant.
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
        <>
          <p className="first-screen-label">Used for</p>
          <p className="entry-used-for">{view.usedFor}</p>
        </>
      )}
      <p className="first-screen-label">
        Checks <span className="first-screen-count">{view.checkCount}</span>
      </p>
      <ul className="first-screen-checks">
        {view.checks.map((check) => (
          <li key={check}>{check}</li>
        ))}
      </ul>
      {view.moreChecks !== null && (
        <a className="first-screen-more" href={view.checksAddress}>
          {view.moreChecks}
        </a>
      )}
    </div>
  )
}
