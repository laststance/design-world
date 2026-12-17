import type { ReactElement } from 'react'

import { ErrorIcon } from '../shared/form-icons.tsx'

import { ProviderMark } from './ProviderButton.tsx'
import {
  CARD_ERROR_MARK_CLASS,
  PINNED_PROVIDER_SHAPE_CLASS,
  PROVIDER_INSIDE_CLASS,
  PROVIDER_LABEL_LOADING_CLASS,
  PROVIDER_RING_STILL_CLASS,
} from './social-class-names.ts'

/** What {@link ProviderSample} draws. */
interface ProviderSampleProps {
  /** The pinned look of the button: its face in one state. */
  readonly look: string
  /** The classes of the surface the button stands on: the card's white or the dialog's black. */
  readonly surface: string
  /** The classes of the refusal's line, which differ in colour on the two surfaces. */
  readonly refusalLine: string
  /** Whether the mark gives way to a still ring and the label dims. */
  readonly isLoading?: boolean
  /** A refusal's sentence under the button, if the sample has one. */
  readonly refusal?: string
}

/**
 * A provider button held still in one state, with the line under it where the state has one. It is a picture, so it
 * holds nothing that takes focus.
 *
 * The state key of the one card and the state key of the providers dialog draw it, each on its own surface.
 *
 * @param props - The look, the surface, the refusal's line, whether the button waits and the refusal.
 * @returns The sample.
 *
 * @example
 * ```tsx
 * <ProviderSample look={PINNED_LIGHT_PROVIDER_CLASS.hover} refusalLine={SAMPLE_LIGHT_REFUSAL_CLASS} surface={SAMPLE_LIGHT_SURFACE_CLASS} />
 * ```
 */
export function ProviderSample({
  look,
  surface,
  refusalLine,
  isLoading = false,
  refusal,
}: ProviderSampleProps): ReactElement {
  return (
    <div className={surface}>
      <span className={`${PINNED_PROVIDER_SHAPE_CLASS} ${look}`}>
        <span className={PROVIDER_INSIDE_CLASS}>
          {/* The ring stands where the mark was, still, while the hand-off waits */}
          {isLoading ? (
            <span aria-hidden="true" className={PROVIDER_RING_STILL_CLASS} />
          ) : (
            <ProviderMark provider="chertwhorl" />
          )}
          <span
            className={isLoading ? PROVIDER_LABEL_LOADING_CLASS : undefined}
          >
            Continue with Chertwhorl
          </span>
        </span>
      </span>
      {/* A sentence stands under the button only in the state that has one */}
      {refusal === undefined ? null : (
        <p className={refusalLine}>
          <ErrorIcon className={CARD_ERROR_MARK_CLASS} />
          <span>{refusal}</span>
        </p>
      )}
    </div>
  )
}
