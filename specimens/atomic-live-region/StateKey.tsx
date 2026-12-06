import { memo } from 'react'
import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  SAMPLE_CLASS,
  SAMPLE_CODE_CLASS,
  SAMPLE_LINE_CLASS,
} from './class-names.ts'

/** What {@link Sample} draws. */
interface SampleProps {
  /** What a screen reader says in this state. */
  readonly said: string
  /** The line under the picture: what tells the state apart. */
  readonly code: string
}

/**
 * A live region pinned in one state, for the state key: the words a screen reader says and the words that tell the state
 * apart. It is a picture, so it holds nothing that takes focus.
 *
 * @param props - What is said and the line under the picture.
 * @returns The sample.
 */
function Sample({ said, code }: SampleProps): ReactElement {
  return (
    <div className={SAMPLE_CLASS}>
      <p className={SAMPLE_LINE_CLASS}>{said}</p>
      <code className={SAMPLE_CODE_CLASS}>{code}</code>
    </div>
  )
}

/** The three named states, each with its pinned sample. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'partial',
    name: 'Partial',
    description:
      'The default. Only the node that changed is read, which is right for a log where each line stands alone.',
    sample: <Sample code={'aria-atomic="false"\nreads the change'} said="B7" />,
  },
  {
    id: 'atomic',
    name: 'Atomic',
    description:
      'The whole region is one unit, so any change reads all of it again, which is right when a fragment means nothing alone.',
    sample: (
      <Sample
        code={'aria-atomic="true"\nreads everything'}
        said="Flight AA21, Gate B7, Departs 14:20"
      />
    ),
  },
  {
    id: 'alert',
    name: 'Alert',
    description:
      'A region with the alert role is atomic without the attribute, which is why it reads whole while a hand-made status line reads in pieces.',
    sample: (
      <Sample
        code={'role="alert"\naria-atomic is implied'}
        said="Upload failed, the file is larger than 10 MB"
      />
    ),
  },
]

/**
 * The key of the page's three named states, held still and named, each with the words that tell it apart. The two live
 * regions above are the real thing; this is the page naming what each setting is.
 *
 * The specimen draws it under the cards. It never changes, so it is memoised.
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
      // Three states stand in one column or in one row of three from 1024 px, never two and one
      intro="Every setting of the region, held still and named. Use Change a part above to see the first two on live regions."
      listClass="grid gap-3 lg:grid-cols-3"
      states={NAMED_STATES}
    />
  )
})
