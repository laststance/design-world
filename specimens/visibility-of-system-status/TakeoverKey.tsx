import type { ReactElement } from 'react'

import { ControlStatesSample } from '../shared/ControlStatesSample.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import { SAMPLE_HINT_CLASS } from './takeover-class-names.ts'
import {
  cueWordsOf,
  initialTakeoverState,
  takeoverReducer,
} from './takeover-model.ts'
import type { TakeoverState } from './takeover-model.ts'
import { AgentBanner, PointerArrow, StepChip } from './TakeoverCues.tsx'

/** The job half way through the rename, running. */
const WORKING: TakeoverState = { ...initialTakeoverState(false), tick: 14 }

/** The job after the reader paused it. */
const HELD: TakeoverState = takeoverReducer(WORKING, { type: 'toggle' })

/** The job after the reader took control. */
const TAKEN: TakeoverState = takeoverReducer(WORKING, { type: 'take' })

/** The job after the reader pressed Cancel. */
const STOPPED: TakeoverState = takeoverReducer(WORKING, { type: 'cancel' })

/** The job at its end. */
const FINISHED: TakeoverState = {
  ...WORKING,
  tick: 60,
  mode: 'finished',
  isPlaying: false,
}

/**
 * The sample of one mode: the frame round a window with the bar and the strip in it, held still.
 *
 * @param props - The job's state.
 * @returns The sample.
 *
 * @example
 * ```tsx
 * <CueSample state={WORKING} />
 * ```
 */
function CueSample({ state }: { readonly state: TakeoverState }): ReactElement {
  const words = cueWordsOf(state)
  return (
    <div
      className="tk-window relative overflow-hidden"
      data-still=""
      data-tone={words.tone}
    >
      <AgentBanner words={words} />
      <StepChip isMoving={false} words={words} />
    </div>
  )
}

/** The states of the cues, in the order a reader meets them. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'working',
    name: 'Agent working',
    description:
      'Four cues at once and none blocks the page: a bar with Cancel, a blue frame, the step named in the strip, and the hint.',
    sample: <CueSample state={WORKING} />,
  },
  {
    id: 'hint',
    name: 'Hint over the page',
    description:
      'A mouse over the page brings a dark hint that trails the pointer and says a click takes control.',
    sample: (
      <div className="flex items-start gap-1">
        <PointerArrow />
        <span className={SAMPLE_HINT_CLASS}>Click to take control</span>
      </div>
    ),
  },
  {
    id: 'touch',
    name: 'Hint on a touch screen',
    description:
      'A finger has no pointer to follow, so the same hint stands still at the foot of the page and says Tap.',
    sample: (
      <span className={SAMPLE_HINT_CLASS}>Tap the page to take control</span>
    ),
  },
  {
    id: 'held',
    name: 'Paused',
    description:
      'The frame turns to a dashed amber line, the strip says Paused and the step, and a take-over is still on offer.',
    sample: <CueSample state={HELD} />,
  },
  {
    id: 'taken',
    name: 'Person took control',
    description:
      'A click on the page, or Take control, stops the assistant where it is. The frame turns green and the bar says who is in charge.',
    sample: <CueSample state={TAKEN} />,
  },
  {
    id: 'finished',
    name: 'Agent finished',
    description:
      "The frame goes quiet, the strip says Finished, Cancel is dimmed and the page is the person's again.",
    sample: <CueSample state={FINISHED} />,
  },
  {
    id: 'stopped',
    name: 'Stopped',
    description:
      'Cancel ends the job for good: the bar says nothing else will run, and only Start again begins it anew.',
    sample: <CueSample state={STOPPED} />,
  },
  {
    id: 'controls',
    name: 'Hover, press and focus on a control',
    description:
      'A hovering pointer lightens the control, a press darkens it and its words give a little, and the keyboard draws a white ring.',
    sample: <ControlStatesSample />,
  },
]

/**
 * The key of the cues' states: each look held still, with its name and one sentence. The live window above it is the real
 * thing; this is the page naming what each look is.
 *
 * The take-over specimen draws it under its controls. Every sample is hidden from assistive technology and holds no
 * control, so that Tab never lands on a picture.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <TakeoverKey />
 * ```
 */
export function TakeoverKey(): ReactElement {
  return (
    <StateKeyList
      intro="Every look of the cues above, held still and named."
      layout="stacked"
      states={NAMED_STATES}
    />
  )
}
