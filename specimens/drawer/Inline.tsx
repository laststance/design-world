import { Button } from '@base-ui/react/button'
import { useId } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import {
  PANEL_SURFACE_CLASS,
  PANEL_TITLE_CLASS,
  QUIET_BUTTON_CLASS,
  ROW_OPENER_CLASS,
} from '../shared/class-names.ts'
import { FileDetails } from '../shared/FileDetails.tsx'
import { FileList } from '../shared/FileList.tsx'
import { rowIdOf, startMarkOf } from '../shared/sample-files.ts'
import type { SpecimenProps } from '../specimen-state.ts'

import { useInlinePanel } from './inline-panel.ts'

/**
 * Drawer, Inline: the details are a panel that is part of the layout, to the right of the list. A row opens its
 * file there in place, with nothing moving over the content; the panel stays while the reader works in the list,
 * and its close button or Escape close it, focus going back to the row that opened it. Below 768 px the panel is
 * under the list, at the full width.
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
  const panel = useInlinePanel(initialState)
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
            <FileDetails
              closeControl={
                <Button
                  className={QUIET_BUTTON_CLASS}
                  data-specimen-start=""
                  onClick={panel.close}
                >
                  Close
                </Button>
              }
              file={panel.file}
              title={
                <h2 className={PANEL_TITLE_CLASS} id={headingId}>
                  {panel.file.name}
                </h2>
              }
            />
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
    >
      <FileList
        activeFileId={panel.isOpen ? panel.file.id : null}
        renderName={(file) => (
          <Button
            aria-controls={panelId}
            aria-expanded={panel.isOpen && panel.file.id === file.id}
            className={ROW_OPENER_CLASS}
            id={rowIdOf(file.id)}
            onClick={() => {
              panel.open(file.id)
            }}
            {...startMarkOf(file.id)}
          >
            {file.name}
          </Button>
        )}
      />
    </AppScreen>
  )
}
