import { Tooltip } from '@base-ui/react/tooltip'
import type { ReactElement, RefObject } from 'react'

import { GHOST_ICON_BUTTON_CLASS } from '../shared/overlay-class-names.ts'

import { TOOLTIP_CLASS } from './class-names.ts'
import { isOpeningOnHandedBackFocus } from './notice-model.ts'
import { NoticeIcon } from './NoticeIcons.tsx'
import type { NoticeIconName } from './NoticeIcons.tsx'

/** What {@link HeaderAction} draws. */
interface HeaderActionProps {
  /** The control's name, which its tooltip shows too. */
  readonly name: string
  /** The picture on the control. */
  readonly icon: NoticeIconName
  /** What a press does. */
  readonly onPress: () => void
  /** Whether the control has nothing to do now: it stays on the Tab path, dimmed, and a press changes nothing. */
  readonly isIdle?: boolean
  /** Whether the stage focuses this control when the reader enters the specimen. */
  readonly isStart?: boolean
  /** The element the tooltip is drawn in, inside the specimen's window. */
  readonly host: HTMLElement | null
  /** The app window that keeps the tooltip inside its bounds. */
  readonly boundary: HTMLElement | null
  /** Optional ref to the trigger button, so a dialog it opens can return focus to it. */
  readonly triggerRef?: RefObject<HTMLButtonElement | null>
}

/**
 * An icon control of the panel's header with a tooltip that names it after a short wait, on hover and on keyboard focus,
 * but not on the focus the settings dialog hands back as it closes. The tooltip is drawn inside the app window, so that
 * no part of the page lies outside a landmark while it is open.
 *
 * The notification panel draws two: Mark all as read and Notification settings.
 *
 * @param props - The name, the picture, what a press does, whether it is idle, whether it starts the stage and the host.
 * @returns The control with its tooltip.
 *
 * @example
 * ```tsx
 * <HeaderAction host={host} icon="check-all" name="Mark all as read" onPress={markAll} />
 * ```
 */
export function HeaderAction({
  name,
  icon,
  onPress,
  isIdle = false,
  isStart = false,
  host,
  boundary,
  triggerRef,
}: HeaderActionProps): ReactElement {
  return (
    <Tooltip.Root
      onOpenChange={(isOpening, eventDetails) => {
        // The focus the settings dialog hands back opens no tooltip, which would take the Escape that closes the panel
        if (
          isOpeningOnHandedBackFocus({
            isOpening,
            reason: eventDetails.reason,
            event: eventDetails.event,
          })
        ) {
          eventDetails.cancel()
        }
      }}
    >
      <Tooltip.Trigger
        aria-disabled={isIdle ? true : undefined}
        aria-label={name}
        className={`${GHOST_ICON_BUTTON_CLASS} aria-disabled:opacity-50`}
        data-specimen-start={isStart ? '' : undefined}
        onClick={() => {
          // A control with nothing to do stays on the Tab path and does nothing
          if (!isIdle) {
            onPress()
          }
        }}
        ref={triggerRef}
        type="button"
      >
        <NoticeIcon name={icon} />
      </Tooltip.Trigger>
      <Tooltip.Portal container={host}>
        <Tooltip.Positioner
          className="z-30"
          collisionBoundary={boundary ?? 'clipping-ancestors'}
          collisionPadding={8}
          side="bottom"
          sideOffset={8}
        >
          <Tooltip.Popup
            className={TOOLTIP_CLASS}
            data-specimen-overlay=""
            role="tooltip"
          >
            {name}
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}
