import type { ReactElement, ReactNode } from 'react'

/** What {@link AppScreen} lays out. */
interface AppScreenProps {
  /** The main area: the file list. */
  readonly children: ReactNode
  /** A column at the right of the main area, part of the layout (Push's drawer, Inline's panel); none by default. */
  readonly aside?: ReactNode
  /** A column at the left of the main area, which belongs to the layout shown (a sidebar); none by default. */
  readonly start?: ReactNode
  /** A bar across the top of the whole screen, above the columns (a docs site's header); none by default. */
  readonly top?: ReactNode
  /** Whether the shared rail stands at the far left; it does by default. A screen that is itself a layout draws its own. */
  readonly hasRail?: boolean
  /** Classes added to the main area, such as the scroll padding that gives a sticky panel room; none by default. */
  readonly mainClassName?: string
  /** Whether the screen is inert, behind a modal drawer or dialog; not by default. */
  readonly inert?: boolean
}

/** What the screen's own root takes: it fills the window and keeps what overflows inside it. */
const ROOT_CLASS =
  'flex h-dvh w-full flex-col overflow-hidden bg-neutral-950 text-neutral-100'

/** The main area: it scrolls on its own, and draws a ring when a script gives it the focus (it is no Tab stop: see below). */
const MAIN_CLASS =
  'flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white'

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
 * modal ones (Overlay, Confirmation) make it inert while their drawer or dialog is open. A specimen that is a whole
 * application screen (a layout with a sidebar of its own, a docs site) takes the rail away with `hasRail`, puts its
 * sidebar in `start` and its header in `top`, so that the landmarks stand where a reader of the tree expects them.
 *
 * @param props - The main area, the optional columns and bar, and whether the screen is inert.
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
  start,
  top,
  hasRail = true,
  mainClassName = '',
  inert = false,
}: AppScreenProps): ReactElement {
  const columns = (
    <>
      {/* The shared rail is a picture of the application's other sections */}
      {hasRail ? (
        <div
          aria-hidden="true"
          className="hidden w-14 shrink-0 flex-col items-center gap-3 border-r border-white/10 bg-neutral-900 py-4 md:flex"
        >
          <span className="size-7 rounded-lg bg-neutral-200" />
          <span className="size-7 rounded-lg bg-white/15" />
          <span className="size-7 rounded-lg bg-white/10" />
          <span className="size-7 rounded-lg bg-white/10" />
        </div>
      ) : null}
      {start}
      <main tabIndex={-1} className={`${MAIN_CLASS} ${mainClassName}`.trim()}>
        {children}
      </main>
      {aside}
    </>
  )
  // A screen with a bar across its top stacks the bar over a row of columns that fills what is left
  if (top !== undefined) {
    return (
      <div className={ROOT_CLASS} inert={inert}>
        {top}
        <div className="relative flex min-h-0 flex-1 flex-col md:flex-row">
          {columns}
        </div>
      </div>
    )
  }
  return (
    <div className={`${ROOT_CLASS} md:flex-row`} inert={inert}>
      {columns}
    </div>
  )
}
