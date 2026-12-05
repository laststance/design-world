import { memo } from 'react'
import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  SAMPLE_CLASS,
  SAMPLE_CODE_CLASS,
  SAMPLE_PLACEHOLDER_CLASS,
  SAMPLE_ROW_CLASS,
} from './class-names.ts'

/** What {@link Sample} draws. */
interface SampleProps {
  /** The titles of the articles in the picture. */
  readonly rows: readonly string[]
  /** The place of the row that holds the focus, from 0; none by default. */
  readonly focusedRow?: number
  /** Whether placeholder rows stand under the articles, as they do while more load. */
  readonly hasPlaceholders?: boolean
  /** The line under the picture: what tells this state apart. */
  readonly code: string
}

/**
 * A feed pinned in one state, for the state key: a few article rows with the focused one marked the way the page marks
 * it, placeholder rows where more are loading, and the attribute or the words that tell the state apart. It is a
 * picture, so it holds nothing that takes focus.
 *
 * @param props - The rows, the focused row, whether placeholders show and the line under it.
 * @returns The sample.
 */
function Sample({
  rows,
  focusedRow,
  hasPlaceholders = false,
  code,
}: SampleProps): ReactElement {
  return (
    <div className={SAMPLE_CLASS}>
      {rows.map((title, row) => (
        <div
          className={SAMPLE_ROW_CLASS}
          data-focused={row === focusedRow ? 'true' : undefined}
          key={title}
        >
          {title}
        </div>
      ))}
      {hasPlaceholders ? <div className={SAMPLE_PLACEHOLDER_CLASS} /> : null}
      <code className={SAMPLE_CODE_CLASS}>{code}</code>
    </div>
  )
}

/** The five named states, each with its pinned sample. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'idle',
    name: 'Idle',
    description:
      'Articles are loaded and none has the focus. The total is not known, so each article says -1.',
    sample: (
      <Sample
        code={'aria-busy="false"\naria-setsize="-1"'}
        rows={['Article 1', 'Article 2']}
      />
    ),
  },
  {
    id: 'article-focused',
    name: 'Article focused',
    description:
      'One article has the focus. Page Down and Page Up move it to the next and the previous article.',
    sample: (
      <Sample
        code={'focused article:\naria-posinset="2"'}
        focusedRow={1}
        rows={['Article 1', 'Article 2']}
      />
    ),
  },
  {
    id: 'loading',
    name: 'Loading more',
    description:
      'More articles are on their way. The feed is busy, and the placeholder rows stand where they will be.',
    sample: (
      <Sample code={'aria-busy="true"'} hasPlaceholders rows={['Article 4']} />
    ),
  },
  {
    id: 'end',
    name: 'End of feed',
    description:
      'Nothing is left to load. The total is known now, so each article says how many there are.',
    sample: (
      <Sample
        code={'aria-setsize="10"\nNo more to load.'}
        rows={['Article 10']}
      />
    ),
  },
  {
    id: 'error',
    name: 'Error loading',
    description:
      'The load failed. The feed says so in an alert and offers Retry, and the articles already read stay.',
    sample: (
      <Sample code={'role="alert"\nRetry offered'} rows={['Article 4']} />
    ),
  },
]

/**
 * The key of the feed's five states, held still and named, each with the attribute or the words that tell it apart. The
 * live feed above is the real thing; this is the page naming what each look is.
 *
 * The specimen draws it under the feed. It never changes, so it is memoised.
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
      intro="Every state of the feed, held still and named. Use the feed above to put the live one in each of them."
      states={NAMED_STATES}
    />
  )
})
