import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import { PillFace } from './PillFace.tsx'
import {
  PILL_KEY_ONE_COLUMN_CLASS,
  PINNED_PILL_BUTTON_CLASS,
  SAMPLE_PILL_BUTTON_CLASS,
} from './working-pill-class-names.ts'
import { PILL_WORDS } from './working-pill-model.ts'
import type { PillPhase } from './working-pill-model.ts'

/** One state of the key: its name, one sentence about it and the pinned pill that shows it. */
interface PillKeyState {
  /** The state's id, unique in the list. */
  readonly id: string
  /** The state's name, which the page shows as a heading. */
  readonly name: string
  /** One sentence about what the state looks like. */
  readonly description: string
  /** The phase the sample's pill is in. */
  readonly phase: PillPhase
  /** The pinned look of the sample's button; a sample never moves, since a picture holds still. */
  readonly look: keyof typeof PINNED_PILL_BUTTON_CLASS
}

/** The states of the pill, in the order a reader meets them. */
const KEY_STATES: readonly PillKeyState[] = [
  {
    id: 'working',
    name: 'Working',
    description:
      'The orb glows, the label ends in dots that count up to three and a band of light crosses its words. The pill keeps one width.',
    phase: 'working',
    look: 'rest',
  },
  {
    id: 'hover',
    name: 'Hover on Stop',
    description:
      'The button under the pointer is a shade lighter, so a press that stops the work is no surprise.',
    phase: 'working',
    look: 'hover',
  },
  {
    id: 'focus',
    name: 'Focus on Stop',
    description:
      'A white ring stands round the button for a reader on the keyboard, whatever the pill is doing.',
    phase: 'working',
    look: 'focus',
  },
  {
    id: 'press',
    name: 'Press on Stop',
    description:
      'The button darkens and its words give a little while it is held. Under reduced motion only the shade shows.',
    phase: 'working',
    look: 'press',
  },
  {
    id: 'stopping',
    name: 'Stopping',
    description:
      'The button is dimmed and says "Stopping". It still takes the keyboard, so the focus never falls to the page.',
    phase: 'stopping',
    look: 'dimmed',
  },
  {
    id: 'stopped',
    name: 'Stopped',
    description:
      'The orb goes grey, the dots and the light stop, and the button becomes Resume in the same place.',
    phase: 'stopped',
    look: 'resume',
  },
  {
    id: 'reduced',
    name: 'Reduced motion',
    description:
      'Three still dots, a steady orb and plain grey words say the same as the moving pill. Nothing sweeps and nothing glows.',
    phase: 'working',
    look: 'rest',
  },
]

/**
 * The key of the working pill's states: each look held still on its own pill, with its name and one sentence. The live
 * pill above it is the real thing; this is the page naming what each look is.
 *
 * The working pill specimen draws it under the pill. Every sample is hidden from assistive technology and holds no
 * control, so that Tab never lands on a picture that already looks pressed or focused.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <WorkingPillKey />
 * ```
 */
export function WorkingPillKey(): ReactElement {
  const states: readonly NamedState[] = KEY_STATES.map((state) => ({
    id: state.id,
    name: state.name,
    description: state.description,
    sample: (
      <PillFace
        control={
          <span
            className={`${SAMPLE_PILL_BUTTON_CLASS} ${PINNED_PILL_BUTTON_CLASS[state.look]}`}
          >
            {PILL_WORDS[state.phase].button}
          </span>
        }
        isMoving={false}
        phase={state.phase}
      />
    ),
  }))
  return (
    // One column, so that each sample is as wide as the live pill and stands on its one row (#772)
    <div className={PILL_KEY_ONE_COLUMN_CLASS}>
      <StateKeyList
        intro="Every look of the pill above, held still and named."
        states={states}
      />
    </div>
  )
}
