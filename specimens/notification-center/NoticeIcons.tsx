import type { ReactElement } from 'react'

/** The names of the pictures this file draws. */
export type NoticeIconName =
  'bell' | 'check-all' | 'sliders' | 'task' | 'comment'

/** What {@link NoticeIcon} draws. */
interface NoticeIconProps {
  /** Which picture. */
  readonly name: NoticeIconName
  /** The classes of the `<svg>`: its size, mostly. */
  readonly className?: string
}

/** The strokes of each picture, drawn for this site on a 24 by 24 grid. */
const PATHS: Readonly<Record<NoticeIconName, readonly string[]>> = {
  bell: [
    'M6 9a6 6 0 0 1 12 0c0 5 2 6.5 2 6.5H4S6 14 6 9Z',
    'M10 19a2 2 0 0 0 4 0',
  ],
  'check-all': ['m3 12.5 4 4 8-9', 'm11 16 1 1 8-9'],
  sliders: ['M4 7h8M18 7h2M4 17h2M12 17h8', 'M15 4v6M9 14v6'],
  task: ['M6 4h9l3 3v13H6Z', 'M9 12h6M9 16h4'],
  comment: ['M5 5h14v10H11l-4 4v-4H5Z', 'M9 9h6'],
}

/**
 * One small picture of the notification center: the bell, the double check of "mark all as read", the sliders of the
 * settings, a page for a finished task and a bubble for a comment. Drawn for this site and hidden from assistive
 * technology, because the control or the row beside it says what it is in words.
 *
 * The bell, the panel's header and its rows draw their pictures with it.
 *
 * @param props - Which picture and its classes.
 * @returns The icon.
 *
 * @example
 * ```tsx
 * <NoticeIcon className="size-5" name="bell" />
 * ```
 */
export function NoticeIcon({
  name,
  className = 'size-5',
}: NoticeIconProps): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.75"
      viewBox="0 0 24 24"
    >
      {PATHS[name].map((path) => (
        <path d={path} key={path} />
      ))}
    </svg>
  )
}
