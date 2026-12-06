import type { ReactElement } from 'react'

/** A dot drawn as a filled circle, for the grip and the three-dot icons. */
function Dot({
  x,
  y,
}: {
  readonly x: number
  readonly y: number
}): ReactElement {
  return <circle cx={x} cy={y} fill="currentColor" r="1.6" stroke="none" />
}

/**
 * The drawings of the whole-screen specimens, one by name. Each is made for this site on a 24 by 24 grid and is drawn
 * with the text colour, so that a row's colour and its state colour reach the icon with no rule of its own.
 */
const DRAWINGS = {
  'chevron-right': <path d="m9 6 6 6-6 6" />,
  'chevron-down': <path d="m6 9 6 6 6-6" />,
  'chevrons-updown': <path d="m8 9 4-4 4 4M8 15l4 4 4-4" />,
  'chevron-left': <path d="m15 6-6 6 6 6" />,
  sidebar: (
    <>
      <rect height="16" rx="3" width="18" x="3" y="4" />
      <path d="M9 4v16" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="6" />
      <path d="m16 16 4 4" />
    </>
  ),
  star: (
    <path d="m12 4 2.4 5 5.4.7-4 3.7 1 5.4-4.8-2.6-4.8 2.6 1-5.4-4-3.7 5.4-.7z" />
  ),
  grip: (
    <>
      <Dot x={9} y={6} />
      <Dot x={15} y={6} />
      <Dot x={9} y={12} />
      <Dot x={15} y={12} />
      <Dot x={9} y={18} />
      <Dot x={15} y={18} />
    </>
  ),
  kebab: (
    <>
      <Dot x={12} y={6} />
      <Dot x={12} y={12} />
      <Dot x={12} y={18} />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  undo: <path d="M8 5 4 9l4 4M4 9h9a6 6 0 0 1 0 12h-3" />,
  pencil: <path d="m4 20 1-4 11-11 3 3L8 19zM14 7l3 3" />,
  send: <path d="M4 12 20 5l-5 14-3-6z" />,
  trash: <path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" />,
  folder: (
    <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
  ),
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  home: <path d="M4 11 12 4l8 7M6 10v9h12v-9" />,
  grid: (
    <>
      <rect height="6" rx="1.5" width="6" x="4" y="4" />
      <rect height="6" rx="1.5" width="6" x="14" y="4" />
      <rect height="6" rx="1.5" width="6" x="4" y="14" />
      <rect height="6" rx="1.5" width="6" x="14" y="14" />
    </>
  ),
  file: <path d="M7 3h7l4 4v14H7zM14 3v4h4" />,
  layers: <path d="m12 4 8 4-8 4-8-4zM4 12l8 4 8-4M4 16l8 4 8-4" />,
  book: (
    <path d="M4 5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h6z" />
  ),
  users: (
    <>
      <circle cx="9" cy="9" r="3" />
      <path d="M3 19a6 6 0 0 1 12 0" />
      <circle cx="17" cy="8" r="2.5" />
      <path d="M16 14a5 5 0 0 1 5 5" />
    </>
  ),
  bookmark: <path d="M7 4h10v16l-5-4-5 4z" />,
  sliders: (
    <>
      <path d="M4 8h8M18 8h2M4 16h2M12 16h8" />
      <circle cx="15" cy="8" r="2" />
      <circle cx="9" cy="16" r="2" />
    </>
  ),
  bell: <path d="M6 17v-6a6 6 0 0 1 12 0v6l1.5 2h-15zM10 21h4" />,
  cloud: <path d="M7 18a4 4 0 0 1-.5-8A6 6 0 0 1 18 11a3.5 3.5 0 0 1-.5 7z" />,
  chat: <path d="M4 5h16v11H9l-5 4z" />,
  sparkle: (
    <path d="M12 3c.6 4.5 1.5 5.4 6 6-4.5.6-5.4 1.5-6 6-.6-4.5-1.5-5.4-6-6 4.5-.6 5.4-1.5 6-6z" />
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M4 12h16M12 4a12 12 0 0 1 0 16 12 12 0 0 1 0-16" />
    </>
  ),
  bolt: <path d="m13 3-7 10h5l-1 8 8-11h-5z" />,
  mail: (
    <>
      <rect height="14" rx="2" width="18" x="3" y="5" />
      <path d="m4 7 8 6 8-6" />
    </>
  ),
  heart: (
    <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />
  ),
  chart: <path d="M5 19v-8M12 19V5M19 19v-6" />,
  calendar: (
    <>
      <rect height="15" rx="2" width="18" x="3" y="5" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </>
  ),
  chip: (
    <>
      <rect height="12" rx="2" width="12" x="6" y="6" />
      <path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3" />
    </>
  ),
  box: <path d="m12 3 8 4v10l-8 4-8-4V7zM4 7l8 4 8-4M12 11v10" />,
  pie: <path d="M12 4a8 8 0 1 0 8 8h-8zM14 3a7 7 0 0 1 7 7h-7z" />,
  map: <path d="m4 6 5-2 6 2 5-2v14l-5 2-6-2-5 2zM9 4v14M15 6v14" />,
  terminal: (
    <>
      <rect height="14" rx="2" width="18" x="3" y="5" />
      <path d="m7 10 3 2-3 2M12 15h4" />
    </>
  ),
  close: <path d="M6 6l12 12M18 6 6 18" />,
  minus: <path d="M6 12h12" />,
  spinner: <path d="M12 4a8 8 0 1 0 8 8" />,
  done: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="m8.5 12.5 2.5 2.5 4.5-5" />
    </>
  ),
  blocked: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M8 12h8" />
    </>
  ),
  broom: <path d="m14 4 6 6M13 5 5 13l6 6 8-8M7 15l-3 5 5-3" />,
  shield: <path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6z" />,
  rocket: (
    <path d="M12 3c4 2 6 6 5 11l-3 3h-4l-3-3c-1-5 1-9 5-11zM9 17l-2 4M15 17l2 4" />
  ),
  copy: (
    <>
      <rect height="12" rx="2" width="12" x="8" y="8" />
      <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
    </>
  ),
  warning: <path d="M12 4 3 20h18zM12 10v4M12 17v.5" />,
} as const

/** The names of the drawings {@link ScreenIcon} can draw. */
export type ScreenIconName = keyof typeof DRAWINGS

/** What {@link ScreenIcon} draws. */
interface ScreenIconProps {
  /** Which drawing to draw. */
  readonly name: ScreenIconName
  /** The classes of the `<svg>`: its size, mostly; 16 px by default. */
  readonly className?: string
  /** Whether the shape is filled with the text colour, as a starred star is. */
  readonly isFilled?: boolean
}

/**
 * Draws one of the icons of the whole-screen specimens as an inline SVG, hidden from assistive technology: the control
 * that holds it says its job in words, so the icon carries no name of its own.
 *
 * Every whole-screen specimen (the sidebars, the catalogue, the docs layout, the launcher home, the table and the
 * resource list) draws its icons with it, so that none depends on a character the served faces lack.
 *
 * @param props - The drawing's name, its classes and whether it is filled.
 * @returns The icon.
 *
 * @example
 * ```tsx
 * <ScreenIcon className="size-5" name="star" isFilled />
 * ```
 */
export function ScreenIcon({
  name,
  className = 'size-4',
  isFilled = false,
}: ScreenIconProps): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill={isFilled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
      viewBox="0 0 24 24"
    >
      {DRAWINGS[name]}
    </svg>
  )
}
