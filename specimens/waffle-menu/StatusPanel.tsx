import type { ReactElement } from 'react'

/** What {@link StatusPanel} draws. */
interface StatusPanelProps {
  /** The name of the page's state: Closed, Open, Loading or Empty. */
  readonly phaseName: string
  /** The sentence the live region says: what the last open, close, choice or change did. */
  readonly message: string
}

/**
 * The status under the top bar: how to use the Apps button, the name of the page's state and the live region that says
 * each open, close and choice in words. The panel keeps room for the longest message, so that a message that wraps
 * never moves the controls under the reader's pointer.
 *
 * The specimen draws it above the network switch.
 *
 * @param props - The state's name and the live region's message.
 * @returns The sentence and the status panel.
 *
 * @example
 * ```tsx
 * <StatusPanel message="Apps panel closed." phaseName="Closed" />
 * ```
 */
export function StatusPanel({
  phaseName,
  message,
}: StatusPanelProps): ReactElement {
  return (
    <section aria-label="Status" className="flex flex-col gap-3">
      <p className="max-w-[38rem] text-sm text-neutral-300">
        The nine dots at the top right open the panel of apps. Arrow keys move
        over the tiles, Home and End jump to the first and the last, Enter opens
        the tile, and Escape or a press outside closes the panel and puts the
        focus back on the button.
      </p>
      <div className="min-h-24 rounded-lg border border-white/10 bg-neutral-900 px-3 py-2 sm:min-h-20">
        <p className="text-xs text-neutral-300">
          State:{' '}
          <strong
            className="font-semibold text-neutral-50"
            data-waffle-phase=""
          >
            {phaseName}
          </strong>
        </p>
        <p className="mt-1 text-sm text-neutral-100" role="status">
          {message}
        </p>
      </div>
    </section>
  )
}
