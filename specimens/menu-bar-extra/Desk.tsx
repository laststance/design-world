import { useReducer, useState } from 'react'
import type { ReactElement, ReactNode } from 'react'

import {
  macroReducer,
  PHASE_STATUS_LINE,
  PHASE_WORDS,
  PHASES,
} from './macro-model.ts'
import type { MacroPhase } from './macro-model.ts'

/** The three panels a button of the bar opens. */
export type PanelId = 'steps' | 'log' | 'settings'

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
}

/** One named state of a layout, for the list under the desk. */
export interface DeskState {
  /** The state's name. */
  readonly name: string
  /** One sentence about what it looks like in this layout. */
  readonly text: string
}

/** What {@link Desk} draws. */
interface DeskProps {
  /** The layout's title. */
  readonly heading: string
  /** One sentence on what the layout does. */
  readonly intro: string
  /** The states of the layout, named. */
  readonly states: readonly DeskState[]
  /** Draws the macro's part of the bar from the desk's controls, at its right end. */
  readonly children: (bar: BarControls) => ReactNode
  /** Draws a part at the start of the status line, which the leading chip layout uses; none by default. */
  readonly lead?: (bar: BarControls) => ReactNode
}

/** The words of the panel readout. */
const PANEL_WORDS: Readonly<Record<PanelId, string>> = {
  steps: 'Steps',
  log: 'Log',
  settings: 'Settings',
}

/**
 * The made-up desktop every menu bar extra layout runs on: the menu bar along the top of a screen with the macro player's part
 * at its right end, a screen below it, a switch that puts the macro in any phase (so that each look can be reached
 * without waiting), a status line that says the phase in words, and the list of the layout's states.
 *
 * The five layouts (notch island, stop pill, icon ring, overflow and leading chip) render it and draw only the part of
 * the bar that differs.
 *
 * The bar is one row from 640 px up: the chip when the layout has one, the status line (which takes the room that is
 * left and ends in an ellipsis where it is too long) and the macro's controls at the right end. Under 640 px, where the
 * controls alone fill most of a phone's width (292 px in the stage's window), the status line keeps its place at the
 * start of a row of its own, and the controls stand together on the row under it, at the right end: a phase that adds
 * a control (Answer) takes room at their left and moves none of the others.
 *
 * @param props - The layout's title, its sentence, its named states and the function that draws its part of the bar.
 * @returns The desk.
 *
 * @example
 * ```tsx
 * <Desk heading="Stop pill" intro="One pill." states={[]}>{(bar) => <Pill {...bar} />}</Desk>
 * ```
 */
export function Desk({
  heading,
  intro,
  states,
  children,
  lead,
}: DeskProps): ReactElement {
  const [phase, dispatch] = useReducer(macroReducer, 'playing')
  const [openPanels, setOpenPanels] = useState<readonly PanelId[]>([])
  const bar: BarControls = {
    phase,
    openPanels,
    onTogglePanel: (panel) => {
      setOpenPanels((current) =>
        current.includes(panel)
          ? current.filter((open) => open !== panel)
          : [...current, panel],
      )
    },
    onStop: () => {
      dispatch({ type: 'stop' })
    },
    onClear: () => {
      dispatch({ type: 'clear' })
    },
    onAnswer: () => {
      dispatch({ type: 'answer' })
    },
  }
  return (
    <div className="mx-auto flex w-full max-w-4xl min-w-0 flex-col gap-4 p-3 text-neutral-100">
      <header>
        <h1 className="text-lg font-semibold">{heading}</h1>
        <p data-specimen-intro className="mt-1 text-sm text-neutral-300">
          {intro}
        </p>
      </header>
      <section
        aria-label="A screen with a menu bar along its top"
        className="rounded-xl border border-white/15 bg-neutral-900"
      >
        <div className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-1 rounded-t-xl bg-slate-800 px-3 py-2 sm:flex-nowrap sm:py-1">
          <span
            aria-hidden="true"
            className="hidden shrink-0 gap-4 text-sm text-neutral-300 lg:flex"
          >
            <span>File</span>
            <span>Edit</span>
            <span>View</span>
          </span>
          {lead === undefined ? null : lead(bar)}
          <p className="min-w-0 flex-1 truncate text-sm text-neutral-200">
            {PHASE_STATUS_LINE[phase]}
          </p>
          <div className="min-w-0 basis-full sm:ml-auto sm:basis-auto">
            {children(bar)}
          </div>
        </div>
        <div
          aria-hidden="true"
          className="grid min-h-44 content-start gap-3 p-4"
        >
          <span className="h-3 w-2/5 rounded bg-white/15" />
          <span className="h-3 w-4/5 rounded bg-white/10" />
          <span className="h-3 w-3/5 rounded bg-white/10" />
        </div>
      </section>
      <fieldset className="grid gap-2">
        <legend className="mb-1 text-sm font-semibold">
          Put the macro in a phase
        </legend>
        {/* Four equal choices stand in one row from their own width (446px) and in one column below, never three and one */}
        <div className="flex flex-wrap gap-2 [&>*]:basis-[calc((454px_-_100%)*999)] [&>*]:min-w-max [&>*]:shrink">
          {PHASES.map((option) => (
            <label
              className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-white/25 px-3 text-sm hover:bg-white/10 active:bg-white/20 has-checked:border-sky-300 has-checked:bg-sky-950 has-checked:hover:bg-sky-900 has-checked:active:bg-sky-800 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150"
              key={option}
            >
              <input
                checked={phase === option}
                className="size-4 accent-sky-400"
                name="macro-phase"
                onChange={() => {
                  dispatch({ type: 'set', phase: option })
                }}
                type="radio"
              />
              {PHASE_WORDS[option]}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-1 text-sm">
        <p className="font-medium text-sky-200" role="status">
          Macro state: {PHASE_WORDS[phase]}
        </p>
        <p className="text-neutral-300">
          Open panels:{' '}
          {openPanels.length === 0
            ? 'none'
            : openPanels.map((panel) => PANEL_WORDS[panel]).join(', ')}
        </p>
      </div>
      <section aria-labelledby="bar-states">
        <h2 className="text-base font-semibold" id="bar-states">
          States
        </h2>
        <dl className="mt-2 grid gap-2 sm:grid-cols-2">
          {states.map((state) => (
            <div
              className="rounded-lg border border-white/10 bg-neutral-900/50 p-3"
              key={state.name}
            >
              <dt className="text-sm font-semibold">{state.name}</dt>
              <dd className="mt-1 text-sm text-neutral-300">{state.text}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  )
}
