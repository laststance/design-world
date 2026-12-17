import { Button } from '@base-ui/react/button'
import { useReducer, useState } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { ErrorIcon } from '../shared/form-icons.tsx'
import { CheckIcon } from '../shared/popup-icons.tsx'
import { RadioRow } from '../shared/RadioRow.tsx'
import { usePendingTask } from '../shared/use-pending-task.ts'

import { MODE_WORDS, otherMode, RESTING_LINE } from './one-card-model.ts'
import type { CardMode } from './one-card-model.ts'
import { OneCardKey } from './OneCardKey.tsx'
import {
  INITIAL_PROVIDER_STATE,
  PROVIDER_DELAY_MS,
  providerLine,
  providerReducer,
} from './provider-model.ts'
import { ProviderButton } from './ProviderButton.tsx'
import {
  CARD_BODY_CLASS,
  CARD_CLASS,
  CARD_ERROR_MARK_CLASS,
  CARD_FOOTER_CLASS,
  CARD_LEAD_CLASS,
  CARD_LINE_CLASS,
  CARD_TITLE_CLASS,
  CONTROLS_CLASS,
  FOOTER_BUTTON_CLASS,
  LIGHT_PROVIDER_CLASS,
  STAGE_CLASS,
} from './social-class-names.ts'

/** The two answers the provider can give, as the radio row offers them. */
const ANSWER_CHOICES = [
  { value: 'agrees', label: 'Agrees' },
  { value: 'refuses', label: 'Refuses' },
] as const

/**
 * Social login, One card, sign in or sign up: a made-up notebook product's card with one wide provider button. The
 * footer strip switches the card between signing in and signing up, and only the heading, the sentence under it and
 * the footer's words change: the card keeps its size, so nothing jumps. A press on the provider button turns its mark
 * into a ring and dims its label with the same words, and a live line says what is being waited for. The provider
 * agrees or refuses, as a control chooses. Nothing is sent.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `social-login--one-card-two-modes`. The state a specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The page with the card, the control that picks the provider's answer and the key of states.
 *
 * @example
 * ```tsx
 * <OneCard />
 * ```
 */
export default function OneCard(): ReactElement {
  const [mode, setMode] = useState<CardMode>('sign-in')
  const [provider, dispatch] = useReducer(
    providerReducer,
    INITIAL_PROVIDER_STATE,
  )
  const words = MODE_WORDS[mode]
  const isLoading = provider.phase === 'loading'
  // The hand-off ends by itself, once, and a late end after a switch cannot reach a phase it does not belong to
  usePendingTask(
    isLoading,
    () => {
      dispatch({ type: 'finish' })
    },
    PROVIDER_DELAY_MS,
  )
  return (
    <AppScreen>
      <div className={STAGE_CLASS}>
        <section aria-labelledby="card-title" className={CARD_CLASS}>
          <div className={CARD_BODY_CLASS}>
            <h1 className={CARD_TITLE_CLASS} id="card-title">
              {words.title}
            </h1>
            <p className={CARD_LEAD_CLASS}>{words.lead}</p>
            <ProviderButton
              className={LIGHT_PROVIDER_CLASS}
              isBlocked={isLoading}
              isLoading={isLoading}
              isStart
              label="Continue with Chertwhorl"
              onPress={() => {
                dispatch({ type: 'press', provider: 'chertwhorl' })
              }}
              provider="chertwhorl"
            />
            <p className={CARD_LINE_CLASS} role="status">
              {/* A refusal has a cross and a hand-off that went through has a tick, so that no state is told by colour alone */}
              {provider.phase === 'refused' ? (
                <ErrorIcon className={CARD_ERROR_MARK_CLASS} />
              ) : null}
              {provider.phase === 'handedOff' ? (
                <CheckIcon className="mt-0.5 size-4 shrink-0 text-emerald-700" />
              ) : null}
              {/* At rest the line says what a press will do, in the room the press's sentences keep */}
              <span>
                {provider.phase === 'idle'
                  ? RESTING_LINE
                  : providerLine(provider)}
              </span>
            </p>
          </div>
          <div className={CARD_FOOTER_CLASS}>
            <span>{words.ask}</span>
            <Button
              className={FOOTER_BUTTON_CLASS}
              disabled={isLoading}
              focusableWhenDisabled
              onClick={() => {
                setMode(otherMode(mode))
                // A new mode starts from rest: the last answer belongs to the other card
                dispatch({ type: 'reset' })
              }}
            >
              {words.switchTo}
            </Button>
          </div>
        </section>
        <div className={CONTROLS_CLASS}>
          <RadioRow
            choices={ANSWER_CHOICES}
            label="Provider"
            onChange={(value) => {
              dispatch({ type: 'outcome', willRefuse: value === 'refuses' })
            }}
            value={provider.willRefuse ? 'refuses' : 'agrees'}
          />
        </div>
        <OneCardKey />
      </div>
    </AppScreen>
  )
}
