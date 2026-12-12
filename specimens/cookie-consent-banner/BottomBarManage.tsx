import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import type { SpecimenProps } from '../specimen-state.ts'

import { DOCKED_CLASS, NOTICE_TITLE_CLASS } from './class-names.ts'
import type { ConsentConfig } from './consent-config.ts'
import { ConsentButton } from './ConsentButton.tsx'
import { ConsentPage } from './ConsentPage.tsx'
import { CookieMark } from './CookieMark.tsx'
import { PolicyRow } from './PolicyRow.tsx'
import { useConsent } from './use-consent.ts'
import type { NoticeProps } from './use-consent.ts'

/** What this variant says of itself: Accept is a button and Manage is a plain one, so refusing costs two presses. */
const CONFIG: ConsentConfig = {
  variantId: 'cookie-consent-banner--bottom-bar-manage',
  entry: 'first',
  blocksPage: false,
  hasPreferenceDialog: true,
  cost: 'Accepting takes 1 press. Refusing takes 2: Manage cookies, then Reject all. The first layer has no refusal.',
  key: {
    tone: 'inkLine',
    label: 'Accept all cookies',
    surface: 'light',
    hasSwitches: false,
  },
}

/**
 * The bar's surface: a pale blue strip across the window, with a hairline above it. Where its words take more than half
 * the window it scrolls inside itself and shows a shade at the edge past which more waits, the scroll shadow that the
 * dialogs draw on white, on its own ground (in the stage's 342 by 576px window it ended flush with 14px of its words
 * below, #662).
 */
const BAR_CLASS =
  'bottom-0 max-h-[50dvh] overflow-y-auto border-t border-sky-300 bg-sky-100 bg-no-repeat text-neutral-900 shadow-[0_-8px_32px_rgb(0_0_0/0.35)] [background-attachment:local,local,scroll,scroll] [background-image:linear-gradient(var(--color-sky-100)_35%,transparent),linear-gradient(transparent,var(--color-sky-100)_65%),linear-gradient(rgb(0_0_0/0.14),transparent),linear-gradient(to_top,rgb(0_0_0/0.18),transparent)] [background-position:0_0,0_100%,0_0,0_100%] [background-size:100%_36px,100%_36px,100%_14px,100%_18px]'

/**
 * The bar: a bold line with the drawn cookie, two sentences of what is stored and why, the policy on a row of its own,
 * and under them Accept all cookies as an outlined button and Manage cookies as a plain one. The two are not alike:
 * the answer the shop wants is a button and the way to choose is a word.
 *
 * @param props - The notice's state and dispatcher.
 * @returns The bar, docked to the foot of the window and as wide as it.
 */
function ManageBar({ consent }: NoticeProps): ReactElement {
  const { dispatch } = consent
  return (
    <section
      aria-label="Cookie notice"
      className={`${DOCKED_CLASS} ${BAR_CLASS}`}
    >
      <div className="mx-auto w-full max-w-5xl px-4 py-4 md:px-6">
        <h2 className={`${NOTICE_TITLE_CLASS} flex items-center gap-2`}>
          A word about cookies
          <CookieMark className="size-5 shrink-0 text-neutral-900" />
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-pretty text-neutral-800">
          We use necessary cookies to make the shop work. We would like to use
          others to count visits, remember your settings and show our offers on
          other sites, but only if you accept.
        </p>
        <PolicyRow surface="light" />
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <ConsentButton
            className="sm:min-w-44"
            isStart
            onClick={() => {
              dispatch({ type: 'accept' })
            }}
            tone="inkLine"
          >
            Accept all cookies
          </ConsentButton>
          <ConsentButton
            opensChoices
            className="sm:min-w-44"
            onClick={() => {
              dispatch({ type: 'openPreferences' })
            }}
            tone="bare"
          >
            Manage cookies
          </ConsentButton>
        </div>
      </div>
    </section>
  )
}

/**
 * Cookie consent banner, Bottom bar with a manage button: a pale blue bar across the foot of the window with Accept all
 * cookies as a bordered button and Manage cookies as a plain text button beside it. The first layer has no refusal, so
 * a reader who wants to refuse presses Manage cookies and then Reject all in the preference layer: two presses to
 * accepting's one, which is the cost this variant exists to show.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `cookie-consent-banner--bottom-bar-manage`.
 *
 * @param props - The state the specimen starts in: `closed` starts with no bar.
 * @returns The sample shop with the bar.
 *
 * @example
 * ```tsx
 * <BottomBarManage initialState="open" />
 * ```
 */
export default function BottomBarManage({
  initialState,
}: SpecimenProps): ReactElement {
  const consent = useConsent(CONFIG, initialState)
  return (
    <AppScreen inert={consent.isBlocked}>
      <ConsentPage
        config={CONFIG}
        consent={consent}
        notice={<ManageBar consent={consent} />}
      />
    </AppScreen>
  )
}
