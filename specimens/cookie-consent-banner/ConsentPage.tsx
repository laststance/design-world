import { useRef } from 'react'
import type { ReactElement, ReactNode, RefObject } from 'react'

import { useReducedMotion } from '../shared/use-reduced-motion.ts'

import { CONTENT_CLASS, NOTICE_SLOT_CLASS, PAGE_CLASS } from './class-names.ts'
import type { ConsentConfig } from './consent-config.ts'
import { isFirstLayerShown } from './consent-model.ts'
import { holdPageOnDockedFocus } from './docked-focus.ts'
import { PreferenceDialog } from './PreferenceDialog.tsx'
import { SampleBar, ShopFooter, ShopFront } from './ShopPage.tsx'
import { StateKey } from './StateKey.tsx'
import type { Consent } from './use-consent.ts'
import { useNoticeFocus } from './use-notice-focus.ts'
import { useNoticePresence } from './use-notice-presence.ts'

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
 * answered, the sample shop's front, the footer with the way back to the notice, the state key, the variant's first
 * layer, and the preference dialog for the variants that have one. The first layer comes last, so that a notice docked
 * to the window's foot has the whole page to cover and rests under the key at the page's end, covering none of it, and
 * so that "Cookie settings" brings it back docked at the window's foot from anywhere on the page: in the page's flow
 * before the footer it came back mid-window at the page's end and pushed the footer, and the button just pressed,
 * down by its height (pr742-dr-105).
 *
 * The first layer comes in and goes out as a card does: it stays in the page, out of reach of a press, while it fades
 * and sinks out after an answer ({@link useNoticePresence}). A first layer that is a dialog (`blocksPage`) is always drawn: its
 * own `open` says when it is shown, and Base UI keeps it in the page while it fades. The page hands the focus on as the
 * notice goes and comes ({@link useNoticeFocus}), the same way for a card, a bar and a dialog, so that an answer never
 * leaves it on the page's `body`.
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
  const isShown = isFirstLayerShown(state)
  const { isMounted, isInPlace } = useNoticePresence(
    isShown,
    useReducedMotion(),
  )
  const slotRef = useRef<HTMLDivElement>(null)
  useNoticeFocus({
    isShown: state.layer !== 'none',
    slotRef,
    settingsRef: consent.settingsRef,
  })
  // A dialog is drawn always and keeps itself in the page while it fades; any other first layer is held by the slot
  const firstLayer = config.blocksPage ? (
    notice
  ) : (
    <NoticeSlot
      isInPlace={isInPlace}
      isMounted={isMounted}
      isShown={isShown}
      slotRef={slotRef}
    >
      {notice}
    </NoticeSlot>
  )
  return (
    <div className={PAGE_CLASS}>
      <div className={CONTENT_CLASS}>
        <SampleBar
          answer={state.answer}
          barRef={consent.barRef}
          cost={config.cost}
          isLifted={consent.isBlocked}
        />
        <ShopFront />
      </div>
      <div className={CONTENT_CLASS}>
        <ShopFooter
          isNoticeShown={state.layer !== 'none'}
          onOpenSettings={() => {
            dispatch({ type: 'reopen' })
          }}
          settingsRef={consent.settingsRef}
        />
        <StateKey look={config.key} />
      </div>
      {firstLayer}
      {config.hasPreferenceDialog ? (
        <PreferenceDialog consent={consent} />
      ) : null}
    </div>
  )
}

/** What {@link NoticeSlot} holds. */
interface NoticeSlotProps {
  /** The variant's first layer. */
  readonly children: ReactNode
  /** Whether the first layer is wanted now. */
  readonly isShown: boolean
  /** Whether the first layer is in the page: wanted, or still going out. */
  readonly isMounted: boolean
  /** Whether the first layer stands in its place. */
  readonly isInPlace: boolean
  /** Where the slot is kept, for {@link useNoticeFocus} to find the layer's first control when it comes back. */
  readonly slotRef: RefObject<HTMLDivElement | null>
}

/**
 * Holds the first layer in the page while it goes out, and marks it `data-closed` while it is out of its place, which
 * the docked notice's classes read to fade and sink. The slot is out of reach of a press and of the Tab key (`inert`)
 * once the layer is no longer wanted, so that a button that is fading cannot be pressed twice. {@link ConsentPage} hands
 * the focus on as the layer goes and comes ({@link useNoticeFocus}), and finds the layer's first control in the slot.
 * A focus on a control of the layer leaves the page where it is ({@link holdPageOnDockedFocus}).
 *
 * {@link ConsentPage} draws it around the first layer of every variant that is not a dialog.
 *
 * @param props - The layer, the three answers of the notice's presence and where the slot is kept.
 * @returns The slot, or nothing once the layer is gone.
 */
function NoticeSlot({
  children,
  isShown,
  isMounted,
  isInPlace,
  slotRef,
}: NoticeSlotProps): ReactElement | null {
  // The layer is gone: nothing stands in its place
  if (!isMounted) {
    return null
  }
  return (
    <div
      className={NOTICE_SLOT_CLASS}
      data-closed={isInPlace ? undefined : ''}
      inert={!isShown}
      ref={(slot) => {
        slotRef.current = slot
        // A focus on a docked control scrolls nothing, in WebKit too, while the slot is in the page
        const release = slot === null ? null : holdPageOnDockedFocus(slot)
        return (): void => {
          release?.()
          slotRef.current = null
        }
      }}
    >
      {children}
    </div>
  )
}
