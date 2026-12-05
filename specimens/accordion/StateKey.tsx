import { memo } from 'react'
import type { ReactElement } from 'react'

import { ChevronDownIcon } from '../shared/popup-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  SAMPLE_CHEVRON_CLASS,
  SAMPLE_CLASS,
  SAMPLE_CODE_CLASS,
} from './class-names.ts'

/** What {@link Sample} draws. */
interface SampleProps {
  /** The look the header is held in: `rest`, `hover`, `focus`, `press` or `disabled`. */
  readonly look: 'rest' | 'hover' | 'focus' | 'press' | 'disabled'
  /** Whether the header's panel is open: the chevron turns. */
  readonly isOpen: boolean
  /** The line under the picture: the attribute that tells the state apart. */
  readonly code: string
}

/**
 * A header pinned in one state, for the state key: the row with its chevron, held in a look by a data attribute. It is a
 * picture, so it holds nothing that takes focus.
 *
 * @param props - The look, whether the panel is open and the line under the picture.
 * @returns The sample.
 */
function Sample({ look, isOpen, code }: SampleProps): ReactElement {
  return (
    <div className="grid gap-1">
      <div className={SAMPLE_CLASS} data-state={look}>
        <span>Delivery times</span>
        <span className={SAMPLE_CHEVRON_CLASS} data-open={isOpen}>
          <ChevronDownIcon />
        </span>
      </div>
      <code className={SAMPLE_CODE_CLASS}>{code}</code>
    </div>
  )
}

/** The six named states, each with its pinned sample. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'collapsed',
    name: 'Collapsed',
    description:
      'The panel is hidden and the chevron points down. The header button says it is not expanded.',
    sample: (
      <Sample code={'aria-expanded="false"'} isOpen={false} look="rest" />
    ),
  },
  {
    id: 'expanded',
    name: 'Expanded',
    description:
      'The panel shows under its header and the chevron has turned over. The button says it is expanded.',
    sample: <Sample code={'aria-expanded="true"'} isOpen look="rest" />,
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'A mouse over the header lightens the whole row, which is the target, not only the words.',
    sample: <Sample code={':hover on the row'} isOpen={false} look="hover" />,
  },
  {
    id: 'focus',
    name: 'Focus',
    description:
      'Tab puts a ring round the header. Enter or Space opens or closes the panel under it.',
    sample: <Sample code={':focus-visible ring'} isOpen={false} look="focus" />,
  },
  {
    id: 'press',
    name: 'Press',
    description:
      'While a finger or a key is held down the row darkens, and the panel changes when it is let go.',
    sample: <Sample code={':active on the row'} isOpen={false} look="press" />,
  },
  {
    id: 'disabled',
    name: 'Disabled',
    description:
      'A header that is switched off is dimmed and takes no press or key. Tab goes past it.',
    sample: <Sample code={'data-disabled'} isOpen={false} look="disabled" />,
  },
]

/**
 * The key of the accordion's six states, held still and named. The live list above is the real thing; this is the page
 * naming what each look is.
 *
 * The specimen draws it under the report. It never changes, so it is memoised.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <StateKey />
 * ```
 */
export const StateKey = memo(function StateKey(): ReactElement {
  return (
    <StateKeyList
      intro="Every state of a header, held still and named. Use the list above to put a live header in each of them."
      states={NAMED_STATES}
    />
  )
})
