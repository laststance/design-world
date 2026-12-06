import { memo } from 'react'
import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import { PHASE_NAMES } from './autosave-model.ts'
import type { SavePhase } from './autosave-model.ts'
import {
  DOT_SHAPE_CLASS,
  KEY_TWO_COLUMNS_CLASS,
  SAMPLE_CLASS,
  SAMPLE_CODE_CLASS,
  SAMPLE_DOT_CLASS,
} from './class-names.ts'

/** What {@link Sample} draws. */
interface SampleProps {
  /** The state the sample is pinned in. */
  readonly phase: SavePhase
  /** The sentence of the status line in that state. */
  readonly line: string
  /** The line under the picture: what tells the state apart. */
  readonly code: string
}

/**
 * A status line pinned in one state, for the state key: the dot's shape, the sentence and the words that tell the state
 * apart. It is a picture, so it holds nothing that takes focus and runs no animation: the saving ring is a still ring.
 *
 * @param props - The state, its sentence and the line under the picture.
 * @returns The sample.
 */
function Sample({ phase, line, code }: SampleProps): ReactElement {
  return (
    <div className={SAMPLE_CLASS}>
      <p className="flex items-center gap-2 text-neutral-100">
        <span className={`${SAMPLE_DOT_CLASS} ${DOT_SHAPE_CLASS[phase]}`} />
        {line}
      </p>
      <code className={SAMPLE_CODE_CLASS}>{code}</code>
    </div>
  )
}

/** The four named states, each with its pinned sample. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'saved',
    name: PHASE_NAMES.saved,
    description:
      'The note is as the last save left it, and the line says which version that was.',
    sample: (
      <Sample
        code={'disc\nversion kept'}
        line="All changes saved. Version 2."
        phase="saved"
      />
    ),
  },
  {
    id: 'unsaved',
    name: PHASE_NAMES.unsaved,
    description:
      'Typing began and the short wait before the save has not run out yet. Every key starts the wait again.',
    sample: (
      <Sample
        code={'square\nsave after a pause'}
        line="Unsaved changes. Saving after you stop typing."
        phase="unsaved"
      />
    ),
  },
  {
    id: 'saving',
    name: PHASE_NAMES.saving,
    description:
      'The words were sent and the answer has not come back. The box stays editable.',
    sample: (
      <Sample code={'ring\nsend in flight'} line="Saving." phase="saving" />
    ),
  },
  {
    id: 'failed',
    name: PHASE_NAMES.failed,
    description:
      'The save did not go through. The line says so in words, the work stays in the box, and Retry is offered.',
    sample: (
      <Sample
        code={'diamond\nwork kept, Retry'}
        line="Not saved. You are offline. Your changes are kept here."
        phase="failed"
      />
    ),
  },
]

/**
 * The key of the note's four states, held still and named, each with the words that tell it apart. The live note above
 * is the real thing; this is the page naming what each look is.
 *
 * The specimen draws it under the facts. It never changes, so it is memoised.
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
    // The shared list stands three in a row from 1024 px, which leaves the fourth state alone: two and two instead
    <div className={KEY_TWO_COLUMNS_CLASS}>
      <StateKeyList
        intro="Every state of the note, held still and named. Type in the box, then switch the connection off and type again to see the last one."
        states={NAMED_STATES}
      />
    </div>
  )
})
