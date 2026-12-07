import { Button } from '@base-ui/react/button'
import { Field } from '@base-ui/react/field'
import { Switch } from '@base-ui/react/switch'
import type { ReactElement } from 'react'

import { TransportIcon } from '../shared/transport-icons.tsx'

import {
  CONTROLS_CLASS,
  REPLAY_BUTTON_CLASS,
  STATUS_PANEL_CLASS,
  SWITCH_LABEL_CLASS,
  SWITCH_THUMB_CLASS,
  SWITCH_TRACK_CLASS,
} from './class-names.ts'
import type { RevealStatus } from './reveal-model.ts'

/** What {@link RevealControls} draws. */
interface RevealControlsProps {
  /** The name of the page's state: Waiting, Revealing, Revealed or Reduced motion. */
  readonly phaseName: string
  /** How many blocks stand in each status. */
  readonly counts: Readonly<Record<RevealStatus, number>>
  /** The sentence that says what the last change did. */
  readonly message: string
  /** Whether a block stays shown once it has come in. */
  readonly isOnce: boolean
  /** Called with the new setting when the switch is pressed. */
  readonly onOnceChange: (isOnce: boolean) => void
  /** Called when Replay is pressed. */
  readonly onReplay: () => void
}

/**
 * The controls above the page and the panel that names its state: the Reveal once switch, the Replay button, the name of
 * the state, how many blocks wait, are revealing and are shown, and a sentence about the last change. The switch has its
 * label wrap it, so that the whole label, 44 px tall, takes the press.
 *
 * The specimen draws it between its heading and the made-up page.
 *
 * @param props - The state's name, the counts, the sentence, the switch's setting and the two handlers.
 * @returns The controls and the status panel.
 *
 * @example
 * ```tsx
 * <RevealControls counts={counts} isOnce message="" onOnceChange={setOnce} onReplay={replay} phaseName="Waiting" />
 * ```
 */
export function RevealControls({
  phaseName,
  counts,
  message,
  isOnce,
  onOnceChange,
  onReplay,
}: RevealControlsProps): ReactElement {
  return (
    <>
      <div className={STATUS_PANEL_CLASS}>
        <p className="text-xs text-neutral-300">
          State:{' '}
          <strong
            className="font-semibold text-neutral-50"
            data-reveal-phase=""
          >
            {phaseName}
          </strong>
          {' · '}
          <span className="tabular-nums" data-reveal-counts="">
            {counts.waiting} waiting · {counts.revealing} revealing ·{' '}
            {counts.revealed} revealed
          </span>
        </p>
        <p className="mt-1 text-sm text-neutral-100" data-reveal-message="">
          {message}
        </p>
      </div>
      <div className={CONTROLS_CLASS}>
        <Field.Root>
          <Field.Label className={SWITCH_LABEL_CLASS}>
            <Switch.Root
              checked={isOnce}
              className={SWITCH_TRACK_CLASS}
              onCheckedChange={onOnceChange}
            >
              <Switch.Thumb className={SWITCH_THUMB_CLASS} />
            </Switch.Root>
            Reveal once
          </Field.Label>
        </Field.Root>
        <Button className={REPLAY_BUTTON_CLASS} onClick={onReplay}>
          <TransportIcon name="replay" />
          Replay
        </Button>
      </div>
    </>
  )
}
