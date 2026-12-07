import type { ReactElement } from 'react'

import { PANEL_IDS, PANEL_WORDS } from './bar-controls.ts'
import type { PanelId } from './bar-controls.ts'
import { PANEL_CLASS } from './class-names.ts'

/** One line of a panel: its words, and whether it is the line the macro is at now. */
interface PanelLine {
  /** What the line says. */
  readonly words: string
  /** Whether the line is the macro's place now, which is set in a heavier weight. */
  readonly isNow?: boolean
}

/** The made-up lines of a panel, in the order they are read. */
type PanelContent = readonly PanelLine[]

/**
 * What each panel shows, made up for this page: the steps around "Step 3 of 8" of the status line, a few lines of a log
 * and two settings. No product, no person and no real file stands in them.
 */
const PANEL_CONTENT: Readonly<Record<PanelId, PanelContent>> = {
  steps: [
    { words: '2. Open the folder' },
    { words: '3. Rename invoices', isNow: true },
    { words: '4. Sort into folders' },
  ],
  log: [
    { words: '0:02 Opened folder' },
    { words: '0:05 Renamed 6 files' },
    { words: '0:09 Started step 3', isNow: true },
  ],
  settings: [
    { words: 'Ask before stopping: on' },
    { words: 'Step numbers: off' },
  ],
}

/** What {@link ScreenPanels} draws. */
interface ScreenPanelsProps {
  /** The panels that are open now. */
  readonly openPanels: readonly PanelId[]
}

/**
 * Draws the three panels of the made-up screen, each in a place of its own: side by side where the screen is 36rem wide or
 * more, and one under another below. A panel that is open is drawn; one that is closed keeps its place, fades out and is
 * out of the page's tree, so that the screen has the same height whichever panels are open and nothing under the bar moves
 * when a panel opens or closes.
 *
 * Each panel is a region named by its panel ("Steps panel") and is marked as an open overlay while it is open
 * (`data-specimen-overlay`, `data-open`), so that Escape inside the stage's frame closes it and leaves the specimen
 * only when no panel is open. {@link Desk} draws it over the grey lines of the screen.
 *
 * @param props - The panels that are open.
 * @returns The grid of the panels.
 *
 * @example
 * ```tsx
 * <ScreenPanels openPanels={['steps']} />
 * ```
 */
export function ScreenPanels({ openPanels }: ScreenPanelsProps): ReactElement {
  return (
    <div className="relative grid min-h-44 content-start gap-3 p-3 @min-[36rem]/screen:grid-cols-3">
      {PANEL_IDS.map((panel) => {
        const isOpen = openPanels.includes(panel)
        return (
          <section
            aria-label={`${PANEL_WORDS[panel]} panel`}
            className={PANEL_CLASS}
            data-closed={isOpen ? undefined : ''}
            data-open={isOpen ? '' : undefined}
            data-specimen-overlay=""
            key={panel}
          >
            <p className="text-sm font-semibold text-neutral-50">
              {PANEL_WORDS[panel]}
            </p>
            <ul className="mt-2 grid gap-1 text-sm text-neutral-300">
              {PANEL_CONTENT[panel].map((line) => (
                <li
                  className={
                    line.isNow === true
                      ? 'font-semibold text-neutral-50'
                      : undefined
                  }
                  key={line.words}
                >
                  {line.words}
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
