import type { ReactElement } from 'react'

import { CheckIcon } from '../shared/popup-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  MARKER_CLASS,
  SAMPLE_CARD_CHOSEN_CLASS,
  SAMPLE_CARD_CLASS,
  SAMPLE_CARD_FOCUS_CLASS,
  SAMPLE_CARD_HOVER_CLASS,
} from './style-class-names.ts'
import { styleOf } from './style-model.ts'
import { StyleCardFace } from './StyleCard.tsx'

/** The states of the picker that a reader reaches only by acting, each held still and named. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'rest',
    name: 'Card at rest',
    description:
      'A name tile, six swatches and two thumbnails of the same sample content, a page and a phone.',
    sample: (
      <div className={SAMPLE_CARD_CLASS}>
        <StyleCardFace style={styleOf('marsh-sage')} />
      </div>
    ),
  },
  {
    id: 'hover',
    name: 'Card under the pointer',
    description:
      'The card lifts to a lighter panel. The whole card is the target, not its name.',
    sample: (
      <div className={SAMPLE_CARD_HOVER_CLASS}>
        <StyleCardFace style={styleOf('orchard-warm')} />
      </div>
    ),
  },
  {
    id: 'focus',
    name: 'Card with the keyboard',
    description:
      'The white ring stands round the whole card. The arrow keys move between cards and choose as they go.',
    sample: (
      <div className={SAMPLE_CARD_FOCUS_CLASS}>
        <StyleCardFace style={styleOf('slate-mist')} />
      </div>
    ),
  },
  {
    id: 'selected',
    name: 'Card chosen',
    description:
      'A sky border, a tint and a drawn check at the corner, so that the choice is never colour alone.',
    sample: (
      <div className={SAMPLE_CARD_CHOSEN_CLASS}>
        <StyleCardFace style={styleOf('harbour-dusk')} />
        <span className={MARKER_CLASS}>
          <CheckIcon className="size-4" />
        </span>
      </div>
    ),
  },
]

/**
 * The key of the Choice cards specimen with a style picker: each state a reader reaches only by pointing, tabbing or
 * choosing, held still and named. Each sample is a picture, with nothing in it that takes focus.
 *
 * Drawn under the page by {@link StylePicker}.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <StylePickerKey />
 * ```
 */
export function StylePickerKey(): ReactElement {
  return (
    <StateKeyList
      intro="Each look a card takes, held still. The live cards in the dialog are the real thing."
      states={NAMED_STATES}
    />
  )
}
