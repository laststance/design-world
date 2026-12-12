import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import type { SpecimenProps } from '../specimen-state.ts'

import {
  CARD_DOCK_CLASS,
  DOCKED_CLASS,
  NOTICE_TEXT_CLASS,
} from './class-names.ts'
import type { ConsentConfig } from './consent-config.ts'
import { ConsentButton } from './ConsentButton.tsx'
import { ConsentPage } from './ConsentPage.tsx'
import { CookieMark } from './CookieMark.tsx'
import { PolicyRow } from './PolicyRow.tsx'
import { useConsent } from './use-consent.ts'
import type { NoticeProps } from './use-consent.ts'

/** What this variant says of itself: one acknowledgement and nothing optional behind it, so there is nothing to refuse. */
const CONFIG: ConsentConfig = {
  variantId: 'cookie-consent-banner--ok-only-notice',
  entry: 'first',
  blocksPage: false,
  hasPreferenceDialog: false,
  cost: 'OK takes 1 press. Nothing optional runs on this shop, so there is nothing to refuse.',
  key: { tone: 'sky', label: 'OK', surface: 'dark', hasSwitches: false },
}

/**
 * The notice: the drawn cookie, a sentence that says the shop stores only what it needs and nothing else, the policy
 * on a row of its own, and one button. The sentence is the part that makes the single button honest.
 *
 * @param props - The notice's state and dispatcher.
 * @returns The notice, docked to the bottom centre of the window.
 */
function AcknowledgeNotice({ consent }: NoticeProps): ReactElement {
  const { dispatch } = consent
  return (
    <section
      aria-label="Cookie notice"
      className={`${DOCKED_CLASS} ${CARD_DOCK_CLASS} mx-auto w-[min(32.5rem,calc(100%-2rem))] rounded-[20px] border border-white/15 bg-neutral-900 p-3 text-neutral-100 shadow-[0_16px_48px_rgb(0_0_0/0.55)]`}
    >
      <div className="grid gap-x-4 gap-y-1 sm:grid-cols-[1fr_auto]">
        <div className="flex gap-3">
          <CookieMark className="mt-0.5 size-6 shrink-0 text-sky-300" />
          <p className={NOTICE_TEXT_CLASS}>
            Pellwick Bakery stores only the cookies the shop needs to work: your
            basket and your language. Nothing else is stored.
          </p>
        </div>
        <ConsentButton
          className="sm:min-w-24 sm:self-center"
          isStart
          onClick={() => {
            dispatch({ type: 'reject' })
          }}
          tone="sky"
        >
          OK
        </ConsentButton>
        <PolicyRow surface="dark" />
      </div>
    </section>
  )
}

/**
 * Cookie consent banner, Notice with a single OK: a compact bar with one acknowledge button. It informs and offers no
 * choice, which is honest only because the sentence says that nothing but necessary storage runs; a notice like this on
 * a shop that also counts visits or shows offers would be a trick. It is one row high, so it hides almost nothing of
 * the page.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `cookie-consent-banner--ok-only-notice`.
 *
 * @param props - The state the specimen starts in: `closed` starts with no notice.
 * @returns The sample shop with the notice.
 *
 * @example
 * ```tsx
 * <OkOnlyNotice initialState="open" />
 * ```
 */
export default function OkOnlyNotice({
  initialState,
}: SpecimenProps): ReactElement {
  const consent = useConsent(CONFIG, initialState)
  return (
    <AppScreen inert={consent.isBlocked}>
      <ConsentPage
        config={CONFIG}
        consent={consent}
        notice={<AcknowledgeNotice consent={consent} />}
      />
    </AppScreen>
  )
}
