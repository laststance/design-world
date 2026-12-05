import type { ReactElement } from 'react'

import { DOT_CLASS, DOTS_LAYOUT_CLASS } from './class-names.ts'
import type { DotsOrientation } from './documents-model.ts'

/** The three dots, as the order they are drawn in. */
const DOT_KEYS = ['first', 'second', 'third'] as const

/** What {@link DotsIcon} draws. */
interface DotsIconProps {
  /** Whether the dots lie side by side or stand one above the other. */
  readonly orientation: DotsOrientation
}

/**
 * The three dots: three small circles in a line. It is decoration for the eye: the button that holds it carries the
 * name ("More actions for ...") and the real button, the open one and every sample of the state key draw the same icon.
 *
 * @param props - Whether the dots lie flat or stand up.
 * @returns The icon.
 *
 * @example
 * ```tsx
 * <DotsIcon orientation="vertical" />
 * ```
 */
export function DotsIcon({ orientation }: DotsIconProps): ReactElement {
  return (
    <span aria-hidden="true" className={DOTS_LAYOUT_CLASS[orientation]}>
      {DOT_KEYS.map((dot) => (
        <span className={DOT_CLASS} key={dot} />
      ))}
    </span>
  )
}
