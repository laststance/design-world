import { useReducer, useState } from 'react'
import type { KeyboardEvent, ReactElement, ReactNode } from 'react'

import { isEscapeOfPage } from '../escape-key.ts'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import { PANEL_WORDS } from './bar-controls.ts'
import type { BarControls, DeskState, PanelId } from './bar-controls.ts'
import { BarContents, BarSample } from './BarParts.tsx'
import { BAR_CONTAINER_CLASS, BAR_FRAME_CLASS } from './class-names.ts'
import {
  macroReducer,
  PHASE_STATUS_LINE,
  PHASE_WORDS,
  PHASES,
} from './macro-model.ts'
import { ScreenPanels } from './ScreenPanels.tsx'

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

/** The grey lines of the made-up screen, one width each: a page of text that the panels lie over, as full as the screen is tall. */
const PLACEHOLDER_LINES: readonly string[] = [
  'w-2/5',
  'w-4/5',
  'w-3/5',
  'w-2/3',
  'w-1/2',
  'w-3/4',
  'w-2/5',
  'w-5/6',
  'w-3/5',
  'w-2/3',
  'w-1/2',
  'w-4/5',
  'w-2/5',
  'w-3/5',
]

/**
 * The made-up desktop every menu bar extra layout runs on: the menu bar along the top of a screen with the macro player's part
 * at its right end, a screen below it that draws the panels the bar's buttons open (each over the grey lines, in a place of
 * its own, so that the screen keeps its height), a switch that puts the macro in any phase (so that each look can be
 * reached without waiting), a status line that says the phase in words, and the key of the layout's states.
 *
 * The key draws each state as the layout's own part of the bar, held in that state ({@link BarSample}): the same functions
 * that draw the live bar draw it, with a fixed phase and controls that do nothing.
 *
 * The five layouts (notch island, stop pill, icon ring, overflow and leading chip) render it and draw only the part of
 * the bar that differs.
 *
 * The bar is one row where its screen is 38rem (608 px) wide or more: the chip when the layout has one, the status line (which takes the room that is
 * left and ends in an ellipsis where it is too long) and the macro's controls at the right end. Under it, where the
 * controls alone fill most of a phone's width (292 px in the stage's window), the status line keeps its place at the
 * start of a row of its own, and the controls stand together on the row under it, at the right end: a phase that adds
 * a control (Answer) takes room at their left and moves none of the others.
 *
 * Escape closes the panel that was opened last, wherever the focus is. A popup of the bar that is open (the island, the fan)
 * takes the first Escape, and the panel the second.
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
    isPinned: false,
    isHeld: false,
  }
  // The key draws each state of the layout as the layout's own part of the bar, held in that state
  const namedStates: readonly NamedState[] = states.map((state) => ({
    id: state.id,
    name: state.name,
    description: state.text,
    sample: (
      <BarSample lead={lead} state={state}>
        {children}
      </BarSample>
    ),
  }))
  // Escape closes the panel that was opened last, wherever the focus is; a popup of the bar that is open takes it first
  const closeLastPanel = (event: KeyboardEvent): void => {
    const lastPanel = openPanels.at(-1)
    // Nothing is open, or the key is an input method's: the page leaves it alone
    if (lastPanel === undefined || !isEscapeOfPage(event.nativeEvent)) {
      return
    }
    bar.onTogglePanel(lastPanel)
    event.preventDefault()
  }
  return (
    <div
      className="mx-auto flex w-full max-w-4xl min-w-0 flex-col gap-4 p-3 text-neutral-100"
      onKeyDown={closeLastPanel}
    >
      <header>
        <h1 className="text-lg font-semibold">{heading}</h1>
        <p data-specimen-intro className="mt-1 text-sm text-neutral-300">
          {intro}
        </p>
      </header>
      <section
        aria-label="A screen with a menu bar along its top"
        className={`${BAR_CONTAINER_CLASS} rounded-xl border border-white/15 bg-neutral-900`}
      >
        <div className={`${BAR_FRAME_CLASS} rounded-t-[11px] bg-slate-800`}>
          <span
            aria-hidden="true"
            className="hidden shrink-0 gap-4 text-sm text-neutral-300 lg:flex"
          >
            <span>File</span>
            <span>Edit</span>
            <span>View</span>
          </span>
          <BarContents
            bar={bar}
            lead={lead}
            statusLine={PHASE_STATUS_LINE[phase]}
          >
            {children}
          </BarContents>
        </div>
        {/* The screen keeps its height whichever panels are open: the panels lie over the grey lines, each in its own place */}
        <div className="@container/screen relative">
          <div
            aria-hidden="true"
            className="absolute inset-0 grid content-start gap-3 overflow-hidden p-4"
          >
            {PLACEHOLDER_LINES.map((width, index) => (
              <span
                className={`h-3 rounded ${width} ${index === 0 ? 'bg-white/15' : 'bg-white/10'}`}
                key={`${width}-${String(index)}`}
              />
            ))}
          </div>
          <ScreenPanels openPanels={openPanels} />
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
              className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-white/25 px-3 text-sm hover:bg-white/10 active:brightness-[0.82] has-checked:border-sky-300 has-checked:bg-sky-950 has-checked:hover:bg-sky-900 has-checked:active:bg-sky-800 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150"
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
      <StateKeyList
        intro="Each state of this layout's part of the bar, held still in the same parts as the live bar above. The bar above is the real thing."
        states={namedStates}
      />
    </div>
  )
}
