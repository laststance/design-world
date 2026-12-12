import { useEffect, useState } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'

import type { BarControls, DeskState } from './bar-controls.ts'
import { BAR_ROW_CLASS, OVERLAY_BUTTON_CLASS } from './class-names.ts'
import { Desk } from './Desk.tsx'
import { FadeStack } from './FadeStack.tsx'
import type { FadeLayer } from './FadeStack.tsx'
import { Glyph } from './Glyph.tsx'
import { PHASE_WORDS } from './macro-model.ts'
import type { MacroPhase } from './macro-model.ts'
import { PanelButtons } from './PanelButtons.tsx'

/** How long the words stay under the ring after the phase changes, in milliseconds. */
const WORDS_MS = 5000

/** The states of the icon ring, named; each is drawn as a sample of the key by the ring itself. */
const STATES: readonly DeskState[] = [
  {
    id: 'playing',
    name: 'Playing',
    text: 'A red stop disc with an orange arc around it (the arc runs round on the live bar). One press stops the macro.',
    phases: ['playing'],
  },
  {
    id: 'words-open',
    name: 'Words open',
    text: 'For five seconds after the phase changes, and while the pointer rests on the ring or the keyboard is on it, its words open under the ring. Then they fold away and only the mark stays.',
    phases: ['playing'],
    isHeld: true,
    roomClass: 'pb-12',
  },
  {
    id: 'waiting',
    name: 'Waiting for you',
    text: 'A pause mark in an amber ring; pressing it answers the question.',
    phases: ['waiting'],
  },
  {
    id: 'stopped',
    name: 'Stopped',
    text: 'An outlined ring with a return arrow; pressing it clears the stop.',
    phases: ['stopped'],
  },
  {
    id: 'idle',
    name: 'Idle',
    text: 'A grey dot in a plain ring that has nothing to do. The ring stays on the Tab path, dimmed, so that the keyboard keeps its place.',
    phases: ['idle'],
  },
]

/**
 * The five drawings of the ring, laid on each other: the arc that runs round the disc while the macro plays, the stop
 * square it surrounds, the pause mark of a waiting macro, the return arrow of a stopped one and the grey dot of an idle
 * one. A phase shows the layers {@link RING_LAYERS_OF} names, and a change of phase cross-fades them. A pinned ring (a
 * sample of the state key) holds its arc still, since a key's samples run no animation that never ends.
 *
 * @param isPinned - Whether the ring is a picture in the key.
 * @returns The five layers.
 */
function ringLayersOf(isPinned: boolean): readonly FadeLayer[] {
  return [
    {
      id: 'arc',
      node: (
        <svg
          aria-hidden="true"
          className={`absolute -inset-px size-11 ${isPinned ? '' : 'motion-safe:animate-spin'}`}
          viewBox="0 0 44 44"
        >
          <circle
            cx="22"
            cy="22"
            fill="none"
            r="20"
            stroke="#fb923c"
            strokeDasharray="36 90"
            strokeLinecap="round"
            strokeWidth="3"
          />
        </svg>
      ),
    },
    { id: 'stop', node: <Glyph name="stop" /> },
    {
      id: 'pause',
      node: (
        <span className="text-amber-300">
          <Glyph name="pause" />
        </span>
      ),
    },
    { id: 'clear', node: <Glyph name="clear" /> },
    {
      id: 'dot',
      node: (
        <span className="text-neutral-400">
          <Glyph name="dot" />
        </span>
      ),
    },
  ]
}

/** The layers each phase shows. */
const RING_LAYERS_OF: Readonly<Record<MacroPhase, readonly string[]>> = {
  playing: ['arc', 'stop'],
  waiting: ['pause'],
  stopped: ['clear'],
  idle: ['dot'],
}

/**
 * The disc of the ring in each phase, as classes: a red ground while the macro plays, an amber line while it waits, a
 * red line once it is stopped and a faint line while it is idle. Every phase has a line (clear where the disc is
 * filled), and the disc is one box in all of them, so the ground and the line fade into the next phase's. The shade under
 * the pointer and the one while pressed belong to the button laid over the disc ({@link OVERLAY_BUTTON_CLASS}).
 */
const RING_LOOK: Readonly<Record<MacroPhase, string>> = {
  playing: 'border-transparent bg-red-600 text-white',
  waiting: 'border-amber-300 bg-transparent text-neutral-100',
  stopped: 'border-red-300 bg-transparent text-neutral-100',
  idle: 'border-white/20 bg-transparent text-neutral-100',
}

/**
 * Finds what pressing the ring does in the phase the macro is in.
 *
 * @param bar - The desk's controls.
 * @returns The press's accessible name (which starts with the words the ring's own say) and what it runs; no press while
 * the macro is idle, when the ring's button is `aria-disabled`.
 */
function ringActionOf(bar: BarControls): {
  readonly label: string
  readonly onPress: (() => void) | null
} {
  // Each phase has its own press: playing stops, waiting answers, stopped clears and idle has nothing to do
  if (bar.phase === 'playing') {
    return { label: 'Playing. Stop the macro', onPress: bar.onStop }
  }
  // Waiting: the ring answers the question
  if (bar.phase === 'waiting') {
    return {
      label: 'Waiting for you. Answer the question',
      onPress: bar.onAnswer,
    }
  }
  // Stopped: the ring clears the stop
  if (bar.phase === 'stopped') {
    return { label: 'Clear the stop', onPress: bar.onClear }
  }
  // Idle: nothing is left to stop
  return { label: 'Idle. Nothing to stop', onPress: null }
}

/**
 * Draws the ring, the one 44 px control that carries the state and the stop, and the words that open under it for a few
 * seconds after a change and while it is hovered or focused. The words are a picture of what a live region says in text,
 * so the visible words are hidden from assistive technology.
 *
 * The disc is one box in every phase and the press is a transparent button laid over it in every phase, so that a
 * change of phase fades the disc's ground and line into the next ones and cross-fades the old drawing into the new
 * ({@link FadeStack}), and the keyboard's place on the ring is never lost: where the phase has nothing to do (idle) the
 * button is `aria-disabled` and not `disabled`, which would drop the focus to the page (`DESIGN.md`, "Focus never falls
 * to the page body").
 *
 * @param props - The desk's controls.
 * @param props.bar - The desk's controls.
 * @returns The ring with its words.
 */
function Ring({ bar }: { readonly bar: BarControls }): ReactElement {
  const [seenPhase, setSeenPhase] = useState(bar.phase)
  const [isRecent, setIsRecent] = useState(false)
  // A change of phase opens the words, in the render that sees it
  if (seenPhase !== bar.phase) {
    setSeenPhase(bar.phase)
    setIsRecent(true)
  }
  // The words fold away a few seconds after the last change
  useEffect(() => {
    // Nothing is shown, so no timer is needed
    if (!isRecent) {
      return undefined
    }
    const timer = setTimeout(() => {
      setIsRecent(false)
    }, WORDS_MS)
    return (): void => {
      clearTimeout(timer)
    }
  }, [isRecent, seenPhase])
  const wordsClass = isRecent
    ? 'translate-y-0 opacity-100'
    : '-translate-y-1 opacity-0 [.group:focus-within_&]:translate-y-0 [.group:focus-within_&]:opacity-100 group-hover:translate-y-0 group-hover:opacity-100 group-data-[held]:translate-y-0 group-data-[held]:opacity-100'
  const action = ringActionOf(bar)
  return (
    <div className="group relative" data-held={bar.isHeld ? '' : undefined}>
      <span
        className={`relative inline-grid size-11 shrink-0 place-items-center rounded-full border motion-safe:transition-colors motion-safe:duration-150 ${RING_LOOK[bar.phase]}`}
      >
        <FadeStack
          active={RING_LAYERS_OF[bar.phase]}
          className="size-5"
          layers={ringLayersOf(bar.isPinned)}
        />
        <button
          aria-disabled={action.onPress === null ? 'true' : undefined}
          aria-label={action.label}
          className={OVERLAY_BUTTON_CLASS}
          onClick={action.onPress ?? undefined}
          type="button"
        />
      </span>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-full right-0 z-20 mt-1 rounded-full bg-black px-3 py-1.5 text-sm font-medium whitespace-nowrap ring-1 ring-white/25 motion-safe:transition motion-safe:duration-200 ${wordsClass}`}
      >
        {PHASE_WORDS[bar.phase]}
      </span>
    </div>
  )
}

/**
 * Menu bar extra as an icon ring: the state and the stop shrink to one 44 px ring at the right end of the bar, and the
 * state's words open under it for five seconds after each change and while it is hovered or focused. The panel buttons
 * stay beside it, without plates. A made-up screen above shows the bar, and a switch puts the macro in any phase.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `menu-bar-extra--icon-ring`.
 *
 * @returns The desk with the ring.
 *
 * @example
 * ```tsx
 * <IconRing />
 * ```
 */
export default function IconRing(): ReactElement {
  return (
    <AppScreen>
      <Desk
        heading="Icon ring"
        intro="The state and the stop are one ring at the far right of the menu bar. Its words open under it for a few seconds after a change, and while you hover it or focus it."
        states={STATES}
      >
        {(bar) => (
          <div className={BAR_ROW_CLASS}>
            <PanelButtons bar={bar} />
            <Ring bar={bar} />
          </div>
        )}
      </Desk>
    </AppScreen>
  )
}
