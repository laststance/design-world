import { memo } from 'react'
import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import { MODE_WORDS } from './one-card-model.ts'
import type { CardMode } from './one-card-model.ts'
import { ProviderSample } from './ProviderSample.tsx'
import {
  CARD_LEAD_CLASS,
  CARD_TITLE_CLASS,
  PINNED_LIGHT_PROVIDER_CLASS,
  SAMPLE_CARD_CLASS,
  SAMPLE_FOOTER_CLASS,
  SAMPLE_LIGHT_REFUSAL_CLASS,
  SAMPLE_LIGHT_SURFACE_CLASS,
  SAMPLE_LINK_CLASS,
} from './social-class-names.ts'

/** What {@link ModeSample} draws. */
interface ModeSampleProps {
  /** The mode the sample shows. */
  readonly mode: CardMode
}

/**
 * The card's own words in one mode, held still: heading, sentence and footer. It is a picture, so it holds nothing
 * that takes focus.
 *
 * @param props - The mode.
 * @returns The sample.
 *
 * @example
 * ```tsx
 * <ModeSample mode="sign-up" />
 * ```
 */
function ModeSample({ mode }: ModeSampleProps): ReactElement {
  const words = MODE_WORDS[mode]
  return (
    <div className={SAMPLE_CARD_CLASS}>
      <div className="px-4 pt-4 pb-3">
        <p className={CARD_TITLE_CLASS}>{words.title}</p>
        <p className={CARD_LEAD_CLASS}>{words.lead}</p>
      </div>
      <p className={SAMPLE_FOOTER_CLASS}>
        <span>{words.ask}</span>
        <span className={SAMPLE_LINK_CLASS}>{words.switchTo}</span>
      </p>
    </div>
  )
}

/** The states of the card, in the order a reader meets them. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'sign-in',
    name: 'Sign in',
    description:
      'The card of a returning person. Its footer offers Sign up, and nothing else on the card is special to this mode.',
    sample: <ModeSample mode="sign-in" />,
  },
  {
    id: 'sign-up',
    name: 'Sign up',
    description:
      'Only the heading, the sentence and the footer change. The button, the line under it and the card keep their size, so the card does not jump.',
    sample: <ModeSample mode="sign-up" />,
  },
  {
    id: 'hover',
    name: 'Hover',
    description: 'Under a pointer the button takes a light grey face.',
    sample: (
      <ProviderSample
        refusalLine={SAMPLE_LIGHT_REFUSAL_CLASS}
        surface={SAMPLE_LIGHT_SURFACE_CLASS}
        look={PINNED_LIGHT_PROVIDER_CLASS.hover}
      />
    ),
  },
  {
    id: 'focus',
    name: 'Focus',
    description: 'A ring stands off the button for the keyboard.',
    sample: (
      <ProviderSample
        refusalLine={SAMPLE_LIGHT_REFUSAL_CLASS}
        surface={SAMPLE_LIGHT_SURFACE_CLASS}
        look={PINNED_LIGHT_PROVIDER_CLASS.focus}
      />
    ),
  },
  {
    id: 'press',
    name: 'Press',
    description: 'The button darkens and its words give a little while held.',
    sample: (
      <ProviderSample
        refusalLine={SAMPLE_LIGHT_REFUSAL_CLASS}
        surface={SAMPLE_LIGHT_SURFACE_CLASS}
        look={PINNED_LIGHT_PROVIDER_CLASS.press}
      />
    ),
  },
  {
    id: 'loading',
    name: 'Loading',
    description:
      'The mark gives way to a ring and the label dims, with the same words. The button takes no press, and a line says what is waited for.',
    sample: (
      <ProviderSample
        refusalLine={SAMPLE_LIGHT_REFUSAL_CLASS}
        surface={SAMPLE_LIGHT_SURFACE_CLASS}
        isLoading
        look={PINNED_LIGHT_PROVIDER_CLASS.loading}
      />
    ),
  },
  {
    id: 'refused',
    name: 'Refused',
    description:
      'The provider said no. The button is lit again, and the line says in words that nothing was created, with a cross.',
    sample: (
      <ProviderSample
        refusalLine={SAMPLE_LIGHT_REFUSAL_CLASS}
        surface={SAMPLE_LIGHT_SURFACE_CLASS}
        look={PINNED_LIGHT_PROVIDER_CLASS.rest}
        refusal="Quillon did not confirm who you are. Nothing was created. Try again, or use another way."
      />
    ),
  },
]

/**
 * The key of the card's states, held still and named. The live card above is the real thing; this is the page naming
 * what each look is.
 *
 * The specimen draws it under the control that picks the provider's answer. It never changes, so it is memoised.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <OneCardKey />
 * ```
 */
export const OneCardKey = memo(function OneCardKey(): ReactElement {
  return (
    <StateKeyList
      intro="Every look of the card, held still and named. Press the footer to switch modes, press the button to watch the hand-off, and choose Refuses first to see the last state."
      layout="stacked"
      states={NAMED_STATES}
    />
  )
})
