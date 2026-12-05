import type { ReactElement } from 'react'

/** The drawings the menu bar extra layouts use. */
export type GlyphName =
  'steps' | 'log' | 'settings' | 'more' | 'stop' | 'clear' | 'pause' | 'dot'

/** What {@link Glyph} draws. */
interface GlyphProps {
  /** Which drawing. */
  readonly name: GlyphName
}

/**
 * Draws one small icon of the menu bar extra layouts: a 20 px drawing that takes the colour of its text and is hidden
 * from assistive technology, since every control that holds one is named in words.
 *
 * @param props - The drawing's name.
 * @returns The icon.
 *
 * @example
 * ```tsx
 * <Glyph name="stop" />
 * ```
 */
export function Glyph({ name }: GlyphProps): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className="size-5 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      viewBox="0 0 20 20"
    >
      {name === 'steps' ? <path d="M4 5h12M4 10h12M4 15h8" /> : null}
      {name === 'log' ? (
        <>
          <rect height="12" rx="2" width="14" x="3" y="4" />
          <path d="M6 8h8M6 12h5" />
        </>
      ) : null}
      {name === 'settings' ? (
        <>
          <path d="M3 6h14M3 14h14" />
          <circle cx="7" cy="6" fill="currentColor" r="2" />
          <circle cx="13" cy="14" fill="currentColor" r="2" />
        </>
      ) : null}
      {name === 'more' ? (
        <>
          <circle cx="4" cy="10" fill="currentColor" r="1.5" stroke="none" />
          <circle cx="10" cy="10" fill="currentColor" r="1.5" stroke="none" />
          <circle cx="16" cy="10" fill="currentColor" r="1.5" stroke="none" />
        </>
      ) : null}
      {name === 'stop' ? (
        <rect
          fill="currentColor"
          height="8"
          rx="1.5"
          stroke="none"
          width="8"
          x="6"
          y="6"
        />
      ) : null}
      {name === 'clear' ? (
        <path d="M8 4 4 8l4 4M4 8h7a4 4 0 0 1 0 8H9" />
      ) : null}
      {name === 'pause' ? <path d="M7 5v10M13 5v10" /> : null}
      {name === 'dot' ? (
        <circle cx="10" cy="10" fill="currentColor" r="3" stroke="none" />
      ) : null}
    </svg>
  )
}
