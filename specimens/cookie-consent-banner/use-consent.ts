import { useEffect, useReducer, useRef } from 'react'
import type { Dispatch, RefObject } from 'react'

import type { SpecimenState } from '../../lib/specimen-states.ts'

import { storageKeyOf } from './consent-config.ts'
import type { ConsentConfig } from './consent-config.ts'
import { consentReducer, initialConsentState } from './consent-model.ts'
import type { ConsentAction, ConsentState } from './consent-model.ts'
import {
  readStoredSelection,
  sessionStorageOrNull,
  writeStoredSelection,
} from './consent-storage.ts'

/** What a notice gets from the hook: its state, and the way to tell the shell what the reader did. */
export interface Consent {
  /** What the notice's rules know now. */
  readonly state: ConsentState
  /** Sends one event to the notice's reducer. */
  readonly dispatch: Dispatch<ConsentAction>
  /** Whether a modal layer holds the page behind it: the shell makes the page inert while it does. */
  readonly isBlocked: boolean
  /**
   * The footer's "Cookie settings" button, the control that brings the layer back: the one place the focus goes when
   * the layer is answered, so that it never falls to the page's body.
   */
  readonly settingsRef: RefObject<HTMLButtonElement | null>
  /** The sample bar above the shop, which says what an answer costs: a dialog of the notice stands under its foot. */
  readonly barRef: RefObject<HTMLDivElement | null>
}

/** What every variant's first layer gets: the notice's state and its dispatcher. */
export interface NoticeProps {
  /** The notice's state and the way to change it. */
  readonly consent: Consent
}

/**
 * Runs the rules of a cookie notice for one variant: it starts from the answer the tab holds (so a reload does not ask
 * again) and keeps every new answer in the tab. Nothing optional is ever stored by the specimen itself: the only thing
 * kept is the reader's answer.
 *
 * The specimen shell calls it once, when a variant mounts.
 *
 * @param config - The variant's config: its id keys the answer, its entry says which layer shows first.
 * @param initialState - The state the specimen starts in; `closed` shows no layer.
 * @returns The state, the dispatcher, whether a modal layer holds the page back, the ref of "Cookie settings" and the
 * ref of the sample bar.
 *
 * @example
 * ```tsx
 * const consent = useConsent(CONFIG, initialState)
 * consent.dispatch({ type: 'reject' })
 * ```
 */
export function useConsent(
  config: ConsentConfig,
  initialState: SpecimenState,
): Consent {
  const key = storageKeyOf(config)
  const settingsRef = useRef<HTMLButtonElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const [state, dispatch] = useReducer(consentReducer, undefined, () =>
    initialConsentState(
      config.entry,
      readStoredSelection(sessionStorageOrNull(), key),
      initialState === 'open',
    ),
  )
  // Every answer the reader gives is kept in the tab, so that a reload finds it
  useEffect(() => {
    // Before an answer there is nothing to keep
    if (state.answer !== null) {
      writeStoredSelection(sessionStorageOrNull(), key, state.answer)
    }
  }, [state.answer, key])
  // The preference layer is always modal; the first layer is modal only for a variant that is a dialog
  const isBlocked =
    state.layer === 'preferences' ||
    (config.blocksPage && state.layer === 'first')
  return { state, dispatch, isBlocked, settingsRef, barRef }
}
