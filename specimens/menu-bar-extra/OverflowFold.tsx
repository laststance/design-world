import { useRef } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'

import { idOf } from './bar-controls.ts'
import type { BarControls, DeskState, PanelId } from './bar-controls.ts'
import {
  BAR_ROW_CLASS,
  POPUP_MOTION_CLASS,
  ROUND_BUTTON_CLASS,
} from './class-names.ts'
import { Desk } from './Desk.tsx'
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

/** The states of the overflow layout, named; each is drawn as a sample of the key by the fold and the pill themselves. */
const STATES: readonly DeskState[] = [
  {
    id: 'folded',
    name: 'Folded',
    text: 'The three panel buttons fold into one "more" button. A small coloured dot on it marks each panel that is open (here Steps and Log).',
    phases: ['playing'],
    openPanels: ['steps', 'log'],
  },
  {
    id: 'fanned-out',
    name: 'Fanned out',
    text: 'Hovering or pressing the "more" button, or Enter or Space on it, fans the three buttons out in a capsule, under it where the bar is narrow and to its left where the bar is wide. Escape folds them back.',
    phases: ['playing'],
    isHeld: true,
    roomClass: 'pb-14',
  },
  {
    id: 'playing',
    name: 'Playing',
    text: 'The state pill stays outside the fold and says "Playing"; the whole pill is the stop.',
    phases: ['playing'],
  },
  {
    id: 'waiting',
    name: 'Waiting for you',
    text: 'The pill says it in words, and an Answer button stands next to the fold, so the question is never a press further away.',
    phases: ['waiting'],
  },
  {
    id: 'stopped',
    name: 'Stopped',
    text: 'The pill says "Clear stop" and takes the macro back to idle. The fold is the same.',
    phases: ['stopped'],
  },
  {
    id: 'idle',
    name: 'Idle',
    text: 'The pill says "Idle" and has nothing to do; it stays on the Tab path, dimmed. The fold is the same.',
    phases: ['idle'],
  },
]

/**
 * Where the fan of the panel buttons opens: under the "more" button, and to its left from the width at which the bar's own
 * row holds the fan beside the button (30rem: the width of the fan, the pill and the button with the bar's padding, and room to spare). The
 * bar is the container, so that a sample of the key (a small bar) and the live bar choose by their own width and never the
 * window's (`DESIGN.md`, "A bar folds by the width of its own frame, never the window's").
 */
const FAN_PLACE_CLASS =
  'top-full right-0 mt-2 origin-top-right @min-[30rem]/bar:top-1/2 @min-[30rem]/bar:right-full @min-[30rem]/bar:mt-0 @min-[30rem]/bar:mr-1 @min-[30rem]/bar:origin-right @min-[30rem]/bar:-translate-y-1/2'

/**
 * Draws the fold: one "more" button that holds the three panel buttons, with a dot for each open panel, and the capsule
 * they fan out into. The capsule opens under the mouse pointer, on a press and on the keyboard, and closes when the
 * pointer or the focus leaves it and on Escape, which hands the focus back to the "more" button. The capsule fans out to
 * the left of the button where the bar is 30rem wide or more, and opens under it below that, where the room to its left
 * is less than its width ({@link FAN_PLACE_CLASS}). It is always in the page and closed by a mark (`data-closed`): it
 * fades in from 95 % of its size and fades out to it, and under reduced motion it shows and goes at once. A sample of the
 * state key holds it open by the bar's `isHeld` mark, with no `id` (the live fan owns it).
 *
 * @param props - The desk's controls.
 * @param props.bar - The desk's controls.
 * @returns The fold with its capsule.
 */
function Fold({ bar }: { readonly bar: BarControls }): ReactElement {
  const { isOpen, onTriggerPress, containerRef, triggerRef, handlers } =
    useFlyout()
  // A mouse, a press or the keyboard fans it out; a sample of the key holds it open by a mark
  const isShown = isOpen || bar.isHeld
  const openWords =
    bar.openPanels.length === 0
      ? ''
      : ` Open panels: ${bar.openPanels.join(', ')}.`
  return (
    <div
      className="relative"
      data-held={bar.isHeld ? '' : undefined}
      ref={containerRef}
      {...handlers}
    >
      <div
        aria-label="Panels"
        className={`absolute z-20 flex gap-1 rounded-full bg-slate-950 p-0.5 ring-1 ring-white/25 ${FAN_PLACE_CLASS} ${POPUP_MOTION_CLASS}`}
        data-closed={isShown ? undefined : ''}
        data-open={!bar.isPinned && isOpen ? '' : undefined}
        data-specimen-overlay={bar.isPinned ? undefined : ''}
        id={idOf(bar, 'fold-panels')}
        role="group"
      >
        <PanelButtons bar={bar} />
      </div>
      <button
        aria-controls={idOf(bar, 'fold-panels')}
        aria-expanded={isShown}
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
 * Draws the controls at the right end of the overflow layout's bar: the Answer button of a waiting macro, the fold and
 * the state pill. The press that answers takes the Answer button away, so it hands the focus to the pill, which stands in
 * every phase (`DESIGN.md`, "Focus never falls to the page body").
 *
 * @param props - The desk's controls.
 * @param props.bar - The desk's controls.
 * @returns The row of controls.
 */
function FoldControls({ bar }: { readonly bar: BarControls }): ReactElement {
  const pillRef = useRef<HTMLButtonElement>(null)
  return (
    <div className={BAR_ROW_CLASS}>
      {bar.phase === 'waiting' ? (
        <button
          className="inline-flex min-h-11 shrink-0 cursor-pointer items-center rounded-full bg-amber-400 px-4 text-sm font-semibold text-neutral-950 hover:bg-amber-300 active:bg-amber-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150"
          onClick={() => {
            bar.onAnswer()
            pillRef.current?.focus()
          }}
          type="button"
        >
          Answer
        </button>
      ) : null}
      <Fold bar={bar} />
      {/* The hold that a sample puts on the fan is the fold's own: the pill beside it is not hovered */}
      <StatePill
        bar={{ ...bar, isHeld: false }}
        buttonRef={pillRef}
        isAnswerInPill={false}
      />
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
        heading="Overflow fold"
        intro="The menu bar's panel buttons fold into one more button. Hover or press it, or Enter or Space on it, to fan them out. The state pill stays in view."
        states={STATES}
      >
        {(bar) => <FoldControls bar={bar} />}
      </Desk>
    </AppScreen>
  )
}
