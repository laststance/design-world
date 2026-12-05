import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import { SAMPLE_TAB_CLASS } from './class-names.ts'

/** The states of a tab, named: the tabs above are the real thing, and here each look is held still beside its name. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'rest',
    name: 'At rest',
    description:
      'A quiet tab in grey: it can be chosen, and it is not chosen now.',
    sample: <span className={SAMPLE_TAB_CLASS.rest}>Berths</span>,
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over it: the tab lights up and its words turn white.',
    sample: <span className={SAMPLE_TAB_CLASS.hover}>Berths</span>,
  },
  {
    id: 'focus',
    name: 'Focus',
    description:
      'The keyboard is on it: a white ring runs inside its edge, so a list that scrolls never clips it.',
    sample: <span className={SAMPLE_TAB_CLASS.focus}>Berths</span>,
  },
  {
    id: 'selected',
    name: 'Chosen',
    description:
      'Its panel is open: the tab is lit and carries an amber line under its words.',
    sample: <span className={SAMPLE_TAB_CLASS.selected}>Berths</span>,
  },
  {
    id: 'disabled',
    name: 'Disabled',
    description:
      'It cannot be chosen: dim words and no light under the pointer. The arrow keys still reach it, and a screen reader says it is unavailable.',
    sample: <span className={SAMPLE_TAB_CLASS.disabled}>Archive</span>,
  },
]

/**
 * The key of the tab states: a sample of each look beside its name and a sentence.
 *
 * The scrollable tabs page draws it under its live tabs.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <StateKey />
 * ```
 */
export function StateKey(): ReactElement {
  return (
    <StateKeyList
      intro="Every look a tab has, held still and named. The live tabs above are the real thing."
      states={NAMED_STATES}
    />
  )
}
