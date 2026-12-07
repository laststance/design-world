import type { ReactElement } from 'react'

import type { BarControls, PanelId } from './bar-controls.ts'
import { LABELLED_BUTTON_CLASS, ROUND_BUTTON_CLASS } from './class-names.ts'
import { Glyph } from './Glyph.tsx'
import type { GlyphName } from './Glyph.tsx'

/** The three panels, each with its words and its drawing. */
const PANELS: readonly {
  readonly id: PanelId
  readonly words: string
  readonly glyph: GlyphName
}[] = [
  { id: 'steps', words: 'Steps', glyph: 'steps' },
  { id: 'log', words: 'Log', glyph: 'log' },
  { id: 'settings', words: 'Settings', glyph: 'settings' },
]

/** What {@link PanelButtons} draws. */
interface PanelButtonsProps {
  /** The desk's controls: which panels are open and how to toggle one. */
  readonly bar: BarControls
  /** Whether each button shows its name beside its icon; the round buttons carry the name only as their label. */
  readonly isLabelled?: boolean
}

/**
 * Draws the three panel buttons of the bar. Each is a toggle: pressing it opens its panel, pressing it again closes it,
 * and `aria-pressed` says which are open. The round form is a bare icon at rest and a tinted disc while its panel is
 * open; the labelled form, which the opened island and the fan-out use, writes the name beside the icon.
 *
 * The five layouts of the menu bar extra entry draw it.
 *
 * @param props - The desk's controls and whether the buttons are labelled.
 * @returns The three buttons.
 *
 * @example
 * ```tsx
 * <PanelButtons bar={bar} />
 * ```
 */
export function PanelButtons({
  bar,
  isLabelled = false,
}: PanelButtonsProps): ReactElement {
  return (
    <>
      {PANELS.map((panel) => (
        <button
          aria-label={isLabelled ? undefined : `${panel.words} panel`}
          aria-pressed={bar.openPanels.includes(panel.id)}
          className={
            isLabelled
              ? LABELLED_BUTTON_CLASS
              : `${ROUND_BUTTON_CLASS} aria-pressed:border-sky-300 aria-pressed:bg-sky-500/30 aria-pressed:hover:bg-sky-500/40 aria-pressed:active:bg-sky-500/50`
          }
          key={panel.id}
          onClick={() => {
            bar.onTogglePanel(panel.id)
          }}
          type="button"
        >
          <Glyph name={panel.glyph} />
          {isLabelled ? panel.words : null}
        </button>
      ))}
    </>
  )
}
