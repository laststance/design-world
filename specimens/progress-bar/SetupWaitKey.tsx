import type { ReactElement } from 'react'

import { ControlStatesSample } from '../shared/ControlStatesSample.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  FILL_CLASS,
  FILL_TONE,
  SAMPLE_BAR_CLASS,
  TRACK_CLASS,
} from './setup-wait-class-names.ts'
import type { WaitPhase } from './setup-wait-model.ts'

/**
 * One pinned bar of the key: a track with its fill and the share in words. It is a picture, hidden from assistive
 * technology by the key, and holds no control.
 *
 * @param props - The share the bar shows, the phase that colours it and the words under it.
 * @returns The sample.
 *
 * @example
 * ```tsx
 * <SampleBar phase="creeping" share={33} words="33 percent" />
 * ```
 */
function SampleBar({
  share,
  phase,
  words,
}: {
  readonly share: number
  readonly phase: WaitPhase
  readonly words: string
}): ReactElement {
  return (
    <div className={SAMPLE_BAR_CLASS}>
      <div className={TRACK_CLASS}>
        <span
          className={`${FILL_CLASS} ${FILL_TONE[phase]}`}
          style={{ transform: `scaleX(${String(share / 100)})` }}
        />
      </div>
      <span className="text-[13px] leading-5 text-neutral-300">{words}</span>
    </div>
  )
}

/** The states of the wait, in the order a reader meets them. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'starting',
    name: 'Starting partly filled',
    description:
      'The bar begins a third full, so the wait looks started before a single step has run.',
    sample: <SampleBar phase="creeping" share={33} words="33 percent" />,
  },
  {
    id: 'creeping',
    name: 'Creeping',
    description:
      'It grows in small even steps and never stands still on a number, so the page never looks frozen.',
    sample: <SampleBar phase="creeping" share={62} words="62 percent" />,
  },
  {
    id: 'nearly',
    name: 'Nearly done',
    description:
      'The steps get smaller the nearer the bar gets to the end, and only the finished job fills it.',
    sample: <SampleBar phase="creeping" share={90} words="90 percent" />,
  },
  {
    id: 'done',
    name: 'Finished',
    description:
      'The bar fills, turns green and the words change to say the setup is saved.',
    sample: <SampleBar phase="done" share={100} words="Saved" />,
  },
  {
    id: 'failed',
    name: 'Failed with a retry',
    description:
      'The bar stops where it was and turns red, the words say what failed, and Try again starts the wait over.',
    sample: <SampleBar phase="failed" share={64} words="Could not save" />,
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
 * The key of the setup wait's states: each look held still on its own bar, with its name and one sentence. The live
 * page above it is the real thing; this is the page naming what each look is.
 *
 * The setup wait specimen draws it under its controls.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <SetupWaitKey />
 * ```
 */
export function SetupWaitKey(): ReactElement {
  return (
    <StateKeyList
      intro="Every look of the wait above, held still and named."
      layout="stacked"
      states={NAMED_STATES}
    />
  )
}
