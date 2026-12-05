import { memo } from 'react'
import type { ReactElement } from 'react'

import { CheckIcon } from '../shared/popup-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  SAMPLE_CLASS,
  SAMPLE_CODE_CLASS,
  SAMPLE_FIELD_CLASS,
  SAMPLE_ROW_CLASS,
} from './class-names.ts'

/** One row of a sample: an option's words and the way it is held. */
interface SampleRow {
  /** The option's words. */
  readonly name: string
  /** Whether the row is the highlighted one. */
  readonly isActive?: boolean
  /** Whether the row is a closed trail. */
  readonly isClosed?: boolean
}

/** What {@link Sample} draws. */
interface SampleProps {
  /** The words in the field. */
  readonly field: string
  /** The options under the field; none while the list is closed. */
  readonly rows: readonly SampleRow[]
  /** The line under the picture: the attribute that tells this state apart. */
  readonly code: string
  /** Whether the field shows a check mark, as it does after a choice. */
  readonly hasCheck?: boolean
}

/**
 * A list pinned in one state, for the state key: a small field, a few options with the highlighted one marked the way the
 * page marks it, and the attribute that tells the state apart. It is a picture, so it holds nothing that takes focus.
 *
 * @param props - The field's words, the rows, the attribute line and whether the field shows a check.
 * @returns The sample.
 */
function Sample({
  field,
  rows,
  code,
  hasCheck = false,
}: SampleProps): ReactElement {
  return (
    <div className={SAMPLE_CLASS}>
      <div className={SAMPLE_FIELD_CLASS}>
        <span>{field}</span>
        {hasCheck ? <CheckIcon className="size-3.5 text-sky-300" /> : null}
      </div>
      {rows.map((row) => (
        <div
          className={SAMPLE_ROW_CLASS}
          data-active={row.isActive === true ? 'true' : undefined}
          data-closed={row.isClosed === true ? 'true' : undefined}
          key={row.name}
        >
          {row.name}
          {row.isClosed === true ? ' (closed)' : ''}
        </div>
      ))}
      <code className={SAMPLE_CODE_CLASS}>{code}</code>
    </div>
  )
}

/** The six named states, each with its pinned sample. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'closed',
    name: 'Closed',
    description:
      'The field is empty and the list is hidden. The field says it is collapsed.',
    sample: <Sample code='aria-expanded="false"' field="" rows={[]} />,
  },
  {
    id: 'open',
    name: 'Open',
    description:
      'The list shows its options, but none is highlighted, so the field holds no id yet.',
    sample: (
      <Sample
        code={'aria-activedescendant\nnot set'}
        field=""
        rows={[{ name: 'Alder Bend' }, { name: 'Birch Hollow' }]}
      />
    ),
  },
  {
    id: 'option-active',
    name: 'Option active',
    description:
      'One option is highlighted and the field names it by id. The DOM focus has not left the field.',
    sample: (
      <Sample
        code={'aria-activedescendant=\n"trail-birch-hollow"'}
        field=""
        rows={[
          { name: 'Alder Bend' },
          { name: 'Birch Hollow', isActive: true },
        ]}
      />
    ),
  },
  {
    id: 'option-chosen',
    name: 'Option chosen',
    description:
      'Enter put the option in the field and closed the list. A check marks the choice.',
    sample: (
      <Sample
        code='aria-expanded="false"'
        field="Cedar Ridge"
        hasCheck
        rows={[]}
      />
    ),
  },
  {
    id: 'no-results',
    name: 'No results',
    description:
      'The typed words match no option. The page says so in words and the list stays hidden.',
    sample: <Sample code='No trail matches "zz".' field="zz" rows={[]} />,
  },
  {
    id: 'disabled-option',
    name: 'Disabled option',
    description:
      'A closed trail can be highlighted and is named as unavailable, but Enter does not choose it.',
    sample: (
      <Sample
        code='aria-disabled="true"'
        field=""
        rows={[
          { name: 'Cedar Ridge' },
          { name: 'Dune Walk', isActive: true, isClosed: true },
        ]}
      />
    ),
  },
]

/**
 * The key of the list's six states, held still and named, each with the attribute that tells it apart. The live list above
 * is the real thing; this is the page naming what each look is.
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
      intro="Every state of the list, held still and named. Use the field above to put the live list in each of them."
      states={NAMED_STATES}
    />
  )
})
