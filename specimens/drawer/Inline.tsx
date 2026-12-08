import { useId } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import {
  PANEL_SURFACE_CLASS,
  PANEL_TITLE_CLASS,
} from '../shared/class-names.ts'
import { useFileNotes } from '../shared/file-notes.ts'
import type { SpecimenProps } from '../specimen-state.ts'

import { MAIN_SCROLL_SHADOW_CLASS } from './class-names.ts'
import { PanelDetails, PanelFileList } from './PanelParts.tsx'
import { useRowPanel } from './row-panel.ts'
import { StateKey } from './StateKey.tsx'

/**
 * Drawer, Inline: the details are a panel that is part of the layout, to the right of the list. A row opens its
 * file there in place, with nothing moving over the content and focus staying on the row; the panel stays while the
 * reader works in the list, and its close button or Escape close it, focus going back to the row that opened it.
 * Below 768 px the panel is under the list, at the full width.
 * Under the list stands the key of its states, in the same scrolling area, so that it never moves the drawer.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `drawer--inline`.
 *
 * @param props - The state the specimen starts in.
 * @returns The fake application with its panel.
 *
 * @example
 * ```tsx
 * <Inline initialState="open" />
 * ```
 */
export default function Inline({ initialState }: SpecimenProps): ReactElement {
  const panel = useRowPanel(initialState)
  const notes = useFileNotes()
  const panelId = useId()
  const headingId = useId()
  return (
    <AppScreen
      aside={
        <section
          aria-labelledby={headingId}
          className={`${PANEL_SURFACE_CLASS} max-h-[55%] w-full shrink-0 overflow-y-auto border-t border-white/10 md:h-full md:max-h-none md:w-80 md:border-t-0 md:border-l`}
          data-open={panel.isOpen ? '' : undefined}
          data-specimen-overlay=""
          id={panelId}
        >
          {panel.isOpen ? (
            <PanelDetails headingId={headingId} notes={notes} panel={panel} />
          ) : (
            <div className="px-5 py-4">
              <h2 className={PANEL_TITLE_CLASS} id={headingId}>
                Details
              </h2>
              <p className="mt-2 text-sm text-neutral-400">
                Choose a file to see its details here.
              </p>
            </div>
          )}
        </section>
      }
      mainClassName={MAIN_SCROLL_SHADOW_CLASS}
    >
      <PanelFileList onOpen={panel.open} panel={panel} panelId={panelId} />
      <StateKey kind="inline" />
    </AppScreen>
  )
}
