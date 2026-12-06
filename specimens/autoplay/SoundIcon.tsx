import type { ReactElement } from 'react'

/** What {@link SoundIcon} draws. */
interface SoundIconProps {
  /** Whether sound is on: the speaker gets two waves when it is, and a cross when it is not. */
  readonly isOn: boolean
}

/**
 * The picture of the Sound control's state: a speaker, with waves while sound is on and a cross while it is off. The
 * control's name stays "Sound" and `aria-pressed` carries the state for assistive technology, so this picture is
 * decoration for the eyes and hidden from them; it makes the state a shape and not a colour alone.
 *
 * The Sound control of the autoplay specimen draws it, and a press on that control is what changes it.
 *
 * @param props - Whether sound is on.
 * @returns The icon, 16 px square, in the current text colour.
 *
 * @example
 * ```tsx
 * <SoundIcon isOn={false} />
 * ```
 */
export function SoundIcon({ isOn }: SoundIconProps): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className="size-4 shrink-0"
      fill="none"
      focusable="false"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2.25}
      viewBox="0 0 24 24"
    >
      <path d="M4 9.5v5h3.5l4.5 4v-13l-4.5 4z" />
      {/* Waves for sound that plays, a cross for sound that is off */}
      {isOn ? (
        <path d="M15.5 9a4 4 0 0 1 0 6M18.5 6a8 8 0 0 1 0 12" />
      ) : (
        <path d="M16 9.5l5 5M21 9.5l-5 5" />
      )}
    </svg>
  )
}
