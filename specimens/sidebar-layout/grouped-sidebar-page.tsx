import type { ReactElement } from 'react'

/** A figure on the made-up page: what it counts, and how many. */
const FACTS: readonly { readonly label: string; readonly value: string }[] = [
  { label: 'Open items', value: '12' },
  { label: 'Changed today', value: '3' },
  { label: 'Waiting for review', value: '2' },
]

/** A line of the made-up page's list of recent changes: what happened, and when. */
const RECENT_CHANGES: readonly {
  readonly what: string
  readonly when: string
}[] = [
  { what: 'The nightly run moved to 02:00', when: 'Today, 09:40' },
  { what: 'A token was rotated', when: 'Today, 08:15' },
  { what: 'A member joined the workspace', when: 'Yesterday' },
  { what: 'An image was pushed', when: 'Monday' },
]

/** What {@link GroupedSidebarPage} draws. */
interface GroupedSidebarPageProps {
  /** Whether the sidebar is shut because the window is too narrow to put it beside the page. */
  readonly isSidebarShut: boolean
}

/**
 * The page the grouped sidebar opens: three figures and a list of recent changes, the same under every page's name, so
 * that the screen reads as a page of an application and not as a skeleton. Where the sidebar is shut (a window narrower
 * than 768px, where it lies over the page and starts away), one line says so and says how to open it, since the sidebar is
 * the specimen's subject and the first screen of a phone does not show it.
 *
 * Drawn by {@link GroupedSidebar}, under the heading and the status line of the page that is open.
 *
 * @param props - Whether the sidebar is shut.
 * @returns The hint (when the sidebar is shut), the figures and the list.
 *
 * @example
 * ```tsx
 * <GroupedSidebarPage isSidebarShut />
 * ```
 */
export function GroupedSidebarPage({
  isSidebarShut,
}: GroupedSidebarPageProps): ReactElement {
  return (
    <>
      {/* The sidebar is the subject and a phone's first screen does not show it: the page says where it is */}
      {isSidebarShut ? (
        <p className="text-sm text-neutral-300">
          The sidebar is shut on a narrow screen. Press the button at the top
          left to open it.
        </p>
      ) : null}
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {FACTS.map((fact) => (
          <div className="rounded-2xl bg-white/[0.06] p-4" key={fact.label}>
            <dt className="text-sm text-neutral-300">{fact.label}</dt>
            <dd className="mt-1 text-2xl font-semibold text-white">
              {fact.value}
            </dd>
          </div>
        ))}
      </dl>
      <section aria-labelledby="recent-changes">
        <h2 className="text-sm font-semibold text-white" id="recent-changes">
          Recent changes
        </h2>
        <ul className="mt-2 flex flex-col gap-2">
          {RECENT_CHANGES.map((change) => (
            <li
              className="flex flex-wrap items-baseline justify-between gap-x-4 rounded-xl bg-white/[0.06] px-4 py-3 text-sm text-neutral-100"
              key={change.what}
            >
              <span>{change.what}</span>
              <span className="text-neutral-400">{change.when}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}
