import { Radio } from '@base-ui/react/radio'
import type { ReactElement } from 'react'

import { CheckIcon } from '../shared/popup-icons.tsx'

import {
  CARD_CLASS,
  CARD_INFO_CLASS,
  MARKER_CLASS,
  NAME_CLASS,
  NAME_TILE_CLASS,
  SWATCHES_CLASS,
  SWATCH_CLASS,
  THUMBS_CLASS,
  VARIANT_CLASS,
} from './style-class-names.ts'
import { swatchesOf } from './style-model.ts'
import type { StyleOption } from './style-model.ts'
import { PhoneThumb, WideThumb } from './StyleThumbs.tsx'

/** What {@link StyleCard} draws. */
interface StyleCardProps {
  /** The style the card stands for. */
  readonly style: StyleOption
}

/**
 * One card of the picker: a Base UI radio whose whole face is the target. It shows the style's name tile, its palette as
 * six round swatches and two thumbnails of the same sample content, a page and a phone, so that the reader compares looks
 * and not names. The chosen card has a border, a tint and a drawn check, and its name for assistive technology is the
 * style's name and palette word, since the swatches and thumbnails are decoration.
 *
 * {@link StylePicker} puts one for each style in the dialog's grid.
 *
 * @param props - The style.
 * @returns The card.
 *
 * @example
 * ```tsx
 * <StyleCard style={styleOf('harbour-day')} />
 * ```
 */
export function StyleCard({ style }: StyleCardProps): ReactElement {
  return (
    <Radio.Root className={CARD_CLASS} value={style.id}>
      <span className={CARD_INFO_CLASS}>
        <span className={NAME_TILE_CLASS}>
          <span className={NAME_CLASS}>{style.name}</span>
          <span className={VARIANT_CLASS}>{style.variant}</span>
        </span>
        <span aria-hidden="true" className={SWATCHES_CLASS}>
          {swatchesOf(style).map((colour) => (
            <span
              className={SWATCH_CLASS}
              key={colour}
              style={{ backgroundColor: colour }}
            />
          ))}
        </span>
      </span>
      <span className={THUMBS_CLASS}>
        <WideThumb colours={style.colours} />
        <PhoneThumb colours={style.colours} />
      </span>
      <Radio.Indicator
        className={MARKER_CLASS}
        render={(props) => (
          <span {...props}>
            <CheckIcon className="size-4" />
          </span>
        )}
      />
    </Radio.Root>
  )
}
