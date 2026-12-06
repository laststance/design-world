import type { ReactElement } from 'react'

import { SWATCHES_CLASS, SWATCH_CLASS } from './palette-class-names.ts'

/** What {@link Swatches} draws. */
interface SwatchesProps {
  /** The colours, as CSS colours. */
  readonly colours: readonly string[]
}

/**
 * Draws a row of small colour squares: the ramp a menu row previews, or the one beside the palette button. It is
 * decoration, hidden from assistive technology, because the row's name carries the meaning.
 *
 * The menu's rows, the palette button and the key draw it.
 *
 * @param props - The colours.
 * @returns The swatches.
 *
 * @example
 * ```tsx
 * <Swatches colours={['hsl(212 55% 48%)', 'hsl(212 55% 86%)']} />
 * ```
 */
export function Swatches({ colours }: SwatchesProps): ReactElement {
  return (
    <span aria-hidden="true" className={SWATCHES_CLASS}>
      {colours.map((colour) => (
        <span
          className={SWATCH_CLASS}
          key={colour}
          style={{ backgroundColor: colour }}
        />
      ))}
    </span>
  )
}
