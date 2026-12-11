import { Button } from '@base-ui/react/button'
import type { ReactElement } from 'react'

import { useMediaMatch } from '../shared/use-media-match.ts'

import {
  ICON_COPY_CLASS,
  LABEL_COPY_CLASS,
  RESULT_LINE_CLASS,
  RESULT_RESERVE_CLASS,
} from './class-names.ts'
import { PhaseIcon } from './copy-icons.tsx'
import { announcementFor, labelFor } from './copy-model.ts'
import type { CopyPhase } from './copy-model.ts'

/** The phases whose answer the result line says in words: the line keeps the room of each from the start. */
const SPOKEN_PHASES: readonly CopyPhase[] = ['copied', 'failed']

/** The props every copy button takes. */
interface CopyButtonBaseProps {
  /** The phase the button is in, from {@link useCopyButton}. */
  readonly phase: CopyPhase
  /** Called when the button is pressed. */
  readonly onPress: () => void
  /** Whether there is nothing to copy yet: the button is dashed and dim and takes no focus. */
  readonly isDisabled?: boolean
  /** Whether the button is where the stage puts the reader's focus when it lets them in. */
  readonly isStart?: boolean
}

/**
 * What {@link CopyButton} takes. The icon-only kind has one accessible name for every phase, because its glyph changes
 * and a name that changed with it would be announced twice; the labelled kind is named by the words it shows.
 */
type CopyButtonProps = CopyButtonBaseProps &
  (
    | {
        /** An icon-only button. */
        readonly kind: 'icon'
        /** The accessible name, which says what is copied: "Copy install command". */
        readonly name: string
      }
    | {
        /** A button with words beside its glyph. */
        readonly kind: 'label'
        /** The words while idle: "Copy invite link". */
        readonly idleLabel: string
      }
  )

/**
 * A copy button: a glyph, and for the labelled kind the words, that change with the phase of the press. It is a native
 * button (Base UI's), 44 px tall, and keeps its size in every phase so that the row under the pointer does not move.
 * While copying it says `aria-busy` and keeps the focus, and a disabled one takes no focus.
 *
 * The three sections of the specimen draw it, each with its own phase.
 *
 * @param props - The phase, the handler, the kind with its name or words, and whether it is disabled or the start control.
 * @returns The button.
 *
 * @example
 * ```tsx
 * <CopyButton kind="icon" name="Copy install command" onPress={press} phase={phase} />
 * ```
 */
export function CopyButton(props: CopyButtonProps): ReactElement {
  const { phase, onPress, isDisabled = false, isStart = false } = props
  return (
    <Button
      aria-busy={phase === 'copying' ? true : undefined}
      aria-label={props.kind === 'icon' ? props.name : undefined}
      className={props.kind === 'icon' ? ICON_COPY_CLASS : LABEL_COPY_CLASS}
      data-phase={isDisabled ? 'disabled' : phase}
      data-specimen-start={isStart ? '' : undefined}
      disabled={isDisabled}
      onClick={onPress}
    >
      <PhaseIcon phase={phase} />
      {/* The words are only on the labelled kind */}
      {props.kind === 'label' ? labelFor(phase, props.idleLabel) : null}
    </Button>
  )
}

/** What {@link CopyResultLine} draws. */
interface CopyResultLineProps {
  /** The phase of the button the line belongs to. */
  readonly phase: CopyPhase
  /** What the button copies, as a short noun phrase. */
  readonly subject: string
}

/**
 * The line under a copy button that says in words what the press did. It is a polite live region that stays on the page
 * (a region added with its text is often not announced), so a screen reader hears the result once, and it keeps its
 * height while empty so that nothing jumps. After a refusal it names the keys that copy by hand, or, where the main
 * pointer is a finger, the touch and hold that does. It keeps the room of its longest answer from the start: each
 * answer lies in its cell, invisible, with its words painted by `content` (DESIGN.md, "A line that a press writes, and
 * a row that a press moves, keep their room from the start"), so that a refusal, two lines on a phone, moves nothing
 * below it (#657).
 *
 * Each section of the specimen draws one under its button.
 *
 * @param props - The phase and what is copied.
 * @returns The live region over its invisible reserve.
 *
 * @example
 * ```tsx
 * <CopyResultLine phase="copied" subject="install command" />
 * ```
 */
export function CopyResultLine({
  phase,
  subject,
}: CopyResultLineProps): ReactElement {
  // A phone has no Ctrl or Command key: its line says to touch and hold the selected text
  const isTouchScreen = useMediaMatch('(pointer: coarse)')
  return (
    <div className="grid">
      {/* One invisible copy of each answer: the cell is as tall as the tallest at the width the page has now */}
      {SPOKEN_PHASES.map((spokenPhase) => (
        <span
          aria-hidden="true"
          className={RESULT_RESERVE_CLASS}
          data-sentence={announcementFor(spokenPhase, subject, isTouchScreen)}
          key={spokenPhase}
        />
      ))}
      <p
        className={`${RESULT_LINE_CLASS} col-start-1 row-start-1`}
        role="status"
      >
        {announcementFor(phase, subject, isTouchScreen)}
      </p>
    </div>
  )
}
