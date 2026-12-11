import type { ReactElement } from 'react'

/** What {@link SavingIcon} takes. */
interface SavingIconProps {
  /** Whether the ring is held still, as a state key's sample is: it runs no animation; it turns by default. */
  readonly isStill?: boolean
}

/**
 * A ring with a gap that turns in Save while a kept change is on its way, drawn at the check's own stroke and size, so
 * that the mark that stands where the check stood neither swells nor darkens beside the check and the cross (#688: the
 * forms' spinner, at a stroke of 3 on a ring as wide as its box, did both). Under reduced motion it stays still: the
 * status line's words carry the state. It is hidden from assistive technology, because Save says its name in words.
 *
 * The edit view of {@link InlineEditRow} draws it in Save while a save runs, and the state key's Saving sample draws it
 * held still.
 *
 * @param props - Whether to hold the ring still.
 * @returns The icon.
 *
 * @example
 * ```tsx
 * <SavingIcon />
 * ```
 */
export function SavingIcon({ isStill = false }: SavingIconProps): ReactElement {
  return (
    <svg
      aria-hidden="true"
      // A sample held still in a key never turns; the live ring turns for a reader who welcomes motion
      className={isStill ? 'size-4' : 'size-4 motion-safe:animate-spin'}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      <path d="M12 5a7 7 0 1 0 7 7" />
    </svg>
  )
}
