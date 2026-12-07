import type { ReactElement } from 'react'

/** The six dots of a grip, as the column and row each one stands in. */
const GRIP_DOTS = ['a1', 'b1', 'a2', 'b2', 'a3', 'b3'] as const

/**
 * The six dots of a grip: decoration for the eye, hidden from assistive technology because the button's own name says
 * what it does. The real grip, the copy that follows a dragging pointer and the samples of the key draw it, so that
 * they cannot drift apart.
 *
 * @returns The dots.
 *
 * @example
 * ```tsx
 * <button aria-label="Reorder Send invoice" type="button"><GripDots /></button>
 * ```
 */
export function GripDots(): ReactElement {
  return (
    <span aria-hidden="true" className="grid grid-cols-2 gap-1">
      {GRIP_DOTS.map((dot) => (
        <span className="size-1 rounded-full bg-current" key={dot} />
      ))}
    </span>
  )
}
