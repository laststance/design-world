import type { MacroPhase } from './macro-model.ts'

/** The three panels a button of the bar opens. */
export type PanelId = 'steps' | 'log' | 'settings'

/** The three panels, in the order the bar lists them. */
export const PANEL_IDS: readonly PanelId[] = ['steps', 'log', 'settings']

/** The words of each panel: its button's name, its title and the readout of the open panels. */
export const PANEL_WORDS: Readonly<Record<PanelId, string>> = {
  steps: 'Steps',
  log: 'Log',
  settings: 'Settings',
}

/** What a layout of the bar gets from the desk: the phase and what its controls do. */
export interface BarControls {
  /** The phase of the macro player. */
  readonly phase: MacroPhase
  /** The panels that are open now. */
  readonly openPanels: readonly PanelId[]
  /** Opens a closed panel, or closes an open one. */
  readonly onTogglePanel: (panel: PanelId) => void
  /** Stops the macro. */
  readonly onStop: () => void
  /** Clears a stop, which takes the macro back to idle. */
  readonly onClear: () => void
  /** Answers the question a waiting macro asked, so that it plays on. */
  readonly onAnswer: () => void
  /**
   * Whether the bar is a picture in the state key and not the live bar: it draws no `id` (the live bar's popups own
   * them, and a page holds each once), and nothing in it runs an animation that never ends (a key's samples are held
   * still).
   */
  readonly isPinned: boolean
  /**
   * Whether what a pointer or the keyboard makes is held on (a pill's "Stop", a stop's name, a ring's words, an opened
   * island or fan). Only a pinned bar holds it, by a mark and never by the pointer; the live bar leaves it to the pointer
   * and the keyboard.
   */
  readonly isHeld: boolean
}

/** One named state of a layout, which the state key draws as a sample of the layout's part of the bar. */
export interface DeskState {
  /** The state's id, unique in its layout. */
  readonly id: string
  /** The state's name. */
  readonly name: string
  /** One sentence about what the sample shows. */
  readonly text: string
  /** The phases the sample draws, one bar for each, one over another (a state of one phase has one). */
  readonly phases: readonly MacroPhase[]
  /** Whether the sample holds on what a pointer or the keyboard makes; no by default. */
  readonly isHeld?: boolean
  /** The panels that are open in the sample; none by default. */
  readonly openPanels?: readonly PanelId[]
  /** Classes of the box round the sample's bar that give it the room under it that a popup of the bar needs; none by default. */
  readonly roomClass?: string
}

/** What a pinned bar's controls do: nothing, since a sample is a picture and its controls are out of reach of a press. */
function doNothing(): void {
  // A sample answers no press
}

/**
 * Makes the controls of a bar that is a picture in the state key: a fixed phase, the panels the state names, and controls
 * that do nothing.
 *
 * {@link BarSample} calls it once for each bar of a sample, so that a layout draws its sample by the same function that
 * draws the live bar.
 *
 * @param phase - The phase the sample holds.
 * @param openPanels - The panels that are open in the sample.
 * @param isHeld - Whether what a pointer or the keyboard makes is held on.
 * @returns The controls of a pinned bar.
 *
 * @example
 * ```ts
 * pinnedBarOf('playing', [], true).isHeld // => true
 * ```
 */
export function pinnedBarOf(
  phase: MacroPhase,
  openPanels: readonly PanelId[],
  isHeld: boolean,
): BarControls {
  return {
    phase,
    openPanels,
    onTogglePanel: doNothing,
    onStop: doNothing,
    onClear: doNothing,
    onAnswer: doNothing,
    isPinned: true,
    isHeld,
  }
}

/**
 * Gives the `id` that a popup or a name of the live bar carries, and none to a bar that is a picture in the key: a page
 * holds each `id` once, and the live bar's popups and tooltips own them (the tests find the island's panel, the fold's fan
 * and the stop's name by them).
 *
 * The layouts call it for each `id` of theirs and for each attribute that points at one (`aria-controls`,
 * `aria-describedby`).
 *
 * @param bar - The controls of the bar that draws the element.
 * @param id - The `id` the live bar gives the element.
 * @returns The `id`, or `undefined` for a pinned bar.
 *
 * @example
 * ```ts
 * idOf(liveBar, 'island-panel') // => 'island-panel'
 * idOf(pinnedBarOf('playing', [], false), 'island-panel') // => undefined
 * ```
 */
export function idOf(bar: BarControls, id: string): string | undefined {
  return bar.isPinned ? undefined : id
}
