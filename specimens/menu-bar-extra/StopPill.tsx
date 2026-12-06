import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'

import { BAR_ROW_CLASS } from './class-names.ts'
import { Desk } from './Desk.tsx'
import type { DeskState } from './Desk.tsx'
import { PanelButtons } from './PanelButtons.tsx'
import { StatePill } from './StatePill.tsx'

/** The states of the stop pill, named. */
const STATES: readonly DeskState[] = [
  {
    name: 'Playing',
    text: 'A red pill: a pulsing dot, "Playing" and a stop square. The whole pill is the stop.',
  },
  {
    name: 'Hover and focus',
    text: 'The word "Playing" turns into "Stop" and the pill brightens, so a press is no surprise.',
  },
  {
    name: 'Waiting for you',
    text: 'An amber pill of the same width says "Waiting for you"; pressing it answers the question.',
  },
  {
    name: 'Stopped',
    text: 'An outlined pill with a return arrow says "Clear stop"; pressing it takes the macro back to idle.',
  },
  {
    name: 'Idle',
    text: 'A quiet pill says "Idle". It holds no action, and the words stay on screen.',
  },
  {
    name: 'Same width',
    text: 'The pill keeps one width in every phase, so the panel buttons beside it never move.',
  },
]

/**
 * Menu bar extra as one stop pill: the acting label and the stop button of a bar become one pill that always says the
 * state in words and, while the macro plays, stops it with one press anywhere on it. The three panel buttons lose their
 * plates and stay beside it; a made-up screen above shows the bar, and a switch puts the macro in any phase.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `menu-bar-extra--stop-pill`.
 *
 * @returns The desk with the pill.
 *
 * @example
 * ```tsx
 * <StopPill />
 * ```
 */
export default function StopPill(): ReactElement {
  return (
    <AppScreen>
      <Desk
        heading="Stop pill"
        intro="One pill in the menu bar says the state in words and is the stop. The panel buttons stay at its left, without plates."
        states={STATES}
      >
        {(bar) => (
          <div className={BAR_ROW_CLASS}>
            <PanelButtons bar={bar} />
            <StatePill bar={bar} />
          </div>
        )}
      </Desk>
    </AppScreen>
  )
}
