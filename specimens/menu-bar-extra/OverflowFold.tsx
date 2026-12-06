import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'

import {
  BAR_ROW_CLASS,
  POPUP_MOTION_CLASS,
  ROUND_BUTTON_CLASS,
} from './class-names.ts'
import { Desk } from './Desk.tsx'
import type { BarControls, DeskState, PanelId } from './Desk.tsx'
import { Glyph } from './Glyph.tsx'
import { PanelButtons } from './PanelButtons.tsx'
import { StatePill } from './StatePill.tsx'
import { useFlyout } from './use-flyout.ts'

/** The colour of the dot that says a panel is open while the buttons are folded. */
const DOT_CLASS: Readonly<Record<PanelId, string>> = {
  steps: 'bg-teal-300',
  log: 'bg-sky-300',
  settings: 'bg-violet-300',
}

/** The states of the overflow layout, named. */
const STATES: readonly DeskState[] = [
  {
    name: 'Folded',
    text: 'The three panel buttons fold into one "more" button. A small coloured dot on it marks each panel that is open.',
  },
  {
    name: 'Fanned out',
    text: 'Hovering, pressing or focusing the "more" button fans the three buttons out to its left in a capsule. Escape folds them back.',
  },
  {
    name: 'Playing',
    text: 'The state pill stays outside the fold and says "Playing"; the whole pill is the stop.',
  },
  {
    name: 'Waiting for you',
    text: 'The pill says it in words, and an Answer button stands next to the fold, so the question is never a press further away.',
  },
  {
    name: 'Stopped and idle',
    text: '"Clear stop" while stopped, "Idle" when nothing runs. The fold is the same in both.',
  },
]

/**
 * Draws the fold: one "more" button that holds the three panel buttons, with a dot for each open panel, and the capsule
 * they fan out into. The capsule opens under the mouse pointer, on a press and on the keyboard, and closes when the
 * pointer or the focus leaves it and on Escape, which hands the focus back to the "more" button. The capsule fans out to
 * the left of the button from 640 px up, and opens under it below that, where the room to its left is less than its
 * width (in the stage's 342 px window). It is always in the page and closed by a mark (`data-closed`): it fades in from
 * 95 % of its size and fades out to it, and under reduced motion it shows and goes at once.
 *
 * @param props - The desk's controls.
 * @param props.bar - The desk's controls.
 * @returns The fold with its capsule.
 */
function Fold({ bar }: { readonly bar: BarControls }): ReactElement {
  const { isOpen, onTriggerPress, triggerRef, handlers } = useFlyout()
  const openWords =
    bar.openPanels.length === 0
      ? ''
      : ` Open panels: ${bar.openPanels.join(', ')}.`
  return (
    <div className="relative" {...handlers}>
      <div
        aria-label="Panels"
        className={`absolute top-full right-0 z-20 mt-2 flex origin-top-right gap-1 rounded-full bg-slate-950 p-0.5 ring-1 ring-white/25 sm:top-1/2 sm:right-full sm:mt-0 sm:mr-1 sm:origin-right sm:-translate-y-1/2 ${POPUP_MOTION_CLASS}`}
        data-closed={isOpen ? undefined : ''}
        id="fold-panels"
        role="group"
      >
        <PanelButtons bar={bar} />
      </div>
      <button
        aria-controls="fold-panels"
        aria-expanded={isOpen}
        aria-label={`More controls.${openWords}`}
        className={ROUND_BUTTON_CLASS}
        onClick={onTriggerPress}
        ref={triggerRef}
        type="button"
      >
        <Glyph name="more" />
        <span
          aria-hidden="true"
          className="absolute top-1.5 right-1.5 flex gap-0.5"
        >
          {bar.openPanels.map((panel) => (
            <span
              className={`size-1.5 rounded-full ${DOT_CLASS[panel]}`}
              key={panel}
            />
          ))}
        </span>
      </button>
    </div>
  )
}

/**
 * Menu bar extra with an overflow: the three panel buttons fold into one "more" button, which keeps a coloured dot for
 * each panel that is open, and the state pill stays outside the fold with the stop. A waiting question gets an Answer
 * button beside the fold. A made-up screen above shows the bar, and a switch puts the macro in any phase.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `menu-bar-extra--overflow-fold`.
 *
 * @returns The desk with the fold and the pill.
 *
 * @example
 * ```tsx
 * <OverflowFold />
 * ```
 */
export default function OverflowFold(): ReactElement {
  return (
    <AppScreen>
      <Desk
        heading="Overflow"
        intro="The menu bar's panel buttons fold into one more button. Hover, press or focus it to fan them out. The state pill stays in view."
        states={STATES}
      >
        {(bar) => (
          <div className={BAR_ROW_CLASS}>
            {bar.phase === 'waiting' ? (
              <button
                className="inline-flex min-h-11 shrink-0 items-center rounded-full bg-amber-400 px-4 text-sm font-semibold text-neutral-950 hover:bg-amber-300 active:bg-amber-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150"
                onClick={bar.onAnswer}
                type="button"
              >
                Answer
              </button>
            ) : null}
            <Fold bar={bar} />
            <StatePill bar={bar} isAnswerInPill={false} />
          </div>
        )}
      </Desk>
    </AppScreen>
  )
}
