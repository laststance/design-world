import { Button } from '@base-ui/react/button'
import type { ReactElement } from 'react'

import { STATUS_PANEL_CLASS, TOOL_BUTTON_CLASS } from './class-names.ts'
import type { ScrollDirection } from './header-model.ts'

/** What {@link ScrollTools} draws. */
interface ScrollToolsProps {
  /** The name of the header's state: At the top, Hiding, Hidden, Returning, Shown or a pin. */
  readonly phaseName: string
  /** The page's scroll offset, in px. */
  readonly scrollTop: number
  /** The way the page moved last. */
  readonly direction: ScrollDirection
  /** Called by Scroll down. */
  readonly onScrollDown: () => void
  /** Called by Scroll up. */
  readonly onScrollUp: () => void
  /** Called by Back to top. */
  readonly onBackToTop: () => void
}

/** What the panel says of each way the page moved. */
const DIRECTION_WORDS: Readonly<Record<ScrollDirection, string>> = {
  none: 'not yet',
  down: 'down',
  up: 'up',
}

/**
 * The panel above the page: the name of the header's state, the page's offset and the way it last moved, and three
 * buttons that scroll it (for a person who works by keyboard or finger and has no wheel). Scroll up and Back to top
 * stay in the tab order and say Disabled while the page is at the top, as a button that has nothing to do should.
 *
 * The specimen draws it between its heading and the made-up page.
 *
 * @param props - The state's name, the offset, the direction and the three handlers.
 * @returns The status panel and the tool buttons.
 *
 * @example
 * ```tsx
 * <ScrollTools direction="none" onBackToTop={top} onScrollDown={down} onScrollUp={up} phaseName="At the top" scrollTop={0} />
 * ```
 */
export function ScrollTools({
  phaseName,
  scrollTop,
  direction,
  onScrollDown,
  onScrollUp,
  onBackToTop,
}: ScrollToolsProps): ReactElement {
  const isAtTop = scrollTop <= 0
  return (
    <>
      <div className={STATUS_PANEL_CLASS}>
        <p className="text-xs text-neutral-300">
          State:{' '}
          <strong
            className="font-semibold text-neutral-50"
            data-header-phase=""
          >
            {phaseName}
          </strong>
        </p>
        <p className="mt-1 text-sm text-neutral-100">
          Page offset{' '}
          <span className="tabular-nums" data-scroll-top="">
            {Math.round(scrollTop)}
          </span>{' '}
          px. Last move: {DIRECTION_WORDS[direction]}.
        </p>
      </div>
      <div className="flex flex-wrap gap-2 max-[30rem]:[&>*]:grow">
        <Button className={TOOL_BUTTON_CLASS} onClick={onScrollDown}>
          Scroll down 240 px
        </Button>
        <Button
          className={TOOL_BUTTON_CLASS}
          disabled={isAtTop}
          focusableWhenDisabled
          onClick={onScrollUp}
        >
          Scroll up 120 px
        </Button>
        <Button
          className={TOOL_BUTTON_CLASS}
          disabled={isAtTop}
          focusableWhenDisabled
          onClick={onBackToTop}
        >
          Back to top
        </Button>
      </div>
    </>
  )
}
