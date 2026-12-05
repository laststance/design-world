import { memo } from 'react'
import type { ReactElement, ReactNode } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import { RATING_VALUES } from './aesthetic-usability-model.ts'
import {
  PINNED_BUTTON_CLASS,
  SAMPLE_BAR_CLASS,
  SAMPLE_BUTTON_CLASS,
  SAMPLE_CARD_CLASS,
  SAMPLE_CHIP_CLASS,
  SAMPLE_FORMS_CLASS,
  SAMPLE_FORM_COLUMN_CLASS,
  SAMPLE_PLAIN_BAR_CLASS,
  SAMPLE_PLAIN_BUTTON_CLASS,
  SAMPLE_PLAIN_FORM_CLASS,
  SAMPLE_POLISHED_BAR_CLASS,
  SAMPLE_POLISHED_BUTTON_CLASS,
  SAMPLE_POLISHED_FORM_CLASS,
  SAMPLE_RATING_BOX_CLASS,
  SAMPLE_ROW_CLASS,
} from './class-names.ts'

/** What {@link SampleCard} draws. */
interface SampleCardProps {
  /** The id the sample carries as `data-sample`, which the end-to-end spec finds it by. */
  readonly id: string
  /** What stands on the little card. */
  readonly children: ReactNode
}

/**
 * A little card pinned in one phase, for the state key. It is a picture, so it holds nothing that takes focus, and it
 * holds no number the reader's own run would give: a value that is not measured is written as dots.
 *
 * @param props - The sample's id and what stands on it.
 * @returns The sample card.
 */
function SampleCard({ id, children }: SampleCardProps): ReactElement {
  return (
    <span className={SAMPLE_CARD_CLASS} data-sample={id}>
      {children}
    </span>
  )
}

/**
 * Start run pinned in one state the pointer or the keyboard gives it, for the state key.
 *
 * @param props - The sample's id and the pinned look: a key of {@link PINNED_BUTTON_CLASS}.
 * @returns The sample button.
 */
function SampleStart({
  id,
  pinned,
}: {
  readonly id: string
  readonly pinned: keyof typeof PINNED_BUTTON_CLASS
}): ReactElement {
  return (
    <span
      className={`${SAMPLE_BUTTON_CLASS} ${PINNED_BUTTON_CLASS[pinned]}`}
      data-sample={id}
    >
      Start run
    </span>
  )
}

/**
 * The states of the specimen, named. The stage above shows each of them as it happens; here each is held still beside
 * its name.
 */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'ready',
    name: 'Ready',
    description:
      'The task and the build of the next run are written out. Start run is white, and nothing is timed yet.',
    sample: (
      <SampleCard id="ready">
        <span>Run 1 of 4</span>
        <span className={SAMPLE_BAR_CLASS} />
        <span className={SAMPLE_BAR_CLASS} />
        <span className={SAMPLE_CHIP_CLASS}>Start run</span>
      </SampleCard>
    ),
  },
  {
    id: 'working',
    name: 'Working',
    description:
      'The task stays above one build of the form, plain or polished. The clock runs from Start run to Send request and is not shown.',
    sample: (
      <span className={SAMPLE_FORMS_CLASS} data-sample="working">
        <span className={SAMPLE_FORM_COLUMN_CLASS}>
          <span className={SAMPLE_PLAIN_FORM_CLASS}>
            <span className={SAMPLE_PLAIN_BAR_CLASS} />
            <span className={SAMPLE_PLAIN_BAR_CLASS} />
            <span className={SAMPLE_PLAIN_BAR_CLASS} />
            <span className={SAMPLE_PLAIN_BUTTON_CLASS} />
          </span>
          <span>Plain</span>
        </span>
        <span className={SAMPLE_FORM_COLUMN_CLASS}>
          <span className={SAMPLE_POLISHED_FORM_CLASS}>
            <span className={SAMPLE_POLISHED_BAR_CLASS} />
            <span className={SAMPLE_POLISHED_BAR_CLASS} />
            <span className={SAMPLE_POLISHED_BAR_CLASS} />
            <span className={SAMPLE_POLISHED_BUTTON_CLASS} />
          </span>
          <span>Polished</span>
        </span>
      </span>
    ),
  },
  {
    id: 'rating',
    name: 'Rating',
    description:
      'The form is gone. One question and five numbers wait, and the page shows nothing about your time or your slips yet.',
    sample: (
      <SampleCard id="rating">
        <span>How easy did that feel?</span>
        <span className="flex gap-0.5">
          {RATING_VALUES.map((value) => (
            <span className={SAMPLE_RATING_BOX_CLASS} key={value}>
              {value}
            </span>
          ))}
        </span>
      </SampleCard>
    ),
  },
  {
    id: 'revealed',
    name: 'Revealed',
    description:
      'After the rating, your time, your slips in words and the number you gave stand side by side.',
    sample: (
      <SampleCard id="revealed">
        <span className={SAMPLE_ROW_CLASS}>
          <span>Time</span>
          <span>…</span>
        </span>
        <span className={SAMPLE_ROW_CLASS}>
          <span>Slips</span>
          <span>…</span>
        </span>
        <span className={SAMPLE_ROW_CLASS}>
          <span>Felt</span>
          <span>… of 5</span>
        </span>
      </SampleCard>
    ),
  },
  {
    id: 'finished',
    name: 'Finished',
    description:
      'After the fourth run a table sets the two builds side by side, with one sentence made only from your numbers.',
    sample: (
      <SampleCard id="finished">
        <span className={SAMPLE_ROW_CLASS}>
          <span>Plain</span>
          <span>…</span>
        </span>
        <span className={SAMPLE_ROW_CLASS}>
          <span>Polished</span>
          <span>…</span>
        </span>
        <span className={SAMPLE_BAR_CLASS} />
      </SampleCard>
    ),
  },
  {
    id: 'reset',
    name: 'Reset',
    description:
      'Reset clears every run. The page waits at run 1 until Start run is pressed.',
    sample: (
      <SampleCard id="reset">
        <span>Nothing rated yet</span>
        <span className={SAMPLE_BAR_CLASS} />
      </SampleCard>
    ),
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over Start run: it turns brighter. A touch screen has no hover.',
    sample: <SampleStart id="hover" pinned="hover" />,
  },
  {
    id: 'focus',
    name: 'Focus',
    description:
      'The keyboard is on a control: an outline stands off its edge, white on the page, black in the plain build and emerald in the polished one.',
    sample: <SampleStart id="focus" pinned="focus" />,
  },
  {
    id: 'press',
    name: 'Press',
    description:
      'A mouse button or a finger is down on Start run: it turns darker for as long as it is held.',
    sample: <SampleStart id="press" pinned="press" />,
  },
  {
    id: 'disabled',
    name: 'Disabled',
    description:
      'While a run is on, Start run has nothing to do: it turns dashed and dim and keeps its place in the tab order.',
    sample: <SampleStart id="disabled" pinned="disabled" />,
  },
]

/**
 * The key of the specimen's states: a list with a pinned sample of each state beside its name and a sentence. The stage
 * above it is the real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised: a change of the form re-renders the page on its own and
 * leaves the key alone. The specimen draws it under the buttons.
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
      intro="Every state of the specimen, held still and named. Press Start run above to see each one as it happens."
      states={NAMED_STATES}
    />
  )
})
