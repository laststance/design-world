import type { ReactElement } from 'react'

/** The icons of the controls that start, stop and step through text that moves by itself. */
export type TransportIconName =
  'pause' | 'play' | 'previous' | 'next' | 'replay' | 'skip-to-end' | 'decode'

/** The drawing of each icon on a 24 by 24 grid, in the current text colour. */
const ICON_PATHS: Readonly<Record<TransportIconName, ReactElement>> = {
  pause: <path d="M8 5v14M16 5v14" />,
  play: <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" />,
  previous: <path d="M15 5l-7 7 7 7" />,
  next: <path d="M9 5l7 7-7 7" />,
  replay: <path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4.5h4.5" />,
  'skip-to-end': (
    <>
      <path d="M5 5.5v13l9-6.5z" fill="currentColor" />
      <path d="M18.5 5v14" />
    </>
  ),
  decode: (
    <path d="M4 7h4l8 10h4M4 17h4l2-2.5M14 9.5L16 7h4M17.5 4.5L20 7l-2.5 2.5M17.5 14.5L20 17l-2.5 2.5" />
  ),
}

/** What {@link TransportIcon} draws. */
interface TransportIconProps {
  /** Which icon to draw. */
  readonly name: TransportIconName
}

/**
 * Draws the icon of a control of moving text: pause, play, previous, next, replay, skip to the end or decode. The icon is
 * decoration: the control it stands in always carries its name in words, so the icon is hidden from assistive technology.
 *
 * The controls of the Rotating words, Text scramble and Typewriter specimens, and the pinned samples of their state keys,
 * draw it.
 *
 * @param props - The icon's name.
 * @returns The icon, 16 px square.
 *
 * @example
 * ```tsx
 * <TransportIcon name="pause" />
 * ```
 */
export function TransportIcon({ name }: TransportIconProps): ReactElement {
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
      {ICON_PATHS[name]}
    </svg>
  )
}
