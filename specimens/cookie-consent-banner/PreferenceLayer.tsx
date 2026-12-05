import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import type { SpecimenProps } from '../specimen-state.ts'

import type { ConsentConfig } from './consent-config.ts'
import { ConsentPage } from './ConsentPage.tsx'
import { useConsent } from './use-consent.ts'

/** What this variant says of itself: the preference layer is the notice, open at the start, with no first layer in front of it. */
const CONFIG: ConsentConfig = {
  variantId: 'cookie-consent-banner--preference-dialog',
  entry: 'preferences',
  blocksPage: false,
  hasPreferenceDialog: true,
  cost: 'Accepting takes 1 press. Refusing takes 1: Reject all. Switches and Save take more presses and finish the same way.',
  key: {
    tone: 'ink',
    label: 'Save choices',
    surface: 'light',
    hasSwitches: true,
  },
}

/**
 * Cookie consent banner, Preference dialog with switches: the per-purpose layer on its own, as a dialog over a dimmed
 * page. Reject all and Accept all stand at its top and Save at its foot, so that a reader can finish from either end. The
 * necessary purpose is marked always on and its switch is fixed; the optional ones start off, and each hides the list
 * of its cookies behind a disclosure. Escape and the close button leave the answer as it was.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `cookie-consent-banner--preference-dialog`.
 *
 * @param props - The state the specimen starts in: `closed` starts with the dialog shut.
 * @returns The sample shop with the dialog.
 *
 * @example
 * ```tsx
 * <PreferenceLayer initialState="open" />
 * ```
 */
export default function PreferenceLayer({
  initialState,
}: SpecimenProps): ReactElement {
  const consent = useConsent(CONFIG, initialState)
  return (
    <AppScreen inert={consent.isBlocked}>
      <ConsentPage config={CONFIG} consent={consent} notice={null} />
    </AppScreen>
  )
}
