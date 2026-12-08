import { useId, useRef } from 'react'
import type { ReactElement } from 'react'
import { flushSync } from 'react-dom'

import { AppScreen } from '../shared/AppScreen.tsx'
import { PANEL_SURFACE_CLASS } from '../shared/class-names.ts'
import { useFileNotes } from '../shared/file-notes.ts'
import type { SpecimenProps } from '../specimen-state.ts'

import { DRAWER_EASE_CLASS, MAIN_SCROLL_SHADOW_CLASS } from './class-names.ts'
import { PanelDetails, PanelFileList } from './PanelParts.tsx'
import { useRowPanel } from './row-panel.ts'
import { StateKey } from './StateKey.tsx'

/**
 * Drawer, Push: a drawer from the right that pushes the list narrower instead of covering it. It is not modal: the
 * list stays usable while it is open (another row shows that file's details), the keyboard goes from the list into it
 * and out of it in the order of the page, and Escape or its close button close it, focus returning to the row that
 * opened it. Below 768 px it opens under the list, at the full width.
 * Under the list stands the key of its states, in the same scrolling area, so that it never moves the drawer.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `drawer--push`.
 *
 * @param props - The state the specimen starts in.
 * @returns The fake application with its drawer column.
 *
 * @example
 * ```tsx
 * <Push initialState="open" />
 * ```
 */
export default function Push({ initialState }: SpecimenProps): ReactElement {
  const panel = useRowPanel(initialState)
  const notes = useFileNotes()
  const closeRef = useRef<HTMLButtonElement>(null)
  const panelId = useId()
  const headingId = useId()

  const open = (fileId: string): void => {
    const wasClosed = !panel.isOpen
    flushSync(() => {
      panel.open(fileId)
    })
    // The drawer that opens takes focus; in one that is open the reader goes on in the list, from file to file
    if (wasClosed) {
      closeRef.current?.focus()
    }
  }

  return (
    <AppScreen
      aside={
        // Closed it keeps its place in the page, hidden and without a width, so that it can push and give way
        // Under 768px its width is `auto`, which fills the column and cannot be animated: a window that crosses 768px then
        // never slides the panel from the full width to 360px, which squeezed the list's names onto two lines on the way
        <div
          aria-labelledby={headingId}
          className={`${PANEL_SURFACE_CLASS} invisible max-h-[60dvh] shrink-0 max-md:w-auto overflow-y-auto border-t border-white/10 outline-none not-data-open:max-md:hidden data-open:visible md:h-full md:max-h-none md:w-0 md:overflow-hidden md:border-t-0 md:data-open:w-[360px] md:data-open:border-l motion-safe:md:transition-[width,visibility] motion-safe:md:duration-150 motion-safe:md:data-open:transition-[width] motion-safe:md:data-open:duration-300 ${DRAWER_EASE_CLASS}`}
          data-layout-motion="width"
          data-open={panel.isOpen ? '' : undefined}
          data-specimen-overlay=""
          id={panelId}
          role="dialog"
          tabIndex={-1}
        >
          <div className="h-full min-w-[min(320px,90vw)]">
            <PanelDetails
              closeRef={closeRef}
              headingId={headingId}
              notes={notes}
              panel={panel}
            />
          </div>
        </div>
      }
      mainClassName={MAIN_SCROLL_SHADOW_CLASS}
    >
      <PanelFileList
        onOpen={open}
        opensDialog
        panel={panel}
        panelId={panelId}
      />
      <StateKey kind="push" />
    </AppScreen>
  )
}
