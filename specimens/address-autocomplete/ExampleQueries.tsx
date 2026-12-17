import type { ReactElement } from 'react'

import {
  EXAMPLES_CLASS,
  EXAMPLES_LABEL_CLASS,
  QUIET_ACTION_CLASS,
} from './class-names.ts'

/** The queries the example buttons type: two that match, a street, and one that matches nothing. */
const EXAMPLE_QUERIES: readonly string[] = [
  'QX7 4TB',
  'Corvane',
  '14 Chertwhorl',
  'ZZ9 9ZZ',
]

/** What {@link ExampleQueries} draws. */
interface ExampleQueriesProps {
  /** Called with the query of the button the reader presses. */
  readonly onPick: (query: string) => void
}

/**
 * A row of buttons that type a ready query into the finder, so that a reader on a phone, or with no idea what a made-up
 * postcode looks like, can see the list, the highlight and the none found notice without typing.
 *
 * The specimen draws it under the finder's input.
 *
 * @param props - What to do with the query of a pressed button.
 * @returns The row.
 *
 * @example
 * ```tsx
 * <ExampleQueries onPick={(query) => setQuery(query)} />
 * ```
 */
export function ExampleQueries({ onPick }: ExampleQueriesProps): ReactElement {
  return (
    <div className={EXAMPLES_CLASS}>
      <span className={EXAMPLES_LABEL_CLASS}>Try:</span>
      {EXAMPLE_QUERIES.map((query) => (
        <button
          className={QUIET_ACTION_CLASS}
          key={query}
          onClick={() => {
            onPick(query)
          }}
          type="button"
        >
          {query}
        </button>
      ))}
    </div>
  )
}
