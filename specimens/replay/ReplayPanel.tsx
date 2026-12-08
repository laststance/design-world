import type { Dispatch, ReactElement, ReactNode } from 'react'

import {
  CELL_CLASS,
  NOTE_CLASS,
  STATE_HEADING_CLASS,
  WIDE_CLASS,
} from './class-names.ts'
import type { ReplayAction, ReplayState } from './replay-model.ts'
import { ReplayControls } from './ReplayControls.tsx'

/** What {@link ReplayHeader} draws. */
interface ReplayHeaderProps {
  /** The specimen's name, as its heading. */
  readonly title: string
  /** The sentence under it that says what to press and what to read. */
  readonly lead: string
}

/**
 * The head of the page of a motion that plays once: its name and the sentence that says what to press and what to read.
 *
 * Arc motion and Bounce draw it.
 *
 * @param props - The heading and the sentence.
 * @returns The header.
 *
 * @example
 * ```tsx
 * <ReplayHeader title="Bounce" lead="A bounce arrives, rebounds and arrives again." />
 * ```
 */
export function ReplayHeader({ title, lead }: ReplayHeaderProps): ReactElement {
  return (
    <header className="flex flex-col gap-1" data-specimen-head="">
      <h1 className="text-xl font-semibold text-neutral-50">{title}</h1>
      <p data-specimen-intro className="text-sm text-neutral-300">
        {lead}
      </p>
    </header>
  )
}

/** What {@link ReplayPanel} draws. */
interface ReplayPanelProps {
  /** The name of the first choice (`Cards`, `Balls`). */
  readonly groupLabel: string
  /** The words of the choice that stands the things at their start. */
  readonly restLabel: string
  /** The words of the choice that plays the motion. */
  readonly playLabel: string
  /** Where the specimen stands, and how fast. */
  readonly state: ReplayState
  /** Gives the reader's choice to the specimen's reducer. */
  readonly dispatch: Dispatch<ReplayAction>
  /** The sentence that says what the last press did. */
  readonly status: string
  /** The sentence that says what the controls do where motion is allowed. */
  readonly allowedNote: string
  /** The sentence that says what they do instead for a reader who asked for reduced motion. */
  readonly reducedNote: string
}

/**
 * The panel of controls of a motion that plays once: the choices, the Replay button and the status, then the one sentence
 * that matches the reader's setting for motion (the other is not drawn).
 *
 * Arc motion and Bounce draw it.
 *
 * @param props - The words of the choices, the state, the reducer's dispatch, the status and the two notes.
 * @returns The panel.
 *
 * @example
 * ```tsx
 * <ReplayPanel groupLabel="Cards" restLabel="At rest" playLabel="Move" state={state} dispatch={dispatch} status="At rest." allowedNote="Motion is allowed." reducedNote="Reduced motion." />
 * ```
 */
export function ReplayPanel({
  allowedNote,
  reducedNote,
  ...controls
}: ReplayPanelProps): ReactElement {
  return (
    <section className={`${CELL_CLASS} ${WIDE_CLASS}`}>
      <ReplayControls {...controls} />
      <p className={`${NOTE_CLASS} motion-reduce:hidden`}>{allowedNote}</p>
      <p className={`${NOTE_CLASS} hidden motion-reduce:block`}>
        {reducedNote}
      </p>
    </section>
  )
}

/** What {@link StageCell} draws. */
interface StageCellProps {
  /** The name of the stage. */
  readonly title: string
  /** Whether the panel takes the whole row of the grid. */
  readonly isWide?: boolean
  /** The stage and the words under it. */
  readonly children: ReactNode
}

/**
 * A panel of one stage: its name, then the stage and the words under it.
 *
 * Arc motion and Bounce draw it.
 *
 * @param props - The name, whether it is wide and what it holds.
 * @returns The panel.
 *
 * @example
 * ```tsx
 * <StageCell title="Straight"><div aria-hidden="true" /></StageCell>
 * ```
 */
export function StageCell({
  title,
  isWide = false,
  children,
}: StageCellProps): ReactElement {
  return (
    <section className={isWide ? `${CELL_CLASS} ${WIDE_CLASS}` : CELL_CLASS}>
      <h2 className={STATE_HEADING_CLASS}>{title}</h2>
      {children}
    </section>
  )
}
