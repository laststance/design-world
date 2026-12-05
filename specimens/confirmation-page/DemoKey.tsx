import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  DOTS_CLASS,
  DOT_CLASS,
  DOT_ON_CLASS,
  PINNED_TOGGLE_CLASS,
  SAMPLE_TOGGLE_CLASS,
} from './demo-class-names.ts'

/**
 * The row of dots that says which of the three scenes is on: a picture, so it holds nothing a reader could press.
 *
 * @param props - The place of the scene that is on.
 * @returns The dots.
 *
 * @example
 * ```tsx
 * <SceneDots on={1} />
 * ```
 */
export function SceneDots({ on }: { readonly on: number }): ReactElement {
  return (
    <span aria-hidden="true" className={DOTS_CLASS}>
      {[0, 1, 2].map((place) => (
        <span className={place === on ? DOT_ON_CLASS : DOT_CLASS} key={place} />
      ))}
    </span>
  )
}

/**
 * One pinned sample of the control: a span in the look of a state, never a control, with the dots of the scene beside
 * it, so that Tab cannot land on a picture that already looks pressed or focused.
 *
 * @param props - The look to hold, the words on it and the scene that is on.
 * @returns The sample.
 *
 * @example
 * ```tsx
 * <SampleToggle look={PINNED_TOGGLE_CLASS.rest} on={0} words="Pause the demo" />
 * ```
 */
function SampleToggle({
  look,
  words,
  on,
}: {
  readonly look: string
  readonly words: string
  readonly on: number
}): ReactElement {
  return (
    <span className="flex flex-col items-stretch gap-3">
      <span className={`${SAMPLE_TOGGLE_CLASS} ${look}`}>{words}</span>
      <SceneDots on={on} />
    </span>
  )
}

/** The states of the demo and its control, in the order a reader meets them. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'playing',
    name: 'Playing',
    description:
      'Three scenes run in a loop: a request is typed, the agent answers, a change waits for approval. The control offers to pause it.',
    sample: (
      <SampleToggle
        look={PINNED_TOGGLE_CLASS.rest}
        on={0}
        words="Pause the demo"
      />
    ),
  },
  {
    id: 'paused',
    name: 'Paused',
    description:
      'The demo stands on the frame it is on, and the control offers to play it again.',
    sample: (
      <SampleToggle
        look={PINNED_TOGGLE_CLASS.rest}
        on={1}
        words="Play the demo"
      />
    ),
  },
  {
    id: 'reduced-motion',
    name: 'Reduced motion',
    description:
      'For a reader who asked for less motion the demo stands on its last scene, the change waiting for approval, and plays only on request.',
    sample: (
      <SampleToggle
        look={PINNED_TOGGLE_CLASS.rest}
        on={2}
        words="Play the demo"
      />
    ),
  },
  {
    id: 'hover',
    name: 'Hover',
    description: 'The control under the pointer takes a lighter ground.',
    sample: (
      <SampleToggle
        look={PINNED_TOGGLE_CLASS.hover}
        on={0}
        words="Pause the demo"
      />
    ),
  },
  {
    id: 'focus',
    name: 'Focus',
    description: 'A white ring stands off the control for the keyboard.',
    sample: (
      <SampleToggle
        look={PINNED_TOGGLE_CLASS.focus}
        on={0}
        words="Pause the demo"
      />
    ),
  },
  {
    id: 'press',
    name: 'Press',
    description:
      'The control darkens and its words give a little while it is held down.',
    sample: (
      <SampleToggle
        look={PINNED_TOGGLE_CLASS.press}
        on={0}
        words="Pause the demo"
      />
    ),
  },
]

/**
 * The key of the demo specimen's states: the loop playing, paused and held still, and the control's hover, focus and
 * press, each pinned and named.
 *
 * The demo specimen draws it under the page.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <DemoKey />
 * ```
 */
export function DemoKey(): ReactElement {
  return (
    <StateKeyList
      intro="The page above is the real thing, and its demo makes no sound. Each look of the loop and of its control is held still here and named."
      states={NAMED_STATES}
    />
  )
}
