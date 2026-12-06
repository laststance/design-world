import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'

import { POPUP_MOTION_CLASS, ROUND_BUTTON_CLASS } from './class-names.ts'
import { Desk } from './Desk.tsx'
import type { BarControls, DeskState } from './Desk.tsx'
import { Glyph } from './Glyph.tsx'
import { isStoppable, PHASE_WORDS } from './macro-model.ts'
import { PanelButtons } from './PanelButtons.tsx'
import { PhaseMark } from './PhaseMark.tsx'
import { StopControls } from './StopControls.tsx'
import { useFlyout } from './use-flyout.ts'

/** The states of the island, named. */
const STATES: readonly DeskState[] = [
  {
    name: 'Playing',
    text: 'A turning ring and a red stop disc in a small black capsule. The bar keeps the room it had.',
  },
  {
    name: 'Waiting for you',
    text: 'The ring becomes a pause mark and the stop stays. Opening the island says "Waiting for you" and offers Answer.',
  },
  {
    name: 'Stopped',
    text: 'A red square and a clear-stop disc. The island, when open, says "Stopped" and offers Clear stop.',
  },
  {
    name: 'Idle',
    text: 'A grey dot alone: the capsule holds nothing to press but the dot that opens it.',
  },
  {
    name: 'Hover and focus',
    text: 'The island opens below the bar with the words, labelled buttons and a larger stop. It closes when the pointer or the keyboard leaves, and on Escape.',
  },
  {
    name: 'Press',
    text: 'The ring or the disc takes the press; Enter and Space work on each. Touch opens the island with one tap.',
  },
]

/**
 * Draws the island: a black capsule at the right end of the bar that holds the state's mark and the stop. It opens into
 * a panel below the bar with the state in words and every control labelled; it opens under the mouse pointer, on a press
 * and on the keyboard, and closes when the pointer or the focus leaves it and on Escape, which hands the focus back to
 * the capsule's own button. The panel is always in the page and closed by a mark (`data-closed`): it fades in from 95 % of
 * its size and fades out to it, as the Base UI popups of the other entries do, and under reduced motion it shows and
 * goes at once.
 *
 * @param bar - The desk's controls.
 * @returns The island with its panel.
 */
function Island({ bar }: { readonly bar: BarControls }): ReactElement {
  const { isOpen, onTriggerPress, triggerRef, handlers } = useFlyout()
  return (
    <div className="relative flex justify-end" {...handlers}>
      <div className="flex items-center gap-1 rounded-full bg-neutral-950 p-0.5 ring-1 ring-white/25">
        <button
          aria-controls="island-panel"
          aria-expanded={isOpen}
          aria-label={`${PHASE_WORDS[bar.phase]}. Open the controls`}
          className={ROUND_BUTTON_CLASS}
          onClick={onTriggerPress}
          ref={triggerRef}
          type="button"
        >
          <PhaseMark phase={bar.phase} />
        </button>
        <StopControls bar={bar} />
      </div>
      <div
        aria-label="Macro controls"
        className={`absolute top-full right-0 z-20 mt-2 grid w-72 max-w-[calc(100vw-1.5rem)] origin-top-right gap-3 rounded-3xl bg-neutral-950 p-4 shadow-xl ring-1 ring-white/25 ${POPUP_MOTION_CLASS}`}
        data-closed={isOpen ? undefined : ''}
        id="island-panel"
        role="group"
      >
        <p className="text-sm font-semibold">{PHASE_WORDS[bar.phase]}</p>
        <div className="flex flex-wrap gap-2">
          {bar.phase === 'waiting' ? (
            <button
              className="inline-flex min-h-11 items-center rounded-full bg-amber-400 px-4 text-sm font-semibold text-neutral-950 hover:bg-amber-300 active:bg-amber-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150"
              onClick={bar.onAnswer}
              type="button"
            >
              Answer
            </button>
          ) : null}
          {isStoppable(bar.phase) ? (
            <button
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-red-600 pr-4 pl-3.5 text-sm font-semibold text-white hover:bg-red-700 active:bg-red-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150"
              onClick={bar.onStop}
              type="button"
            >
              <Glyph name="stop" />
              Stop
            </button>
          ) : null}
          {bar.phase === 'stopped' ? (
            <button
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-red-300 pr-4 pl-3.5 text-sm font-semibold text-red-100 hover:bg-white/15 active:bg-white/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150"
              onClick={bar.onClear}
              type="button"
            >
              <Glyph name="clear" />
              Clear stop
            </button>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <PanelButtons bar={bar} isLabelled />
        </div>
      </div>
    </div>
  )
}

/**
 * Menu bar extra as a notch island: the bar gives its right end back to the screen and keeps only a small black capsule
 * with the macro's state and the stop. Hovering, pressing or focusing the capsule opens it below the bar with the state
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
        intro="The right end of the menu bar shrinks to a capsule with a mark and the stop. Hover, press or focus it to open the words and the labelled controls."
        states={STATES}
      >
        {(bar) => <Island bar={bar} />}
      </Desk>
    </AppScreen>
  )
}
