import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'

import type { DeskState } from './bar-controls.ts'
import { BAR_ROW_CLASS } from './class-names.ts'
import { Desk } from './Desk.tsx'
import { PanelButtons } from './PanelButtons.tsx'
import { StatePill } from './StatePill.tsx'

/** The states of the stop pill, named; each is drawn as a sample of the key by the pill itself. */
const STATES: readonly DeskState[] = [
  {
    id: 'playing',
    name: 'Playing',
    text: 'A red pill: a dot, "Playing" and a stop square (the dot pulses on the live bar). The whole pill is the stop.',
    phases: ['playing'],
  },
  {
    id: 'hover-focus',
    name: 'Hover and focus',
    text: 'The word "Playing" turns into "Stop" and the pill brightens, so a press is no surprise.',
    phases: ['playing'],
    isHeld: true,
  },
  {
    id: 'waiting',
    name: 'Waiting for you',
    text: 'An amber pill of the same width says "Waiting for you"; pressing it answers the question.',
    phases: ['waiting'],
  },
  {
    id: 'stopped',
    name: 'Stopped',
    text: 'An outlined pill with a return arrow says "Clear stop"; pressing it takes the macro back to idle.',
    phases: ['stopped'],
  },
  {
    id: 'idle',
    name: 'Idle',
    text: 'A quiet pill says "Idle". It has nothing to do, so it answers no pointer, but it stays on the Tab path and the words stay on screen.',
    phases: ['idle'],
  },
  {
    id: 'same-width',
    name: 'Same width',
    text: 'The pill is as wide in Idle as in Waiting for you, so the panel buttons beside it never move.',
    phases: ['waiting', 'idle'],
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
