import type { ReactElement, ReactNode } from 'react'

import { CONTENT_CLASS, PAGE_CLASS } from './class-names.ts'
import type { ConsentConfig } from './consent-config.ts'
import { isFirstLayerShown } from './consent-model.ts'
import { PreferenceDialog } from './PreferenceDialog.tsx'
import { SampleBar, ShopFooter, ShopFront } from './ShopPage.tsx'
import { StateKey } from './StateKey.tsx'
import type { Consent } from './use-consent.ts'

/** What {@link ConsentPage} draws. */
interface ConsentPageProps {
  /** What the variant says of itself: whether it has the preference dialog, its cost line and what its key shows. */
  readonly config: ConsentConfig
  /** The notice's state and its dispatcher, from {@link useConsent}. */
  readonly consent: Consent
  /** The variant's first layer; it is drawn only while that layer shows. */
  readonly notice: ReactNode
}

/**
 * The page every cookie specimen runs in, inside the shared fake application: the bar that says what the reader
 * answered, the sample shop's front, the variant's first layer (after the front and before the footer, so that the
 * page's end is never covered and a notice docked to the window's foot has a page to cover), the footer with the way
 * back to the notice, the state key, and the preference dialog for the variants that have one.
 *
 * Each of the nine variants of the cookie consent banner draws it with its own config and its own notice.
 *
 * @param props - The config, the notice's state and the variant's first layer.
 * @returns The page.
 *
 * @example
 * ```tsx
 * <ConsentPage config={CONFIG} consent={consent} notice={<CornerCard consent={consent} />} />
 * ```
 */
export function ConsentPage({
  config,
  consent,
  notice,
}: ConsentPageProps): ReactElement {
  const { state, dispatch } = consent
  return (
    <div className={PAGE_CLASS}>
      <div className={CONTENT_CLASS}>
        <SampleBar answer={state.answer} cost={config.cost} />
        <ShopFront />
      </div>
      {isFirstLayerShown(state) ? notice : null}
      <div className={CONTENT_CLASS}>
        <ShopFooter
          onOpenSettings={() => {
            dispatch({ type: 'reopen' })
          }}
        />
        <StateKey look={config.key} />
      </div>
      {config.hasPreferenceDialog ? (
        <PreferenceDialog consent={consent} />
      ) : null}
    </div>
  )
}
