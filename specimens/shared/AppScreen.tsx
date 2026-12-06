import type { ReactElement, ReactNode } from 'react'

/** What {@link AppScreen} lays out. */
interface AppScreenProps {
  /** The main area: the file list. */
  readonly children: ReactNode
  /** A column at the right of the main area, part of the layout (Push's drawer, Inline's panel); none by default. */
  readonly aside?: ReactNode
  /** Whether the screen is inert, behind a modal drawer or dialog; not by default. */
  readonly inert?: boolean
}

/**
 * The fake application every specimen runs in: a narrow rail of the application's sections (decoration, hidden
 * from assistive technology), the main area, and an optional column at its right. It fills the window, which is
 * the frame on the stage and the whole page when the specimen opens in a tab of its own. Below 768 px the rail goes
 * and the column moves under the main area, so that a narrow frame keeps every control at its full size.
 *
 * The main area scrolls, and Firefox makes a scrolling box a Tab stop of its own, one that a positioned child of the
 * specimen can lie over (its ring and its centre) and that no reader needs: every control inside the area takes the
 * focus, and the page scrolls to it. So the area is left out of the Tab order (`tabIndex={-1}`); it still takes the
 * focus from a script or a click.
 *
 * Every specimen renders it once, around its {@link FileList}; Push and Inline put their panel in `aside`, and the
 * modal ones (Overlay, Confirmation) make it inert while their drawer or dialog is open.
 *
 * @param props - The main area, the optional column, and whether the screen is inert.
 * @returns The application's screen.
 *
 * @example
 * ```tsx
 * <AppScreen aside={<aside>Details</aside>}>
 *   <FileList renderName={(file) => <button type="button">{file.name}</button>} />
 * </AppScreen>
 * ```
 */
export function AppScreen({
  children,
  aside,
  inert = false,
}: AppScreenProps): ReactElement {
  return (
    <div
      className="flex h-dvh w-full flex-col overflow-hidden bg-neutral-950 text-neutral-100 md:flex-row"
      inert={inert}
    >
      <div
        aria-hidden="true"
        className="hidden w-14 shrink-0 flex-col items-center gap-3 border-r border-white/10 bg-neutral-900 py-4 md:flex"
      >
        <span className="size-7 rounded-lg bg-neutral-200" />
        <span className="size-7 rounded-lg bg-white/15" />
        <span className="size-7 rounded-lg bg-white/10" />
        <span className="size-7 rounded-lg bg-white/10" />
      </div>
      <main
        tabIndex={-1}
        className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white"
      >
        {children}
      </main>
      {aside}
    </div>
  )
}
