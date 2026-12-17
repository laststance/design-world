import { Button } from '@base-ui/react/button'
import type { ReactElement } from 'react'

import type { ProviderId } from './provider-model.ts'
import {
  PROVIDER_INSIDE_CLASS,
  PROVIDER_LABEL_LOADING_CLASS,
  PROVIDER_MARK_CLASS,
  PROVIDER_RING_CLASS,
} from './social-class-names.ts'

/** What {@link ProviderMark} draws. */
interface ProviderMarkProps {
  /** The provider the mark stands for. */
  readonly provider: ProviderId
}

/**
 * The mark of a provider, drawn for this site: a ring with a dot for the account service, a person for the company's
 * single sign-on. Neither is any real service's logo. It is a picture, hidden from assistive technology, because the
 * button's words name the provider.
 *
 * @param props - The provider.
 * @returns The mark.
 *
 * @example
 * ```tsx
 * <ProviderMark provider="chertwhorl" />
 * ```
 */
export function ProviderMark({ provider }: ProviderMarkProps): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className={PROVIDER_MARK_CLASS}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      {/* The account service is a ring round a dot, the single sign-on a person */}
      {provider === 'chertwhorl' ? (
        <>
          <circle cx="12" cy="12" r="8.5" />
          <circle cx="12" cy="12" fill="currentColor" r="2.6" />
        </>
      ) : (
        <>
          <circle cx="12" cy="8.5" r="3.6" />
          <path d="M4.5 20c0-4 3.4-6.2 7.5-6.2s7.5 2.2 7.5 6.2" />
        </>
      )}
    </svg>
  )
}

/** What {@link ProviderButton} draws. */
interface ProviderButtonProps {
  /** The words of the button, which name the provider and keep the verb of its row. */
  readonly label: string
  /** The provider the button is for. */
  readonly provider: ProviderId
  /** Whether this button's hand-off is the one on its way: its ring turns and its label dims. */
  readonly isLoading: boolean
  /** Whether any hand-off is on its way, so that no button takes a press. */
  readonly isBlocked: boolean
  /** The classes of the button: its face, which the card and the dialog each choose. */
  readonly className: string
  /** Whether this is the button the stage's frame puts the focus on first. */
  readonly isStart?: boolean
  /** Called when the reader presses the button. */
  readonly onPress: () => void
}

/**
 * A provider button: a wide button with the provider's mark and the words that name it. While its hand-off is on its
 * way the mark gives way to a ring that turns and the label dims, with the same words, and no button of the row takes
 * a press (`aria-disabled`, not `disabled`, so that a screen reader still finds it and hears that it is busy).
 *
 * The one card and the providers dialog draw it.
 *
 * @param props - The words, the provider, the state and the face.
 * @returns The button.
 *
 * @example
 * ```tsx
 * <ProviderButton className={LIGHT_PROVIDER_CLASS} isBlocked={false} isLoading={false} label="Continue with Chertwhorl" onPress={start} provider="chertwhorl" />
 * ```
 */
export function ProviderButton({
  label,
  provider,
  isLoading,
  isBlocked,
  className,
  isStart = false,
  onPress,
}: ProviderButtonProps): ReactElement {
  return (
    <Button
      aria-busy={isLoading ? true : undefined}
      className={className}
      data-specimen-start={isStart ? '' : undefined}
      disabled={isBlocked}
      focusableWhenDisabled
      onClick={onPress}
    >
      <span className={PROVIDER_INSIDE_CLASS}>
        {/* The ring takes the mark's place while this button's hand-off runs */}
        {isLoading ? (
          <span aria-hidden="true" className={PROVIDER_RING_CLASS} />
        ) : (
          <ProviderMark provider={provider} />
        )}
        <span className={isLoading ? PROVIDER_LABEL_LOADING_CLASS : undefined}>
          {label}
        </span>
      </span>
    </Button>
  )
}
