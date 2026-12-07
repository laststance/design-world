import type { ReactElement } from 'react'

import { POLICY_ROW_DARK_CLASS, POLICY_ROW_LIGHT_CLASS } from './class-names.ts'

/** What {@link PolicyRow} draws. */
interface PolicyRowProps {
  /** Whether the notice's surface is dark or light: the link takes the colours that read on it. */
  readonly surface: 'dark' | 'light'
  /** The words of the link; the cookie policy by default. */
  readonly children?: string
}

/** The words of the link when a notice names none. */
const DEFAULT_WORDS = 'Read the cookie policy'

/** The sample policy the link leads to: a section of the shop's own footer. */
export const POLICY_TARGET = 'cookie-policy'

/**
 * The link of a notice to the full policy, on a row of its own. A link inside a sentence is a target of a few
 * characters that a finger misses, so the sentence is left clean and the link stands under it as a row as wide as the
 * notice and 40px high (44px on a touch screen).
 *
 * Every notice draws it; it leads to the sample policy at the foot of the shop's page, so that the link goes somewhere.
 *
 * @param props - The surface and, optionally, the words.
 * @returns The link row.
 *
 * @example
 * ```tsx
 * <PolicyRow surface="dark" />
 * ```
 */
export function PolicyRow({
  surface,
  children = DEFAULT_WORDS,
}: PolicyRowProps): ReactElement {
  return (
    <a
      className={
        surface === 'dark' ? POLICY_ROW_DARK_CLASS : POLICY_ROW_LIGHT_CLASS
      }
      data-scrolls-by-design="the link takes the reader to the sample policy at the foot of the shop page"
      href={`#${POLICY_TARGET}`}
    >
      {children}
      <svg
        aria-hidden="true"
        className="size-4 shrink-0 no-underline"
        fill="none"
        focusable="false"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
        viewBox="0 0 16 16"
      >
        <path d="M3 8h9M8.5 4l4 4-4 4" />
      </svg>
    </a>
  )
}
