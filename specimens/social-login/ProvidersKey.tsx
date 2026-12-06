import { memo } from 'react'
import type { ReactElement } from 'react'

import {
  ERROR_ICON_CLASS,
  FIELD_ERROR_CLASS,
} from '../shared/form-class-names.ts'
import { ErrorIcon } from '../shared/form-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import { ProviderSample } from './ProviderSample.tsx'
import {
  DIALOG_FIELD_CLASS,
  DIVIDER_CAPTION_CLASS,
  DIVIDER_CLASS,
  DIVIDER_RULE_CLASS,
  PINNED_DARK_PROVIDER_CLASS,
  PINNED_DIALOG_BOX_CLASS,
  PINNED_PROVIDER_SHAPE_CLASS,
  SAMPLE_DARK_REFUSAL_CLASS,
  SAMPLE_DIALOG_CLASS,
} from './social-class-names.ts'

/** What {@link BoxSample} draws. */
interface BoxSampleProps {
  /** The pinned look of the box. */
  readonly look: string
  /** The error sentence under the box, if the sample has one. */
  readonly error?: string
}

/**
 * An email box of the dialog held still in one state.
 *
 * @param props - The look and the error.
 * @returns The sample.
 *
 * @example
 * ```tsx
 * <BoxSample look={PINNED_DIALOG_BOX_CLASS.rest} />
 * ```
 */
function BoxSample({ look, error }: BoxSampleProps): ReactElement {
  return (
    <div className={SAMPLE_DIALOG_CLASS}>
      <div className={DIALOG_FIELD_CLASS}>
        <span className={look}>Email</span>
        {/* An error stands under the box only in the sample that has one */}
        {error === undefined ? null : (
          <p className={FIELD_ERROR_CLASS}>
            <ErrorIcon className={ERROR_ICON_CLASS} />
            <span>Error: {error}</span>
          </p>
        )}
      </div>
    </div>
  )
}

/** The states of the dialog, in the order a reader meets them. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'default',
    name: 'Default',
    description:
      'Two white provider buttons are the loudest things in the dialog. A labelled divider then offers the email form as the fallback.',
    sample: (
      <div className={SAMPLE_DIALOG_CLASS}>
        <span
          className={`${PINNED_PROVIDER_SHAPE_CLASS} ${PINNED_DARK_PROVIDER_CLASS.rest}`}
        >
          Continue with Quillon
        </span>
        <div className={DIVIDER_CLASS}>
          <span className={DIVIDER_RULE_CLASS} />
          <p className={DIVIDER_CAPTION_CLASS}>Or log in with email</p>
          <span className={DIVIDER_RULE_CLASS} />
        </div>
        <span className={PINNED_DIALOG_BOX_CLASS.rest}>Email</span>
      </div>
    ),
  },
  {
    id: 'hover',
    name: 'Hover',
    description: 'Under a pointer a provider button turns a shade greyer.',
    sample: (
      <ProviderSample
        refusalLine={SAMPLE_DARK_REFUSAL_CLASS}
        surface={SAMPLE_DIALOG_CLASS}
        look={PINNED_DARK_PROVIDER_CLASS.hover}
      />
    ),
  },
  {
    id: 'loading',
    name: 'Loading',
    description:
      'The mark gives way to a ring and the label dims, with the same words. Neither button takes another press.',
    sample: (
      <ProviderSample
        refusalLine={SAMPLE_DARK_REFUSAL_CLASS}
        surface={SAMPLE_DIALOG_CLASS}
        isLoading
        look={PINNED_DARK_PROVIDER_CLASS.loading}
      />
    ),
  },
  {
    id: 'refused',
    name: 'Refused',
    description:
      'The provider said no. The dialog stays, the buttons are lit again, and a line with a cross says nothing was created.',
    sample: (
      <ProviderSample
        refusalLine={SAMPLE_DARK_REFUSAL_CLASS}
        surface={SAMPLE_DIALOG_CLASS}
        look={PINNED_DARK_PROVIDER_CLASS.rest}
        refusal="Quillon did not confirm who you are. Nothing was created. Try again, or use another way."
      />
    ),
  },
  {
    id: 'focus',
    name: 'Box focused',
    description:
      'A white ring stands off a box of the email form for the keyboard.',
    sample: <BoxSample look={PINNED_DIALOG_BOX_CLASS.focus} />,
  },
  {
    id: 'error',
    name: 'Error',
    description:
      'Log in with a wrong box gives it a rose edge and a sentence with the word Error and a cross.',
    sample: (
      <BoxSample
        error="Enter your email address, like name@example.com."
        look={PINNED_DIALOG_BOX_CLASS.invalid}
      />
    ),
  },
]

/**
 * The key of the dialog's states, held still and named. The live dialog is the real thing; this is the page naming
 * what each look is.
 *
 * The specimen draws it on the page behind the dialog. It never changes, so it is memoised.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <ProvidersKey />
 * ```
 */
export const ProvidersKey = memo(function ProvidersKey(): ReactElement {
  return (
    <StateKeyList
      intro="Every look of the dialog, held still and named. Press Log in to open it, press a provider to watch the hand-off, and choose Refuses first to see the refusal."
      layout="stacked"
      states={NAMED_STATES}
    />
  )
})
