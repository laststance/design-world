import { memo } from 'react'
import type { ReactElement } from 'react'

import {
  ERROR_ICON_CLASS,
  FIELD_ERROR_CLASS,
} from '../shared/form-class-names.ts'
import { ErrorIcon } from '../shared/form-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  BADGE_CLASS,
  BLOCK_LABEL_CLASS,
  BOX_ROW_CLASS,
  PINNED_BOX_CLASS,
  PINNED_KEY_CLASS,
  PINNED_SHOW_CLASS,
  SAMPLE_BLOCK_CLASS,
  KEYPAD_CLASS,
} from './credential-class-names.ts'
import { EyeIcon, EyeOffIcon } from './credential-icons.tsx'
import { BLOCKS } from './credential-model.ts'

/** What {@link BlockSample} draws. */
interface BlockSampleProps {
  /** The pinned look of the box. */
  readonly look: string
  /** The words in the box, or none for an empty one. */
  readonly text?: string
  /** Whether the password's Show control stands in the box, and with which words. */
  readonly show?: 'Show' | 'Hide'
  /** An error sentence under the box, if the sample has one. */
  readonly error?: string
}

/**
 * One block held still: the label with its badge, a box in a pinned look, and what the state adds. It is a picture, so
 * it holds nothing that takes focus.
 *
 * @param props - The look of the box and what stands in and under it.
 * @returns The sample.
 *
 * @example
 * ```tsx
 * <BlockSample look={PINNED_BOX_CLASS.rest} />
 * ```
 */
function BlockSample({
  look,
  text = '',
  show,
  error,
}: BlockSampleProps): ReactElement {
  return (
    <div className={SAMPLE_BLOCK_CLASS}>
      <p className={BLOCK_LABEL_CLASS}>
        {BLOCKS.password.label}
        <span className={BADGE_CLASS}>Required</span>
      </p>
      <div className={BOX_ROW_CLASS}>
        <span className={`${look} flex items-center`}>{text}</span>
        {/* The show control stands in the box only in the samples that have it */}
        {show === undefined ? null : (
          <span className={PINNED_SHOW_CLASS}>
            {show === 'Show' ? <EyeIcon /> : <EyeOffIcon />}
            {show}
          </span>
        )}
      </div>
      {/* An error stands under the box only in the sample that has one */}
      {error === undefined ? null : (
        <p className={FIELD_ERROR_CLASS}>
          <ErrorIcon className={ERROR_ICON_CLASS} />
          <span>Error: {error}</span>
        </p>
      )}
    </div>
  )
}

/** The keys of the small keypad sample. */
const SAMPLE_KEYS = ['1', '2', '3', 'Delete', '0', 'Close'] as const

/** The states of a block, in the order a reader meets them. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'empty',
    name: 'Empty',
    description:
      'The label, the Required badge and the rules stand above an empty box, so nobody finds a rule by breaking it.',
    sample: <BlockSample look={PINNED_BOX_CLASS.rest} show="Show" />,
  },
  {
    id: 'focus',
    name: 'Focus',
    description: 'A white ring stands off the box for the keyboard.',
    sample: <BlockSample look={PINNED_BOX_CLASS.focus} show="Show" />,
  },
  {
    id: 'revealed',
    name: 'Revealed',
    description:
      'Show turns into Hide and the letters of the password can be read. Pressing Hide covers them again.',
    sample: (
      <BlockSample
        look={PINNED_BOX_CLASS.rest}
        show="Hide"
        text="Birch-Lantern-42"
      />
    ),
  },
  {
    id: 'error',
    name: 'Error',
    description:
      'Pressing Sign in with a wrong box gives it a rose edge and a sentence with the word Error and a cross. The focus goes to the first wrong box.',
    sample: (
      <BlockSample
        error="Enter 8 to 32 letters, digits or the symbols listed above, with no space."
        look={PINNED_BOX_CLASS.invalid}
        show="Show"
        text="short"
      />
    ),
  },
  {
    id: 'keypad',
    name: 'On-page keypad',
    description:
      'The outlined button under a box opens a panel of digit keys that type into that box. The same button closes it.',
    sample: (
      <div className={`${KEYPAD_CLASS} mt-0`}>
        {SAMPLE_KEYS.map((key) => (
          <span className={`${PINNED_KEY_CLASS} text-sm`} key={key}>
            {key}
          </span>
        ))}
      </div>
    ),
  },
]

/**
 * The key of the sign-in's states, held still and named. The live blocks above are the real thing; this is the page
 * naming what each look is.
 *
 * The specimen draws it under the sample button. It never changes, so it is memoised.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <CredentialKey />
 * ```
 */
export const CredentialKey = memo(function CredentialKey(): ReactElement {
  return (
    <StateKeyList
      intro="Every look of a credential block, held still and named. Press Sign in with the boxes empty to see the last of the errors, and open a keypad to see the keys."
      layout="stacked"
      states={NAMED_STATES}
    />
  )
})
