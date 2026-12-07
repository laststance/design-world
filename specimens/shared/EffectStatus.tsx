import type { ReactElement } from 'react'

import { STATUS_PANEL_CLASS } from './transport-class-names.ts'

/** What {@link EffectStatus} draws. */
interface EffectStatusProps {
  /** The name of the state the effect is in: Playing, Resolved, Typing and the like. */
  readonly phaseName: string
  /** A short fact beside the name, such as the word's place in the list; none by default. */
  readonly detail?: string
  /** The sentence the live region says: what the last press did. */
  readonly message: string
  /** The classes of the panel, where a specimen's words make it grow while its effect runs; the shared panel by default. */
  readonly panelClassName?: string
}

/**
 * The status panel under a moving text: the name of its state in words, a short fact beside it, and a live region that
 * says what each press did. The name and the fact change as the text moves and are not in the live region, so a screen
 * reader hears a press and never the motion.
 *
 * The Rotating words, Text scramble and Typewriter specimens draw it under their text.
 *
 * @param props - The state's name, the fact beside it, the message and, where the panel needs another height, its classes.
 * @returns The panel.
 *
 * @example
 * ```tsx
 * <EffectStatus message="Paused on tutors." phaseName="Paused" />
 * ```
 */
export function EffectStatus({
  phaseName,
  detail,
  message,
  panelClassName = STATUS_PANEL_CLASS,
}: EffectStatusProps): ReactElement {
  return (
    <div className={panelClassName}>
      <p className="text-xs text-neutral-300 tabular-nums">
        State:{' '}
        <strong className="font-semibold text-neutral-50" data-effect-phase="">
          {phaseName}
        </strong>
        {/* A fact beside the name is left out when there is none */}
        {detail === undefined ? null : (
          <>
            {' · '}
            <span data-effect-detail="">{detail}</span>
          </>
        )}
      </p>
      <p className="mt-1 text-sm text-neutral-100 tabular-nums" role="status">
        {message}
      </p>
    </div>
  )
}
