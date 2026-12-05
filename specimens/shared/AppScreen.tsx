import type { ReactElement, ReactNode } from 'react'

/**
 * The sections of the fake application, drawn on its rail: a house, a folder, a speech bubble and a gear, in the first
 * of which the reader is. The rail is a picture of the application's frame, hidden from assistive technology and no
 * control, so its marks are drawn and carry no name.
 */
const RAIL_SECTIONS: readonly {
  readonly name: string
  readonly path: string
  readonly isCurrent: boolean
}[] = [
  {
    name: 'home',
    path: 'M2.5 7.5 8 3l5.5 4.5M4 6.8V13h8V6.8',
    isCurrent: true,
  },
  { name: 'files', path: 'M2 4.5h4l1.2 1.5H14v6.5H2z', isCurrent: false },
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
  /** Whether the screen is inert, behind a modal drawer or dialog; not by default. */
  readonly inert?: boolean
}

/**
 * The fake application every specimen runs in: a narrow rail of the application's sections (decoration, hidden
 * from assistive technology), the main area, and an optional column at its right. It fills the window, which is
 * the frame on the stage and the whole page when the specimen opens in a tab of its own. Below 768 px the rail goes
 * and the column moves under the main area, so that a narrow frame keeps every control at its full size.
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
      <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white">
        {children}
      </main>
      {aside}
    </div>
  )
}
