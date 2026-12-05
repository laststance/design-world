import type { ReactElement } from 'react'

import { DOT_CLASS, DOT_GRID_CLASS } from './class-names.ts'

/** The nine dots, as the row and column each one stands in. */
const DOTS = [
  'r1c1',
  'r1c2',
  'r1c3',
  'r2c1',
  'r2c2',
  'r2c3',
  'r3c1',
  'r3c2',
  'r3c3',
] as const

/**
 * The nine dots of the Apps button: three rows of three small circles. It is decoration for the eye: the button that
 * holds it carries the name ("Apps"), and the real button and every sample of the state key draw the same icon.
 *
 * @returns The icon.
 *
 * @example
 * ```tsx
 * <WaffleDots />
 * ```
 */
export function WaffleDots(): ReactElement {
  return (
    <span aria-hidden="true" className={DOT_GRID_CLASS}>
      {DOTS.map((dot) => (
        <span className={DOT_CLASS} key={dot} />
      ))}
    </span>
  )
}
