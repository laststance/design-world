import type { ReactElement } from 'react'

/** What {@link CookieMark} draws. */
interface CookieMarkProps {
  /** The classes that size and colour the drawing; it takes the colour of the text round it. */
  readonly className: string
}

/**
 * A cookie with a bite out of it, drawn for these notices as a line drawing: a round body, the bite at the top right,
 * four chips and two crumbs. It is a picture, so it is hidden from assistive technology.
 *
 * The notices that open with a mark draw it small beside their title, and the illustrated card draws it large.
 *
 * @param props - The classes that size and colour it.
 * @returns The drawing.
 *
 * @example
 * ```tsx
 * <CookieMark className="size-6 text-sky-300" />
 * ```
 */
export function CookieMark({ className }: CookieMarkProps): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      focusable="false"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 48 48"
    >
      <path d="M31.83 6.69A19 19 0 1 0 41.31 16.17A7 7 0 0 1 31.83 6.69Z" />
      <circle cx="17" cy="19" r="2" />
      <circle cx="27" cy="29" r="2.2" />
      <circle cx="15" cy="31" r="1.6" />
      <circle cx="30" cy="20" r="1.4" />
      <circle cx="44" cy="5" fill="currentColor" r="1" stroke="none" />
      <circle cx="39.5" cy="3" fill="currentColor" r="0.8" stroke="none" />
    </svg>
  )
}
