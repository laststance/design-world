import type { ActionDispatch, ReactElement } from 'react'

import { isKeyboardFocus } from '../shared/pointer-kind.ts'
import {
  CONTROL_BASE_CLASS,
  CONTROL_CLASS,
} from '../shared/transport-class-names.ts'

import {
  CARD_BASE_CLASS,
  CARD_META_CLASS,
  CARD_STATE_CLASS,
  CARD_TITLE_CLASS,
  CARD_TITLE_MARK_CLASS,
  DETAILS_CLASS,
} from './class-names.ts'
import type { CardState, InteractionAction } from './hover-model.ts'

/** The made-up trails the cards describe. */
export interface Trail {
  /** The trail's name. */
  readonly name: string
  /** The line of facts under the name. */
  readonly meta: string
  /** The details a hover would reveal. */
  readonly details: string
}

/** What {@link CardBody} draws. */
interface CardBodyProps {
  /** The trail to describe. */
  readonly trail: Trail
  /** The state the card is in, which decides how the title is marked. */
  readonly state: CardState
  /** Whether the details are on show. */
  readonly isDetailShown: boolean
  /** Whether the body is on a sample of the state key, which is a picture and holds no heading. */
  readonly isSample?: boolean
}

/**
 * The words of a card: the title, the line of facts and the details. The live card and every sample of the state key
 * draw it, so the key shows the real look. The details stay in the text for a screen reader whether or not they are on show.
 *
 * @param props - The trail, the state, whether the details show and whether it is a sample.
 * @returns The three blocks.
 *
 * @example
 * ```tsx
 * <CardBody isDetailShown state="hover" trail={HERON_TRAIL} />
 * ```
 */
export function CardBody({
  trail,
  state,
  isDetailShown,
  isSample = false,
}: CardBodyProps): ReactElement {
  const titleClass = `${CARD_TITLE_CLASS} ${CARD_TITLE_MARK_CLASS[state]}`
  return (
    <>
      <div className="flex flex-col gap-1">
        {/* A live card's title is a heading; a sample is a picture and has none */}
        {isSample ? (
          <p className={titleClass}>{trail.name}</p>
        ) : (
          <h3 className={titleClass}>{trail.name}</h3>
        )}
        <p className={CARD_META_CLASS}>{trail.meta}</p>
      </div>
      <p
        className={DETAILS_CLASS}
        data-details=""
        data-shown={isDetailShown ? 'true' : 'false'}
      >
        {trail.details}
      </p>
    </>
  )
}

/** What {@link TrailCard} draws. */
interface TrailCardProps {
  /** The trail to describe. */
  readonly trail: Trail
  /** The state the card is in now, from the model. */
  readonly state: CardState
  /** Whether the details are on show now, from the model. */
  readonly isDetailShown: boolean
  /** Whether the card is disabled: it has no press to give and does not answer hover. */
  readonly isDisabled?: boolean
  /** Sends what the pointer and the keyboard do to the model; a disabled card needs none. */
  readonly dispatch?: ActionDispatch<[action: InteractionAction]>
  /** Called when the card's button is pressed and released. */
  readonly onOpen?: () => void
}

/**
 * A trail's card: its title, facts and details, with one button, "Open trail". The card tells the model when a
 * mouse or a pen rests on it, when a press is down on it and when the keyboard puts the focus inside it, and draws
 * the state the model names. A disabled card answers nothing.
 *
 * The Hover specimen draws two: the live one and a disabled one.
 *
 * @param props - The trail, its state, whether the details show, and how to tell the model.
 * @returns The card.
 *
 * @example
 * ```tsx
 * <TrailCard dispatch={dispatch} isDetailShown={false} state="rest" trail={HERON_TRAIL} />
 * ```
 */
export function TrailCard({
  trail,
  state,
  isDetailShown,
  isDisabled = false,
  dispatch,
  onOpen,
}: TrailCardProps): ReactElement {
  return (
    <article
      className={`${CARD_BASE_CLASS} ${CARD_STATE_CLASS[state]}`}
      data-card-state={state}
      data-trail={trail.name}
      onBlur={(event) => {
        // Only focus that leaves the card ends the state
        if (!event.currentTarget.contains(event.relatedTarget)) {
          dispatch?.({ type: 'focus-out' })
        }
      }}
      onFocus={(event) => {
        // A mouse press focuses a button too and draws no ring: only the keyboard's arrival counts
        dispatch?.({
          type: 'focus-in',
          isKeyboard: isKeyboardFocus(event.target),
        })
      }}
      onPointerCancel={() => {
        dispatch?.({ type: 'press-end' })
      }}
      onPointerDown={() => {
        dispatch?.({ type: 'press-start' })
      }}
      onPointerEnter={(event) => {
        dispatch?.({ type: 'pointer-over', pointerType: event.pointerType })
      }}
      onPointerLeave={() => {
        dispatch?.({ type: 'pointer-out' })
      }}
      onPointerUp={() => {
        dispatch?.({ type: 'press-end' })
      }}
    >
      <CardBody isDetailShown={isDetailShown} state={state} trail={trail} />
      <button
        className={`${CONTROL_BASE_CLASS} ${CONTROL_CLASS} w-fit`}
        data-disabled={isDisabled ? '' : undefined}
        disabled={isDisabled}
        onClick={onOpen}
        onKeyDown={(event) => {
          // Space and Enter press a button down; the key coming up releases it
          if (event.key === ' ' || event.key === 'Enter') {
            dispatch?.({ type: 'press-start' })
          }
        }}
        onKeyUp={() => {
          dispatch?.({ type: 'press-end' })
        }}
        type="button"
      >
        {isDisabled ? 'Trail closed' : 'Open trail'}
      </button>
    </article>
  )
}
