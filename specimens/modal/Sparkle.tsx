import type { ReactElement } from 'react'

/**
 * A large four-pointed sparkle with a small one beside it, outlined, drawn for this site. It marks a card that the
 * application raised by itself; it is hidden from assistive technology, since the card's words say it.
 *
 * The suggestion card draws it before its question.
 *
 * @returns The picture.
 *
 * @example
 * ```tsx
 * <Sparkle />
 * ```
 */
export function Sparkle(): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className="mt-0.5 size-7 shrink-0 text-sky-200"
      fill="none"
      stroke="currentColor"
      strokeLinejoin="round"
      strokeWidth="1.75"
      viewBox="0 0 28 28"
    >
      <path d="M11 4c.8 5.4 2.6 7.2 8 8-5.4.8-7.2 2.6-8 8-.8-5.4-2.6-7.2-8-8 5.4-.8 7.2-2.6 8-8Z" />
      <path d="M21 17c.4 2.7 1.3 3.6 4 4-2.7.4-3.6 1.3-4 4-.4-2.7-1.3-3.6-4-4 2.7-.4 3.6-1.3 4-4Z" />
    </svg>
  )
}
