import { memo } from 'react'
import type { ReactElement } from 'react'

import { ControlFace } from '../shared/ControlFace.tsx'
import type { ControlFaceProps } from '../shared/ControlFace.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'
import {
  SAMPLE_CONTROLS_CLASS,
  SAMPLE_TAG_CLASS,
} from '../shared/transport-class-names.ts'

import {
  PINNED_RADIO_CLASS,
  SAMPLE_HERO_CLASS,
  SAMPLE_LINE_CLASS,
  SAMPLE_RADIO_BASE_CLASS,
} from './class-names.ts'
import { frameOf, phraseOf, totalSteps } from './scramble-model.ts'
import { ScrambleCells } from './ScrambleCells.tsx'

/** The phrase every sample shows. */
const SAMPLE_TEXT = phraseOf('access').text

/** The seed of the churn every sample is held on, so that a still of the key never changes. */
const SAMPLE_SEED = 3

/** What {@link SampleLine} draws. */
interface SampleLineProps {
  /** The id the sample carries as `data-sample`, which the end-to-end spec finds it by. */
  readonly id: string
  /** The step of the churn the sample is held on. */
  readonly step: number
  /** The name of the state, written on the sample. */
  readonly tag: string
  /** The control under the line. */
  readonly face: ControlFaceProps
}

/**
 * A small copy of the line, held on one step of the churn: the letters (settled ones bright, churning ones dim), the name
 * of the state as a word, and the control in the look that state gives it.
 *
 * @param props - The sample's id, step, tag and control.
 * @returns The sample.
 */
function SampleLine({ id, step, tag, face }: SampleLineProps): ReactElement {
  return (
    <div className={SAMPLE_HERO_CLASS} data-sample={id}>
      <p className={SAMPLE_LINE_CLASS}>
        <ScrambleCells cells={frameOf(SAMPLE_TEXT, step, SAMPLE_SEED)} />
      </p>
      <span className={SAMPLE_TAG_CLASS}>{tag}</span>
      <div className={SAMPLE_CONTROLS_CLASS}>
        <ControlFace {...face} />
      </div>
    </div>
  )
}

/** The step at which the sample of Scrambling is held: before any letter has settled. */
const SCRAMBLING_STEP = 2

/** The step at which the sample of Settling is held: the first six letters have settled. */
const SETTLING_STEP = 17

/**
 * The states of the text scramble, named. The line above shows each of them as it is used; here each is held still
 * beside its name.
 */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'resolved',
    name: 'Resolved',
    description:
      'Every letter shows its real character in bright text. Decode is ready, and hovering or focusing it starts a run.',
    sample: (
      <SampleLine
        face={{ icon: 'decode', label: 'Decode', look: 'rest' }}
        id="resolved"
        step={totalSteps(SAMPLE_TEXT)}
        tag="Resolved"
      />
    ),
  },
  {
    id: 'scrambling',
    name: 'Scrambling',
    description:
      'No letter has settled yet: each one churns through random glyphs in dim text, and the spaces hold their place.',
    sample: (
      <SampleLine
        face={{ icon: 'replay', label: 'Replay', look: 'rest' }}
        id="scrambling"
        step={SCRAMBLING_STEP}
        tag="Scrambling"
      />
    ),
  },
  {
    id: 'settling',
    name: 'Settling',
    description:
      'The letters lock onto their real characters one after another from the left, while the rest keep churning.',
    sample: (
      <SampleLine
        face={{ icon: 'replay', label: 'Replay', look: 'rest' }}
        id="settling"
        step={SETTLING_STEP}
        tag="Settling"
      />
    ),
  },
  {
    id: 'replay',
    name: 'Replay',
    description:
      'After the first run the control reads Replay. Pressing it starts over with other glyphs, even in the middle of a run.',
    sample: (
      <SampleLine
        face={{ icon: 'replay', label: 'Replay', look: 'rest' }}
        id="replay"
        step={totalSteps(SAMPLE_TEXT)}
        tag="Resolved"
      />
    ),
  },
  {
    id: 'reduced-motion',
    name: 'Reduced motion',
    description:
      'When the system asks for less motion nothing churns: a phrase is swapped in at once and Decode is dashed and dim.',
    sample: (
      <SampleLine
        face={{ icon: 'decode', label: 'Decode', look: 'disabled' }}
        id="reduced-motion"
        step={totalSteps(SAMPLE_TEXT)}
        tag="Reduced motion"
      />
    ),
  },
  {
    id: 'phrase-chosen',
    name: 'Phrase chosen',
    description:
      'The chosen phrase of the picker is white with dark text; the others are outlined. Choosing one starts a run on it.',
    sample: (
      <div className={SAMPLE_CONTROLS_CLASS} data-sample="phrase-chosen">
        <span
          className={`${SAMPLE_RADIO_BASE_CLASS} ${PINNED_RADIO_CLASS.checked}`}
          data-face="checked"
        >
          Access
        </span>
        <span
          className={`${SAMPLE_RADIO_BASE_CLASS} ${PINNED_RADIO_CLASS.unchecked}`}
          data-face="unchecked"
        >
          Signal
        </span>
      </div>
    ),
  },
  {
    id: 'button-hover',
    name: 'Button hover',
    description:
      'The pointer is over a control: its border and surface get lighter. A touch screen has no hover.',
    sample: (
      <div className={SAMPLE_CONTROLS_CLASS} data-sample="button-hover">
        <ControlFace icon="decode" label="Decode" look="hover" />
      </div>
    ),
  },
  {
    id: 'button-press',
    name: 'Button press',
    description:
      'A mouse button or a finger is down on a control: its surface turns darker and its border brighter.',
    sample: (
      <div className={SAMPLE_CONTROLS_CLASS} data-sample="button-press">
        <ControlFace icon="decode" label="Decode" look="press" />
      </div>
    ),
  },
  {
    id: 'button-focus',
    name: 'Button focus',
    description:
      'The keyboard is on a control: a white outline stands off its edge.',
    sample: (
      <div className={SAMPLE_CONTROLS_CLASS} data-sample="button-focus">
        <ControlFace icon="decode" label="Decode" look="focus" />
      </div>
    ),
  },
]

/**
 * The key of the line's states: a list with a pinned sample of each state beside its name and a sentence. The line
 * above it is the real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised: the churn re-renders the line every few milliseconds and
 * leaves the key alone. The specimen draws it under the controls.
 *
 * @returns The key.
 *
 * @example
 * ```tsx
 * <StateKey />
 * ```
 */
export const StateKey = memo(function StateKey(): ReactElement {
  return (
    <StateKeyList
      intro="Every state of the text scramble, held still and named. Use the line above to see each one as it happens."
      states={NAMED_STATES}
    />
  )
})
