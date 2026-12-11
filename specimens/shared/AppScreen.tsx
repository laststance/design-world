import type { ReactElement, ReactNode } from 'react'

/**
 * The sections of the fake application, drawn on its rail: a house, a folder, a speech bubble and a gear, in the second
 * of which the reader is (the application lists files). The rail is a picture of the application's frame, hidden from
 * assistive technology and no control, so its marks are drawn and carry no name (the review of #185, `P3`: four blank
 * squares read as a placeholder). Each path is drawn on a 16 by 16 grid with a stroke of 1.6px.
 */
const RAIL_SECTIONS: readonly {
  readonly name: string
  readonly path: string
  readonly isCurrent: boolean
}[] = [
  {
    name: 'home',
    path: 'M2.5 7.5 8 3l5.5 4.5M4 6.8V13h8V6.8',
    isCurrent: false,
  },
  { name: 'files', path: 'M2 4.5h4l1.2 1.5H14v6.5H2z', isCurrent: true },
  { name: 'chat', path: 'M2.5 3.5h11v7h-6L4.5 13v-2.5h-2z', isCurrent: false },
  {
    name: 'settings',
    path: 'M8 5.6a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8M8 2v1.4M8 12.6V14M2 8h1.4M12.6 8H14M3.8 3.8l1 1M11.2 11.2l1 1M3.8 12.2l1-1M11.2 4.8l1-1',
    isCurrent: false,
  },
]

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
  /**
   * Whether the shell frames a fake application screen (`screen`, the default: fills the window with its own scroller
   * and rail) or a plain reading document (`document`: no rail and no inner scroller, so the page scrolls naturally like
   * the static specimens beside it).
   */
  readonly layout?: 'screen' | 'document'
  /** Classes added to the main area, such as the scroll padding that gives a sticky panel room; none by default. */
  readonly mainClassName?: string
  /** Whether the screen is inert, behind a modal drawer or dialog; not by default. */
  readonly inert?: boolean
  /**
   * Whether the main area is a Tab stop of its own; not by default (see {@link AppScreen}). A layout whose controls all
   * stand in its sidebar and its top bar leaves the main area with words alone, which scroll in a phone's window, and a
   * region that scrolls and holds nothing the keyboard reaches can be scrolled by no key (axe's
   * `scrollable-region-focusable`): such a layout asks for it.
   */
  readonly isMainTabStop?: boolean
}

/** What the screen's own root takes: it fills the window and keeps what overflows inside it. */
const ROOT_CLASS =
  'flex h-dvh w-full flex-col overflow-hidden bg-neutral-950 text-neutral-100'

/** The main area: it scrolls on its own, and draws a ring when a script gives it the focus (it is no Tab stop: see below). */
const MAIN_CLASS =
  'flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white'

/** The plain-document root: fills at least the window height and lets the document scroll as one page. */
const DOCUMENT_ROOT_CLASS = 'min-h-dvh w-full bg-neutral-950 text-neutral-100'

/** The main area of a plain document: no inner scroller, keeps the focus ring for programmatic focus. */
const DOCUMENT_MAIN_CLASS =
  'flex min-w-0 flex-col focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white'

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
 * sidebar in `start` and its header in `top`, so that the landmarks stand where a reader of the tree expects them. A
 * React specimen whose subject is a plain reading document (such as `reading-progress--combo-gems`, whose sibling
 * variants are static documents) asks for `layout="document"` so it drops both the rail and the trapped inner scroller
 * while keeping the shared shell.
 *
 * @param props - The main area, the optional columns and bar, the layout mode, and whether the screen is inert.
 * @returns The application's screen, or the plain document wrapper.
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
  layout = 'screen',
  mainClassName = '',
  inert = false,
  isMainTabStop = false,
}: AppScreenProps): ReactElement {
  // A plain reading document uses no application rail and no trapped inner scroller
  if (layout === 'document') {
    return (
      <div className={DOCUMENT_ROOT_CLASS} inert={inert}>
        <main
          tabIndex={-1}
          className={`${DOCUMENT_MAIN_CLASS} ${mainClassName}`.trim()}
        >
          {children}
        </main>
      </div>
    )
  }
  const columns = (
    <>
      {/* The shared rail is a picture of the application's sections, each drawn as a mark */}
      {hasRail ? (
        <div
          aria-hidden="true"
          className="hidden w-14 shrink-0 flex-col items-center gap-3 border-r border-white/10 bg-neutral-900 py-4 md:flex"
        >
          {RAIL_SECTIONS.map((section) => (
            <span
              className={`flex size-7 items-center justify-center rounded-lg ${section.isCurrent ? 'bg-neutral-200 text-neutral-900' : 'text-neutral-400'}`}
              key={section.name}
            >
              <svg
                className="size-4"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="1.6"
                viewBox="0 0 16 16"
              >
                <path d={section.path} />
              </svg>
            </span>
          ))}
        </div>
      ) : null}
      {start}
      <main
        tabIndex={isMainTabStop ? 0 : -1}
        className={`${MAIN_CLASS} ${mainClassName}`.trim()}
      >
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
