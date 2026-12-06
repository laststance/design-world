import type { ReactElement } from 'react'

import { ArrowIcon } from '../shared/popup-icons.tsx'
import { SampleSizedButton } from '../shared/SampleSizedButton.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  BAR_CLASS,
  BAR_REACHED_CLASS,
  BARS_CLASS,
  SAMPLE_BUTTONS_CLASS,
  SAMPLE_CARD_CLASS,
  SAMPLE_COUNT_CLASS,
  SAMPLE_HEADING_CLASS,
  SAMPLE_MINI_OFF_CLASS,
  SAMPLE_MINI_QUIET_CLASS,
  SAMPLE_MINI_STRONG_CLASS,
} from './welcome-class-names.ts'
import { WELCOME_STEPS, stepLabel } from './welcome-model.ts'

/** What {@link SampleStep} draws. */
interface SampleStepProps {
  /** The index of the step the sample shows. */
  readonly stepIndex: number
}

/**
 * One step of the welcome held still and small: its count, its heading, the bars and the two buttons. The first step's
 * Back is dashed and dim, as the real one is while it does nothing; the last step's primary button says Get started
 * and has no arrow. It is a picture inside the key, so nothing in it takes focus.
 *
 * {@link WelcomeKey} draws one for each of the three steps.
 *
 * @param props - The step's place.
 * @returns The sample.
 *
 * @example
 * ```tsx
 * <SampleStep stepIndex={0} />
 * ```
 */
function SampleStep({ stepIndex }: SampleStepProps): ReactElement {
  const isFirst = stepIndex === 0
  const isLast = stepIndex === WELCOME_STEPS.length - 1
  return (
    <div className={SAMPLE_CARD_CLASS}>
      <p className={SAMPLE_COUNT_CLASS}>{stepLabel(stepIndex)}</p>
      <p className={SAMPLE_HEADING_CLASS}>
        {WELCOME_STEPS[stepIndex]?.title ?? ''}
      </p>
      <div className={BARS_CLASS}>
        {WELCOME_STEPS.map((step, index) => (
          <span
            className={index <= stepIndex ? BAR_REACHED_CLASS : BAR_CLASS}
            key={step.id}
          />
        ))}
      </div>
      <div className={SAMPLE_BUTTONS_CLASS}>
        <span
          className={isFirst ? SAMPLE_MINI_OFF_CLASS : SAMPLE_MINI_QUIET_CLASS}
        >
          Back
        </span>
        <span className={SAMPLE_MINI_STRONG_CLASS}>
          {isLast ? 'Get started' : 'Next'}
          {isLast ? null : <ArrowIcon className="size-3" direction="right" />}
        </span>
      </div>
    </div>
  )
}

/** The sentence under the States heading: what the key is of, and where the live welcome is. */
const STATES_INTRO =
  'Each look of the welcome, held still and named. The Open welcome button above is the live one: it raises the dialog, and Escape puts it away.'

/** The states of the welcome, named. The dialog is the real thing; here each look is held still. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'closed',
    name: 'Closed',
    description:
      'Only the trigger stands on the page. Nothing of the welcome is on screen until it is pressed.',
    sample: (
      <SampleSizedButton look="rest" tone="quiet">
        Open welcome
      </SampleSizedButton>
    ),
  },
  {
    id: 'first',
    name: 'First step',
    description:
      'The heading, one count, three bars and Next. Back is dashed and dim, because there is nothing before this step.',
    sample: <SampleStep stepIndex={0} />,
  },
  {
    id: 'middle',
    name: 'Middle step',
    description:
      'Back and Next are both ready, the bars show how far the welcome has gone, and focus has moved to the new heading.',
    sample: <SampleStep stepIndex={1} />,
  },
  {
    id: 'last',
    name: 'Last step',
    description:
      'Next becomes Get started, which ends the welcome and puts focus back on the trigger. Escape does the same without finishing.',
    sample: <SampleStep stepIndex={2} />,
  },
  {
    id: 'hover',
    name: 'Next hovered',
    description:
      'Under a mouse the primary button turns lighter. A touch screen has no hover.',
    sample: (
      <SampleSizedButton look="hover" tone="strong">
        Next
      </SampleSizedButton>
    ),
  },
  {
    id: 'focus',
    name: 'Next focused',
    description:
      'The keyboard is on the button: a white ring stands off it, whatever the colour under it.',
    sample: (
      <SampleSizedButton look="focus" tone="strong">
        Next
      </SampleSizedButton>
    ),
  },
  {
    id: 'press',
    name: 'Next pressed',
    description:
      'While it is held down the button is darker than it is under a mouse, with or without reduced motion.',
    sample: (
      <SampleSizedButton look="press" tone="strong">
        Next
      </SampleSizedButton>
    ),
  },
  {
    id: 'disabled',
    name: 'Back on the first step',
    description:
      'A button with nothing to do stays on the keyboard path and looks dashed and dim. It is not removed, so the row does not move.',
    sample: (
      <SampleSizedButton look="disabled" tone="quiet">
        Back
      </SampleSizedButton>
    ),
  },
  {
    id: 'left',
    name: 'Closed part-way',
    description:
      'After Close or Escape on a later step the trigger reads Resume welcome and opens on the step the reader left.',
    sample: (
      <SampleSizedButton look="rest" tone="quiet">
        Resume welcome
      </SampleSizedButton>
    ),
  },
]

/**
 * The key of the stepped welcome's states, named, under the page's list.
 *
 * {@link SteppedWelcome} draws it at the end of the page.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <WelcomeKey />
 * ```
 */
export function WelcomeKey(): ReactElement {
  return <StateKeyList intro={STATES_INTRO} states={NAMED_STATES} />
}
