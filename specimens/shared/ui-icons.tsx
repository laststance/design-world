import type { ReactElement } from 'react'

/** The names of the icons {@link UiIcon} draws. */
type UiIconName =
  | 'search'
  | 'close'
  | 'plus'
  | 'check'
  | 'filter'
  | 'branch'
  | 'external'
  | 'eye'
  | 'list'
  | 'code'

/** The strokes of each icon, in a 24 by 24 box: one `d` of a path for each stroke. */
const ICON_STROKES: Readonly<Record<UiIconName, readonly string[]>> = {
  search: [
    'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13Z',
    'm15.5 15.5 4.5 4.5',
  ],
  close: ['m6 6 12 12', 'm18 6-12 12'],
  plus: ['M12 5v14', 'M5 12h14'],
  check: ['m5 12.5 4.5 4.5L19 7.5'],
  filter: ['M4 5h16l-6 7.5V19l-4-2v-4.5L4 5Z'],
  branch: [
    'M7 4v12',
    'M7 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
    'M17 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
    'M17 10c0 4-4 4-10 6',
  ],
  external: ['M14 4h6v6', 'M20 4l-9 9', 'M18 14v5H5V6h5'],
  eye: [
    'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z',
    'M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z',
  ],
  list: ['M5 7h14', 'M5 12h14', 'M5 17h14'],
  code: ['m8 7-5 5 5 5', 'm16 7 5 5-5 5', 'm14 5-4 14'],
}

/** What {@link UiIcon} takes. */
interface UiIconProps {
  /** Which icon to draw. */
  readonly name: UiIconName
  /** The classes of the `<svg>`: its size, mostly; 16 px (`size-4`) by default. */
  readonly className?: string
}

/**
 * One small icon of the specimens' fake application, drawn as lines with the text colour. It is drawn, not typed as a
 * character, because a character that the page's face lacks is drawn in the machine's own face, whose width differs
 * from one machine to the next. It is hidden from assistive technology: the control it stands in always carries its own
 * name.
 *
 * The search fields, the combobox, the overrides popover and the style picker draw their icons with it.
 *
 * @param props - Which icon to draw and its classes.
 * @returns The icon.
 *
 * @example
 * ```tsx
 * <UiIcon className="size-5" name="search" />
 * ```
 */
export function UiIcon({
  name,
  className = 'size-4',
}: UiIconProps): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      {ICON_STROKES[name].map((stroke) => (
        <path d={stroke} key={stroke} />
      ))}
    </svg>
  )
}
