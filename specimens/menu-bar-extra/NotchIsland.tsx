import { useRef } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'

import { idOf } from './bar-controls.ts'
import type { BarControls, DeskState } from './bar-controls.ts'
import { POPUP_MOTION_CLASS, ROUND_BUTTON_CLASS } from './class-names.ts'
import { Desk } from './Desk.tsx'
import { Glyph } from './Glyph.tsx'
import { PHASE_WORDS } from './macro-model.ts'
import type { MacroPhase } from './macro-model.ts'
import { PanelButtons } from './PanelButtons.tsx'
import { PhaseMark } from './PhaseMark.tsx'
import { StopControls } from './StopControls.tsx'
import { useFlyout } from './use-flyout.ts'

/** The states of the island, named; each is drawn as a sample of the key by the island itself. */
const STATES: readonly DeskState[] = [
  {
    id: 'playing',
    name: 'Playing',
    text: 'A ring (it turns on the live bar) and a red stop disc in a small black capsule. The bar keeps the room it had.',
    phases: ['playing'],
  },
  {
    id: 'waiting',
    name: 'Waiting for you',
    text: 'The ring becomes a pause mark and the stop stays.',
    phases: ['waiting'],
  },
  {
    id: 'stopped',
    name: 'Stopped',
    text: 'A red square and a clear-stop disc.',
    phases: ['stopped'],
  },
  {
    id: 'idle',
    name: 'Idle',
    text: 'A grey dot and a dimmed stop disc that has nothing to do: the capsule keeps its two places, and the keyboard keeps its place on the disc.',
    phases: ['idle'],
  },
  {
    id: 'open',
    name: 'Open',
    text: 'A hover, a press, or Enter or Space on the capsule opens the island below the bar with the words, labelled buttons and a larger stop. It closes when the pointer or the keyboard leaves, and on Escape.',
    phases: ['playing'],
    isHeld: true,
    roomClass: 'pb-48',
  },
]

/** The look of the island's own stop button in each phase: red to stop, outlined to clear, quiet when idle. */
const ISLAND_STOP_LOOK: Readonly<Record<MacroPhase, string>> = {
  playing:
    'border-transparent bg-red-600 text-white hover:bg-red-700 active:bg-red-800',
  waiting:
    'border-transparent bg-red-600 text-white hover:bg-red-700 active:bg-red-800',
  stopped:
    'border-red-300 text-red-100 hover:bg-white/15 active:brightness-[0.82]',
  idle: 'cursor-default border-white/20 text-neutral-400',
}

/**
 * Draws the actions of the island's panel: the Answer button of a waiting macro, and the one button that stops the macro
 * while it plays or waits, clears the stop once it is stopped and has nothing to do while it is idle. The stop button is
 * in the panel in every phase, so that the keyboard's place on it is never lost (idle, it is `aria-disabled` and not
 * `disabled`), and the Answer button, which the press that answers it takes away, hands the focus to it
 * (`DESIGN.md`, "Focus never falls to the page body").
 *
 * @param props - The desk's controls.
 * @param props.bar - The desk's controls.
 * @returns The row of actions.
 */
function IslandActions({ bar }: { readonly bar: BarControls }): ReactElement {
  const stopRef = useRef<HTMLButtonElement>(null)
  const isIdle = bar.phase === 'idle'
  const isStopped = bar.phase === 'stopped'
  // The one stop button's press: stop while the macro works, clear once it is stopped, none while it is idle
  const onStopPress = isStopped ? bar.onClear : bar.onStop
  return (
    <div className="flex flex-wrap gap-2">
      {bar.phase === 'waiting' ? (
        <button
          className="inline-flex min-h-11 items-center rounded-full bg-amber-400 px-4 text-sm font-semibold text-neutral-950 hover:bg-amber-300 active:bg-amber-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150"
          onClick={() => {
            bar.onAnswer()
            stopRef.current?.focus()
          }}
          type="button"
        >
          Answer
        </button>
      ) : null}
      <button
        aria-disabled={isIdle ? 'true' : undefined}
        aria-label={isIdle ? 'Stop. Nothing is running' : undefined}
        className={`inline-flex min-h-11 items-center gap-2 rounded-full border pr-4 pl-3.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150 ${ISLAND_STOP_LOOK[bar.phase]}`}
        onClick={isIdle ? undefined : onStopPress}
        ref={stopRef}
        type="button"
      >
        <Glyph name={isStopped ? 'clear' : 'stop'} />
        {isStopped ? 'Clear stop' : 'Stop'}
      </button>
    </div>
  )
}

/**
 * Draws the island: a black capsule at the right end of the bar that holds the state's mark and the stop. It opens into
 * a panel below the bar with the state in words and every control labelled; it opens under the mouse pointer, on a press
 * and on the keyboard, and closes when the pointer or the focus leaves it and on Escape, which hands the focus back to
 * the capsule's own button. The panel is always in the page and closed by a mark (`data-closed`): it fades in from 95 % of
 * its size and fades out to it, as the Base UI popups of the other entries do, and under reduced motion it shows and
 * goes at once. A sample of the state key holds it open by the bar's `isHeld` mark, with no `id` (the live panel owns it).
 *
 * @param bar - The desk's controls.
 * @returns The island with its panel.
 */
function Island({ bar }: { readonly bar: BarControls }): ReactElement {
  const { isOpen, onTriggerPress, containerRef, triggerRef, handlers } =
    useFlyout()
  // A mouse, a press or the keyboard opens the panel; a sample of the key holds it open by a mark
  const isShown = isOpen || bar.isHeld
  return (
    <div
      className="relative flex justify-end"
      data-held={bar.isHeld ? '' : undefined}
      ref={containerRef}
      {...handlers}
    >
      <div className="flex items-center gap-1 rounded-full bg-neutral-950 p-0.5 ring-1 ring-white/25">
        <button
          aria-controls={idOf(bar, 'island-panel')}
          aria-expanded={isShown}
          aria-label={`${PHASE_WORDS[bar.phase]}. Open the controls`}
          className={ROUND_BUTTON_CLASS}
          onClick={onTriggerPress}
          ref={triggerRef}
          type="button"
        >
          <PhaseMark isPinned={bar.isPinned} phase={bar.phase} />
        </button>
        <StopControls bar={bar} />
      </div>
      <div
        aria-label="Macro controls"
        className={`absolute top-full right-0 z-20 mt-2 grid w-72 max-w-[calc(100vw-1.5rem)] origin-top-right gap-3 rounded-3xl bg-neutral-950 p-4 shadow-xl ring-1 ring-white/25 ${POPUP_MOTION_CLASS}`}
        data-closed={isShown ? undefined : ''}
        data-open={!bar.isPinned && isOpen ? '' : undefined}
        data-specimen-overlay={bar.isPinned ? undefined : ''}
        id={idOf(bar, 'island-panel')}
        role="group"
      >
        <p className="text-sm font-semibold">{PHASE_WORDS[bar.phase]}</p>
        <IslandActions bar={bar} />
        <div className="grid grid-cols-3 gap-2">
          <PanelButtons bar={bar} isLabelled />
        </div>
      </div>
    </div>
  )
}

/**
 * Menu bar extra as a notch island: the bar gives its right end back to the screen and keeps only a small black capsule
 * with the macro's state and the stop. Hovering or pressing the capsule (Enter or Space on the keyboard) opens it below the bar with the state
 * in words and every control named; a made-up screen above it shows the bar, and a switch puts the macro in any phase.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `menu-bar-extra--notch-island`.
 *
 * @returns The desk with the island.
 *
 * @example
 * ```tsx
 * <NotchIsland />
 * ```
 */
export default function NotchIsland(): ReactElement {
  return (
    <AppScreen>
      <Desk
        heading="Notch island"
        intro="At its far right, the menu bar shrinks into a capsule with a mark and the stop. Hover or press it, or Enter or Space on it, to open the words and the labelled controls."
        states={STATES}
      >
        {(bar) => <Island bar={bar} />}
      </Desk>
    </AppScreen>
  )
}
