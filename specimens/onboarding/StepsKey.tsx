import { memo } from 'react'
import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import { SampleButton, SampleCard } from './SampleParts.tsx'

/**
 * The states of the step-by-step welcome, named. The panel above shows each of them as it happens; here each is held
 * still beside its name.
 */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'first-step',
    name: 'First step',
    description:
      'Step 1 of 4. Back stays on screen, dashed and dim, so that no button moves from step to step.',
    sample: (
      <SampleCard
        buttons={[
          { name: 'Skip tour', look: 'quiet' },
          { name: 'Close for now', look: 'quiet' },
          { name: 'Back', look: 'disabled', isEnd: true },
          { name: 'Next', look: 'primary', isEnd: true },
        ]}
        count="Step 1 of 4"
        id="first-step"
        reached={1}
        title="Welcome to Madderwren"
      />
    ),
  },
  {
    id: 'middle-step',
    name: 'Middle step',
    description:
      'Steps 2 and 3. Back and Next both work, and the progress keeps every step it has reached filled.',
    sample: (
      <SampleCard
        buttons={[
          { name: 'Skip tour', look: 'quiet' },
          { name: 'Close for now', look: 'quiet' },
          { name: 'Back', look: 'quiet', isEnd: true },
          { name: 'Next', look: 'primary', isEnd: true },
        ]}
        count="Step 3 of 4"
        id="middle-step"
        reached={3}
        title="Keep notes in notebooks"
      />
    ),
  },
  {
    id: 'last-step',
    name: 'Last step',
    description:
      'Step 4 of 4. Next turns into Done, the one button that ends the welcome as finished.',
    sample: (
      <SampleCard
        buttons={[
          { name: 'Skip tour', look: 'quiet' },
          { name: 'Close for now', look: 'quiet' },
          { name: 'Back', look: 'quiet', isEnd: true },
          { name: 'Done', look: 'primary', isEnd: true },
        ]}
        count="Step 4 of 4"
        id="last-step"
        reached={4}
        title="Find a note again"
      />
    ),
  },
  {
    id: 'paused',
    name: 'Closed for now',
    description:
      'Close for now puts the welcome away and keeps the step. Resume welcome brings it back at the same step.',
    sample: (
      <SampleCard
        buttons={[
          { name: 'Resume welcome', look: 'primary' },
          { name: 'Start over', look: 'quiet' },
        ]}
        count="Step 3 of 4"
        id="paused"
        reached={3}
        title="Welcome closed for now"
        words="Your place is kept."
      />
    ),
  },
  {
    id: 'skipped',
    name: 'Skipped',
    description:
      'Skip tour works on every step. The welcome leaves a notice that says nothing was lost and how to take it again.',
    sample: (
      <SampleCard
        buttons={[{ name: 'Take the welcome again', look: 'primary' }]}
        count="Step 2 of 4"
        id="skipped"
        reached={2}
        title="Welcome skipped"
        words="Nothing was lost."
      />
    ),
  },
  {
    id: 'all-set',
    name: 'All set',
    description:
      'Done was pressed on the last step. Every segment is filled, and a heading says the reader is all set.',
    sample: (
      <SampleCard
        buttons={[{ name: 'Replay welcome', look: 'quiet' }]}
        count="Finished"
        id="all-set"
        reached={4}
        title="You are all set"
      />
    ),
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over a button: its border and surface get lighter. A touch screen has no hover.',
    sample: <SampleButton look="hover">Back</SampleButton>,
  },
  {
    id: 'focus',
    name: 'Focus',
    description:
      'The keyboard is on a button: a white outline stands off its edge. After a press the heading of the new step takes focus.',
    sample: <SampleButton look="focus">Next</SampleButton>,
  },
  {
    id: 'press',
    name: 'Press',
    description:
      'A mouse button or a finger is down on a button: its border turns brighter.',
    sample: <SampleButton look="press">Skip tour</SampleButton>,
  },
  {
    id: 'reduced-motion',
    name: 'Reduced motion',
    description:
      'With less motion asked for, a step comes in at once and the progress segments fill without fading. Nothing else moves.',
    sample: (
      <SampleCard
        buttons={[]}
        count="Motion: reduced"
        id="reduced-motion"
        reached={2}
        title="Step 2 appears at once"
      />
    ),
  },
]

/**
 * The key of the step-by-step welcome's states: a list with a pinned sample of each state beside its name and a
 * sentence. The panel above it is the real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised: a press re-renders the page and leaves the key alone.
 *
 * @returns The key.
 *
 * @example
 * ```tsx
 * <StepsKey />
 * ```
 */
export const StepsKey = memo(function StepsKey(): ReactElement {
  return (
    <StateKeyList
      intro="Every state of the welcome, held still and named. Use the buttons above to see each one as it happens."
      states={NAMED_STATES}
    />
  )
})
