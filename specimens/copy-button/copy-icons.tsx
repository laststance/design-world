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
 * The cell the four glyphs share: one grid cell, so that every glyph a button can show stays on the page, in the same
 * box, and a change of phase is a cross-fade of two glyphs and never a button with none (`DESIGN.md`, "A state glyph that
 * is swapped cross-fades").
 */
const GLYPH_STACK_CLASS = 'inline-grid size-5 shrink-0 place-items-center'

/**
 * One glyph in the stack. The glyph that is shown stands at full size and opacity; one that is away is at a quarter of its
 * size, with no opacity and 4 px of blur (`make-interfaces-feel-better`, "Contextual Icon Animations": never a start at
 * 0.5). A glyph that arrives and the glyph that leaves move together and settle in 300 ms, so that the old glyph is on the
 * button until the new one shows; nothing moves for a reader who asks for less.
 */
const GLYPH_CELL_CLASS =
  'col-start-1 row-start-1 inline-flex motion-safe:transition-[opacity,scale,filter] motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.2,0,0,1)]'

/** The look of the glyph that is shown. */
const GLYPH_SHOWN_CLASS = 'scale-100 opacity-100 blur-none'

/** The look of a glyph that is away. */
const GLYPH_AWAY_CLASS = 'scale-25 opacity-0 blur-[4px]'

/** The phases whose glyphs the stack holds, in the order of a press. */
const PHASES: readonly CopyPhase[] = ['idle', 'copying', 'copied', 'failed']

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
 * with one dark arc, when they ask for less. It turns only while it is the glyph that is shown, so that a ring that is
 * away turns nothing.
 *
 * {@link PhaseIcon} draws it.
 *
 * @param props - Whether the ring is the glyph that is shown.
 * @returns The ring.
 *
 * @example
 * ```tsx
 * <BusyRing isShown />
 * ```
 */
function BusyRing({ isShown }: { readonly isShown: boolean }): ReactElement {
  return (
    <span
      aria-hidden="true"
      className={`block size-4 shrink-0 rounded-full border-2 border-white/30 border-t-white ${isShown ? 'motion-safe:animate-spin' : ''}`}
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
 * copy failed. The four stand in one box of one size, so that the button's width and height stay the same from one
 * phase to the next, and a change of phase cross-fades the glyph that goes with the glyph that comes: the button is
 * never empty between them.
 *
 * Both kinds of copy button draw it, and so do the samples of the state key.
 *
 * @param props - The phase.
 * @returns The stack of glyphs, one of them shown.
 *
 * @example
 * ```tsx
 * <PhaseIcon phase="copied" />
 * ```
 */
export function PhaseIcon({ phase }: PhaseIconProps): ReactElement {
  return (
    <span aria-hidden="true" className={GLYPH_STACK_CLASS}>
      {PHASES.map((glyphPhase) => (
        <span
          className={`${GLYPH_CELL_CLASS} ${glyphPhase === phase ? GLYPH_SHOWN_CLASS : GLYPH_AWAY_CLASS}`}
          data-glyph={glyphPhase}
          key={glyphPhase}
        >
          {glyphOf(glyphPhase, glyphPhase === phase)}
        </span>
      ))}
    </span>
  )
}

/**
 * Picks the glyph of a phase.
 *
 * {@link PhaseIcon} calls it.
 *
 * @param phase - The phase.
 * @param isShown - Whether the glyph is the one that is shown now.
 * @returns The glyph.
 */
function glyphOf(phase: CopyPhase, isShown: boolean): ReactElement {
  // Each phase has its own glyph, all in one box
  switch (phase) {
    case 'copying':
      return <BusyRing isShown={isShown} />
    case 'copied':
      return <CheckIcon className="size-5 shrink-0" />
    case 'failed':
      return <WarningIcon />
    case 'idle':
      return <CopyIcon />
  }
}
