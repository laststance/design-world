import type { ReactElement } from 'react'

/**
 * Draws a button pinned in one state the pointer or the keyboard gives it, for a state key. It is a picture of the
 * button, a `<span>`, so it holds nothing that takes focus.
 *
 * The state keys of the sign-in forms, the activity feed and the odometer draw their hover, focus and press samples with
 * it.
 *
 * @param props - The sample's id, which the end-to-end spec finds it by, the classes of the pinned look and the words on
 * the button.
 * @returns The sample button.
 *
 * @example
 * ```tsx
 * <PinnedButton id="hover" look={PINNED_BUTTON_CLASS.hover} words="Sign in" />
 * ```
 */
export function PinnedButton({
  id,
  look,
  words,
}: {
  readonly id: string
  readonly look: string
  readonly words: string
}): ReactElement {
  return (
    <span className={look} data-sample={id}>
      {words}
    </span>
  )
}
