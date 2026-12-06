import type { ReactElement } from 'react'

/** The four-pointed star of a sparkle, drawn around the point 0, 0. */
const SPARKLE_PATH = 'M0-6 1.6-1.6 6 0 1.6 1.6 0 6-1.6 1.6-6 0-1.6-1.6Z'

/**
 * An open envelope with a sheet in it and two sparkles, drawn for this site in pinks. It is a picture over the dialog's
 * heading, so it is hidden from assistive technology and holds no words.
 *
 * The frosted newsletter dialog draws it above its title.
 *
 * @returns The picture.
 *
 * @example
 * ```tsx
 * <Envelope />
 * ```
 */
export function Envelope(): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className="h-24 w-30 shrink-0"
      viewBox="0 0 120 100"
    >
      <defs>
        <linearGradient id="envelope-back" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#f9a8d4" />
          <stop offset="1" stopColor="#ec4899" />
        </linearGradient>
        <linearGradient id="envelope-front" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#fbcfe8" />
          <stop offset="1" stopColor="#f472b6" />
        </linearGradient>
      </defs>
      <rect
        fill="url(#envelope-back)"
        height="56"
        rx="10"
        width="92"
        x="14"
        y="34"
      />
      <rect fill="#fff" height="46" rx="6" width="64" x="28" y="16" />
      <rect fill="#f9a8d4" height="5" rx="2.5" width="40" x="38" y="26" />
      <rect fill="#fbcfe8" height="5" rx="2.5" width="28" x="38" y="37" />
      <path
        d="M14 46 60 74l46-28v34a10 10 0 0 1-10 10H24a10 10 0 0 1-10-10Z"
        fill="url(#envelope-front)"
      />
      <path d={SPARKLE_PATH} fill="#fbcfe8" transform="translate(104 14)" />
      <path
        d={SPARKLE_PATH}
        fill="#fbcfe8"
        transform="translate(14 22) scale(.6)"
      />
    </svg>
  )
}
