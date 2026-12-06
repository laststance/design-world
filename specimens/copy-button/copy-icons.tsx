import type { ReactElement } from 'react'

import { CheckIcon } from '../shared/popup-icons.tsx'

import type { CopyPhase } from './copy-model.ts'

/** The classes every glyph of this file shares: 20 px, drawn with a line, hidden from assistive technology. */
const GLYPH_PROPS = {
  'aria-hidden': true,
  className: 'size-5 shrink-0',
  fill: 'none',
  stroke: 'currentColor',
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  strokeWidth: '2',
  viewBox: '0 0 24 24',
} as const

/**
 * The wrapper of a glyph: the way a glyph that has just arrived settles into its place. A contextual icon swap starts at a
 * quarter of its size, with no opacity and 4 px of blur, and settles in 300 ms (`make-interfaces-feel-better`,
 * "Contextual Icon Animations": never a start at 0.5).
 */
const GLYPH_SWAP_CLASS =
  'inline-flex shrink-0 motion-safe:transition-[opacity,scale,filter] motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.2,0,0,1)] starting:scale-25 starting:opacity-0 starting:blur-[4px]'

/**
 * The copy glyph: two rounded squares, one behind the other. It stands for the idle button and is hidden from
 * assistive technology, because the button's name says what it does.
 *
 * {@link PhaseIcon} draws it.
 *
 * @returns The glyph.
 *
 * @example
 * ```tsx
 * <CopyIcon />
 * ```
 */
function CopyIcon(): ReactElement {
  return (
    <svg {...GLYPH_PROPS}>
      <rect height="12" rx="2" width="12" x="9" y="9" />
      <path d="M5 15V6a2 2 0 0 1 2-2h8" />
    </svg>
  )
}

/**
 * A triangle with a mark: the glyph of a copy that failed. The words beside it say it as well, so that the glyph is
 * never the only sign.
 *
 * {@link PhaseIcon} draws it.
 *
 * @returns The glyph.
 *
 * @example
 * ```tsx
 * <WarningIcon />
 * ```
 */
function WarningIcon(): ReactElement {
  return (
    <svg {...GLYPH_PROPS}>
      <path d="M12 4 21 20H3z" />
      <path d="M12 10v4M12 17v.01" />
    </svg>
  )
}

/**
 * The busy ring of the copying phase: an arc that turns while the reader allows motion and stands still, as a ring
 * with one dark arc, when they ask for less.
 *
 * {@link PhaseIcon} draws it.
 *
 * @returns The ring.
 *
 * @example
 * ```tsx
 * <BusyRing />
 * ```
 */
function BusyRing(): ReactElement {
  return (
    <span
      aria-hidden="true"
      className="block size-4 shrink-0 rounded-full border-2 border-white/30 border-t-white motion-safe:animate-spin"
    />
  )
}

/** What {@link PhaseIcon} draws. */
interface PhaseIconProps {
  /** The phase whose glyph to draw. */
  readonly phase: CopyPhase
}

/**
 * The glyph of a phase: the copy glyph at rest, a busy ring while copying, a tick once copied and a warning when the
 * copy failed. Every glyph has the same box, so the button keeps its size while it changes.
 *
 * Both kinds of copy button draw it, and so do the samples of the state key.
 *
 * @param props - The phase.
 * @returns The glyph.
 *
 * @example
 * ```tsx
 * <PhaseIcon phase="copied" />
 * ```
 */
export function PhaseIcon({ phase }: PhaseIconProps): ReactElement {
  return (
    // A new glyph arrives small, faint and blurred and settles in 300 ms while the tint of the button changes, so that the
    // change reads as one move and not as a cut (nothing moves for a reader who asks for less)
    <span className={GLYPH_SWAP_CLASS} key={phase}>
      {glyphOf(phase)}
    </span>
  )
}

/**
 * Picks the glyph of a phase.
 *
 * {@link PhaseIcon} calls it.
 *
 * @param phase - The phase.
 * @returns The glyph.
 */
function glyphOf(phase: CopyPhase): ReactElement {
  // Each phase has its own glyph, all in one box
  switch (phase) {
    case 'copying':
      return <BusyRing />
    case 'copied':
      return <CheckIcon className="size-5 shrink-0" />
    case 'failed':
      return <WarningIcon />
    case 'idle':
      return <CopyIcon />
  }
}
