import type { ReactElement } from 'react'

import type { GlyphName } from './badge-model.ts'

/** The picture a badge draws: one of its own glyphs, or the question mark of a hidden badge. */
type GlyphKind = GlyphName | 'mystery'

/** What {@link BadgeGlyph} draws. */
interface BadgeGlyphProps {
  /** The picture to draw. */
  readonly glyph: GlyphKind
  /** Whether a small padlock sits on the badge's corner, which says the badge is still locked. */
  readonly isLockShown: boolean
  /** The width and height in px: 56 on a card, smaller on a sample. */
  readonly size?: number
}

/**
 * The shapes inside the medal ring, one for each glyph. They are made for this site: footprints, a pen, two circles
 * and a star, drawn in the colour of the text around them.
 *
 * @param props - The glyph to draw.
 * @param props.glyph - The glyph's name.
 * @returns The shape's SVG elements.
 */
function GlyphShape({ glyph }: { readonly glyph: GlyphKind }): ReactElement {
  // Each glyph is a few plain shapes in the medal's 48 by 48 box
  switch (glyph) {
    case 'boots':
      return (
        <g fill="currentColor">
          <ellipse cx="19" cy="27" rx="4" ry="7" />
          <ellipse cx="30" cy="21" rx="4" ry="7" />
        </g>
      )
    case 'pen':
      return (
        <path
          d="M17 33 L31 19 L35 23 L21 37 L16 38 Z"
          fill="currentColor"
          stroke="currentColor"
          strokeLinejoin="round"
          strokeWidth="1.5"
        />
      )
    case 'pair':
      return (
        <g fill="none" stroke="currentColor" strokeWidth="3">
          <circle cx="19" cy="24" r="7" />
          <circle cx="29" cy="24" r="7" />
        </g>
      )
    case 'star':
      return (
        <path
          d="M24 12 L27.4 20.2 L36 20.8 L29.4 26.4 L31.6 35 L24 30.2 L16.4 35 L18.6 26.4 L12 20.8 L20.6 20.2 Z"
          fill="currentColor"
        />
      )
    case 'mystery':
      return (
        <text
          fill="currentColor"
          fontSize="26"
          fontWeight="700"
          textAnchor="middle"
          x="24"
          y="33"
        >
          ?
        </text>
      )
  }
}

/**
 * A badge's picture: a medal ring around one made-up shape, with a padlock on its corner while the badge is locked. It is
 * decoration (the badge's words say its name and status), so it is hidden from assistive technology.
 *
 * {@link BadgeFace} draws it on every card and every sample of the state key.
 *
 * @param props - The glyph, whether to show the padlock, and the size.
 * @returns The SVG.
 *
 * @example
 * ```tsx
 * <BadgeGlyph glyph="boots" isLockShown />
 * ```
 */
export function BadgeGlyph({
  glyph,
  isLockShown,
  size = 56,
}: BadgeGlyphProps): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className="shrink-0"
      height={size}
      viewBox="0 0 48 48"
      width={size}
    >
      <circle
        cx="24"
        cy="24"
        fill="currentColor"
        fillOpacity="0.14"
        r="21"
        stroke="currentColor"
        strokeWidth="3"
      />
      <GlyphShape glyph={glyph} />
      {/* The padlock: a body and a shackle, in the corner */}
      {isLockShown ? (
        <g>
          <rect fill="#171717" height="13" rx="2" width="15" x="29" y="31" />
          <rect
            fill="currentColor"
            height="9"
            rx="1.5"
            width="11"
            x="31"
            y="35"
          />
          <path
            d="M33 35 V33 A3 3 0 0 1 39 33 V35"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          />
        </g>
      ) : null}
    </svg>
  )
}
