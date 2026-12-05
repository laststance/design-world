import type { ReactElement } from 'react'

import { BUTTON_BASE_CLASS, BUTTON_CLASS } from './class-names.ts'

/**
 * The keyframe of the button's entrance, written into the page once: it fades in and rises 8 px into place. Only a
 * class behind `motion-safe:` names it, so a reader who asked for reduced motion sees the button appear at once.
 */
export const ENTRANCE_KEYFRAMES = `
@keyframes back-to-top-in {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}
`

/**
 * An arrow that points up: the glyph of the button. It is a picture, hidden from assistive technology; the button's own
 * name says what it does.
 *
 * @returns The icon.
 *
 * @example
 * ```tsx
 * <ArrowUpIcon />
 * ```
 */
export function ArrowUpIcon(): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className="size-5"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      <path d="M12 19V5" />
      <path d="m5 12 7-7 7 7" />
    </svg>
  )
}

/**
 * The button that goes back to the top: a round button in the corner of the frame with an arrow, named "Back to top".
 * It is on the page only while it is shown, so that Tab never lands on a button nobody can see.
 *
 * The article specimen draws it once the box has been scrolled one screen.
 *
 * @param props - What to do when it is pressed.
 * @returns The button.
 *
 * @example
 * ```tsx
 * <BackToTopButton onPress={goToTop} />
 * ```
 */
export function BackToTopButton({
  onPress,
}: {
  readonly onPress: () => void
}): ReactElement {
  return (
    <button
      aria-label="Back to top"
      className={`${BUTTON_BASE_CLASS} ${BUTTON_CLASS}`}
      data-back-to-top-button=""
      onClick={onPress}
      type="button"
    >
      <ArrowUpIcon />
    </button>
  )
}
