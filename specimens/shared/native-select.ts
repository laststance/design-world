import type { CSSProperties } from 'react'

/**
 * The classes that take the browser's own drawing off a native `<select>`, so that the box is as tall and as wide as its
 * classes say in every engine: Firefox and WebKit keep a select at its own height unless `appearance` is none. The
 * arrow is then drawn by {@link NATIVE_SELECT_ARROW_STYLE}.
 *
 * The bulk-selection list's shelf filter and the filters' selects add it to their own classes.
 */
export const NATIVE_SELECT_CLASS = 'appearance-none'

/** The drawing of a select's arrow once the browser's own is off: a small chevron at the right, and room for it. */
export const NATIVE_SELECT_ARROW_STYLE: CSSProperties = {
  backgroundImage:
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23d4d4d4' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",
  backgroundRepeat: 'no-repeat',
  backgroundPosition: 'right 0.625rem center',
  backgroundSize: '0.75rem',
  paddingRight: '2rem',
}
