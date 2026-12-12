import type { ReactElement, Ref } from 'react'

import { revealKeyboardFocus } from '../focus-reveal.ts'

import {
  FOOTER_ACTIONS_CLASS,
  FOOTER_CLASS,
  FRONT_CLASS,
  POLICY_LIST_CLASS,
  POLICY_SECTION_CLASS,
  POLICY_TITLE_CLASS,
  SAMPLE_ANSWER_CLASS,
  SAMPLE_BAR_CLASS,
  SAMPLE_BAR_LIFTED_CLASS,
  SHOP_BAR_CLASS,
  SHOP_HEADLINE_CLASS,
  SHOP_LEAD_CLASS,
  SHOP_NAME_CLASS,
  SHOP_PICTURE_CLASS,
  SHOP_TILE_CLASS,
  SHOP_TILES_CLASS,
} from './class-names.ts'
import { answerLineOf, everyAnswerLine, PURPOSES } from './consent-model.ts'
import type { Selection } from './consent-model.ts'
import { ConsentButton } from './ConsentButton.tsx'
import { POLICY_TARGET } from './PolicyRow.tsx'

/** The made-up products of the shop's front: a name and a price each. */
const PRODUCTS = [
  { name: 'Rye loaf', price: '4.20' },
  { name: 'Cardamom bun', price: '2.80' },
  { name: 'Seed crackers', price: '3.50' },
] as const

/** What {@link SampleBar} says. */
interface SampleBarProps {
  /** What the reader answered; `null` before any answer. */
  readonly answer: Selection | null
  /** What an answer costs in presses, in the variant's words. */
  readonly cost: string
  /** Whether a modal layer holds the page back: the bar then stands over the scrim, so that its words keep their colours. */
  readonly isLifted: boolean
  /** Where the bar is kept: a dialog of the notice measures its foot, to stand under it and leave its words clear. */
  readonly barRef: Ref<HTMLDivElement>
}

/**
 * The bar above the sample shop. It belongs to the specimen and not to the shop: it says in words what the notice has
 * kept (so that the answer is visible, and the tab that holds it is named) and what an answer costs in presses. The
 * first line is a live region, so that a screen reader says the answer when it is given. While a modal layer holds
 * the page back it stands over the scrim, and the dialog stands under its foot ({@link useDialogPlace}): the scrim dims
 * the shop, and the bar is not the shop.
 *
 * Every cookie specimen draws it above the shop.
 *
 * @param props - The answer, the cost line, whether a modal layer is open and where the bar is kept.
 * @returns The bar.
 *
 * @example
 * ```tsx
 * <SampleBar answer={null} barRef={consent.barRef} cost="Accept takes 1 press. Refuse takes 1: Reject." isLifted={false} />
 * ```
 */
export function SampleBar({
  answer,
  cost,
  isLifted,
  barRef,
}: SampleBarProps): ReactElement {
  const shown = answerLineOf(answer)
  return (
    <div
      className={
        isLifted
          ? `${SAMPLE_BAR_CLASS} ${SAMPLE_BAR_LIFTED_CLASS}`
          : SAMPLE_BAR_CLASS
      }
      ref={barRef}
    >
      <div className="grid">
        {/* One unseen copy of each line the answer can write: the line is as tall as the longest, so an answer moves nothing below it */}
        {everyAnswerLine().map((line) => (
          <span
            aria-hidden="true"
            className="invisible col-start-1 row-start-1 before:content-['Cookie_answer:_'] after:content-[attr(data-rest)]"
            data-rest={line.rest}
            key={line.answer}
          >
            <strong
              className={`${SAMPLE_ANSWER_CLASS} before:content-[attr(data-answer)]`}
              data-answer={line.answer}
            />
          </span>
        ))}
        <p className="col-start-1 row-start-1" role="status">
          Cookie answer:{' '}
          <strong className={SAMPLE_ANSWER_CLASS}>{shown.answer}</strong>
          {shown.rest}
        </p>
      </div>
      <p>{cost}</p>
    </div>
  )
}

/**
 * The front of a made-up bakery's web shop, which the notice covers: a name, a headline, one sentence and three
 * products. It is a picture of a page behind a notice, so it holds nothing that takes focus; it is at least a screen
 * tall, so that a notice docked to the foot of the window has the page to cover.
 *
 * Every cookie specimen draws it, so that the nine variants differ in the notice and in nothing else.
 *
 * @returns The shop's front.
 *
 * @example
 * ```tsx
 * <ShopFront />
 * ```
 */
export function ShopFront(): ReactElement {
  return (
    <div className={FRONT_CLASS}>
      <div aria-hidden="true" className={SHOP_BAR_CLASS}>
        <span className={SHOP_NAME_CLASS}>Pellwick Bakery</span>
        <span className="text-sm text-neutral-400">Bread · Buns · Boxes</span>
      </div>
      <h1 className={SHOP_HEADLINE_CLASS}>
        Bread baked at six, at your door by eight
      </h1>
      <p className={SHOP_LEAD_CLASS}>
        Order before midnight and the loaves come out of the oven the next
        morning.
      </p>
      <ul className={SHOP_TILES_CLASS}>
        {PRODUCTS.map((product) => (
          <li className={SHOP_TILE_CLASS} key={product.name}>
            <span aria-hidden="true" className={SHOP_PICTURE_CLASS} />
            <span className="font-medium text-neutral-50">{product.name}</span>
            <span>{product.price}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** What {@link ShopFooter} does. */
interface ShopFooterProps {
  /** What a press on "Cookie settings" does: it brings the variant's notice back. */
  readonly onOpenSettings: () => void
  /** Where the "Cookie settings" button is kept: the notice hands the focus to it when it is answered. */
  readonly settingsRef: Ref<HTMLButtonElement>
  /** Whether a layer of the notice shows, so that "Cookie settings" has nothing to bring back. */
  readonly isNoticeShown: boolean
}

/**
 * The foot of the sample shop: the sample cookie policy that every notice's link row leads to, and the "Cookie
 * settings" control that brings the notice back after an answer, because consent that cannot be taken back is no
 * consent. The policy lists each purpose with the made-up cookies it stores and how long each stays. While a layer of
 * the notice shows, "Cookie settings" has nothing to bring back and is idle: a notice docked at the window's foot lay
 * over it wherever a short window put it in its lower half, and a press on it did nothing.
 *
 * Every cookie specimen draws it above the notice.
 *
 * @param props - What a press on "Cookie settings" does, where its button is kept, and whether the notice shows.
 * @returns The footer.
 *
 * @example
 * ```tsx
 * <ShopFooter isNoticeShown={false} onOpenSettings={() => dispatch({ type: 'reopen' })} settingsRef={consent.settingsRef} />
 * ```
 */
export function ShopFooter({
  onOpenSettings,
  settingsRef,
  isNoticeShown,
}: ShopFooterProps): ReactElement {
  return (
    <footer className={FOOTER_CLASS}>
      <section
        aria-labelledby="cookie-policy-title"
        className={POLICY_SECTION_CLASS}
        id={POLICY_TARGET}
      >
        <h2 className={POLICY_TITLE_CLASS} id="cookie-policy-title">
          Cookie policy (sample)
        </h2>
        <ul className={POLICY_LIST_CLASS}>
          {PURPOSES.map((purpose) => (
            <li key={purpose.id}>
              <h3 className="font-medium text-neutral-100">{purpose.name}</h3>
              <p>
                {purpose.providers
                  .map((provider) => `${provider.name}, ${provider.lasts}`)
                  .join('; ')}
              </p>
            </li>
          ))}
        </ul>
      </section>
      <div className={FOOTER_ACTIONS_CLASS}>
        <ConsentButton
          buttonRef={settingsRef}
          className="min-w-40"
          isIdle={isNoticeShown}
          onClick={onOpenSettings}
          onFocus={(event) => {
            revealKeyboardFocus(event.currentTarget)
          }}
          tone="line"
        >
          Cookie settings
        </ConsentButton>
        <p>A made-up shop for this sample.</p>
      </div>
    </footer>
  )
}
