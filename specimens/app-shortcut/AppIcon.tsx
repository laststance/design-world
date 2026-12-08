import { ContextMenu } from '@base-ui/react/context-menu'
import { useCallback, useEffect, useRef } from 'react'
import type { ReactElement } from 'react'

import {
  isQuickActionKey,
  requestContextMenu,
} from '../shared/request-context-menu.ts'

import {
  GLYPH_CLASS,
  ICON_BUTTON_CLASS,
  ICON_TONE_CLASS,
  ICON_TRIGGER_CLASS,
  QUICK_ACTION_CLASS,
  QUICK_ACTIONS_POPUP_CLASS,
  QUICK_ACTION_SUBTITLE_CLASS,
  QUICK_ACTION_TEXT_CLASS,
  UPDATING_NOTE_CLASS,
} from './class-names.ts'
import type { HomeApp, QuickAction } from './home-screen-model.ts'
import { ShortcutIcon } from './shortcut-icons.tsx'

/** What {@link IconFace} draws. */
interface IconFaceProps {
  /** The app whose icon it is. */
  readonly app: HomeApp
}

/**
 * The inside of an icon: the square picture of the app, its name under it, and for an app that is updating a quiet word
 * that says so, because dimness alone would be no sign. The picture is hidden from assistive technology, because the name
 * says what it is.
 *
 * The real icons and the samples of the state key both draw it, so that they cannot drift apart.
 *
 * @param props - The app.
 * @returns The inside of the icon.
 *
 * @example
 * ```tsx
 * <IconFace app={HOME_APPS[0]} />
 * ```
 */
export function IconFace({ app }: IconFaceProps): ReactElement {
  return (
    <>
      <span
        aria-hidden="true"
        className={`${GLYPH_CLASS} ${ICON_TONE_CLASS[app.tone]}`}
        data-own-shape="an app icon's own mask radius"
      >
        {app.glyph}
      </span>
      <span>{app.name}</span>
      {app.isUpdating === true ? (
        <span className={UPDATING_NOTE_CLASS}>Updating…</span>
      ) : null}
    </>
  )
}

/** What {@link QuickActionFace} draws. */
interface QuickActionFaceProps {
  /** The shortcut: its picture, title and the quiet line under it. */
  readonly action: QuickAction
}

/**
 * The inside of a shortcut of the quick-action menu: its picture, its title, and under the title the quiet line when it
 * has one (the last note, the days left).
 *
 * The menu's real shortcuts and the samples of the state key both draw it.
 *
 * @param props - The shortcut.
 * @returns The inside of the shortcut.
 *
 * @example
 * ```tsx
 * <QuickActionFace action={{ id: 'new-note', label: 'New note', icon: 'plus' }} />
 * ```
 */
export function QuickActionFace({
  action,
}: QuickActionFaceProps): ReactElement {
  return (
    <>
      <ShortcutIcon name={action.icon} />
      <span className={QUICK_ACTION_TEXT_CLASS}>
        <span>{action.label}</span>
        {action.subtitle === undefined ? null : (
          <span className={QUICK_ACTION_SUBTITLE_CLASS}>{action.subtitle}</span>
        )}
      </span>
    </>
  )
}

/** What {@link AppIcon} draws. */
interface AppIconProps {
  /** The app whose icon it is. */
  readonly app: HomeApp
  /** The element the menu is drawn into: inside the page's `main`, so that an open menu stays within a landmark. */
  readonly host: HTMLElement
  /** Whether this is the icon the specimen starts on: it takes the focus when the reader enters the frame. */
  readonly isFirst: boolean
  /** Whether the quick actions are open when the page appears (the open state). */
  readonly isStartOpen: boolean
  /** Called with the app's id when the icon is pressed or Enter or Space is pressed on it. */
  readonly onLaunch: (appId: string) => void
  /** Called with the app's id and the shortcut's id when a shortcut is chosen. */
  readonly onShortcut: (appId: string, actionId: string) => void
}

/**
 * One icon of the home screen. A press, Enter or Space opens the app. An app that offers shortcuts is wrapped in a Base UI
 * context menu, so a right click or a long press (half a second, with a finger that stays) opens the quick actions beside
 * the pointer, and Shift+F10 or the Menu key opens them beside the focused icon with the first shortcut already focused.
 * An app that is updating takes the focus and says aria-disabled, and opens nothing. Escape closes the menu and the focus returns to the icon.
 *
 * The home screen draws one for every app.
 *
 * @param props - The app, the host element of its menu, whether it is first, whether its menu starts open, and the two handlers.
 * @returns The icon, with its menu when the app has one.
 *
 * @example
 * ```tsx
 * <AppIcon app={app} host={main} isFirst isStartOpen={false} onLaunch={launch} onShortcut={choose} />
 * ```
 */
export function AppIcon({
  app,
  host,
  isFirst,
  isStartOpen,
  onLaunch,
  onShortcut,
}: AppIconProps): ReactElement {
  const buttonRef = useRef<HTMLButtonElement>(null)
  // Set while the menu that is open (or about to open) was asked for by the keyboard, which has the first shortcut take the focus
  const isAskedByKeyboard = useRef(false)
  const hasShortcuts = app.actions.length > 0 && app.isUpdating !== true

  // The page asks for the context menu with an event of a mouse, which Base UI takes for a pointer's, so that the menu
  // takes the focus itself and the keyboard has one more key to press before it reaches a shortcut: the first shortcut
  // takes the focus when the menu opened by the keyboard
  const focusFirstShortcutOfKeyboardMenu = useCallback(
    (popup: HTMLDivElement | null): void => {
      // The popup is going away, or a pointer opened it
      if (popup === null || !isAskedByKeyboard.current) {
        return
      }
      // Base UI puts the focus on the popup in the frame after it is drawn; the first shortcut takes it in the next
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          popup.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
        })
      })
    },
    [],
  )

  // The open state starts with the quick actions out: the page asks for them as the keyboard would
  useEffect(() => {
    // Only the open state asks for the menu at the start
    if (isStartOpen && buttonRef.current !== null) {
      requestContextMenu(buttonRef.current)
    }
  }, [isStartOpen])

  const button = (
    <button
      aria-disabled={app.isUpdating === true ? true : undefined}
      className={ICON_BUTTON_CLASS}
      data-specimen-start={isFirst ? '' : undefined}
      onClick={() => {
        onLaunch(app.id)
      }}
      onKeyDown={(event) => {
        // Shift+F10 and the Menu key ask for the quick actions, which Enter and Space do not
        if (hasShortcuts && isQuickActionKey(event)) {
          event.preventDefault()
          isAskedByKeyboard.current = true
          requestContextMenu(event.currentTarget)
        }
      }}
      onKeyUp={(event) => {
        // A browser may also ask for its own context menu when the key comes up: the page has asked already, so it is stopped
        if (hasShortcuts && isQuickActionKey(event)) {
          event.preventDefault()
        }
      }}
      ref={buttonRef}
      type="button"
    >
      <IconFace app={app} />
    </button>
  )

  // An app with no shortcuts has an icon and no menu
  if (!hasShortcuts) {
    return <div>{button}</div>
  }
  return (
    <ContextMenu.Root
      onOpenChange={(isOpen) => {
        // A menu that is shut leaves no memory of how it was asked for
        if (!isOpen) {
          isAskedByKeyboard.current = false
        }
      }}
    >
      <ContextMenu.Trigger className={ICON_TRIGGER_CLASS}>
        {button}
      </ContextMenu.Trigger>
      <ContextMenu.Portal container={host}>
        <ContextMenu.Positioner>
          <ContextMenu.Popup
            className={QUICK_ACTIONS_POPUP_CLASS}
            data-specimen-overlay=""
            finalFocus={buttonRef}
            ref={focusFirstShortcutOfKeyboardMenu}
          >
            {app.actions.map((action) => (
              <ContextMenu.Item
                className={QUICK_ACTION_CLASS}
                key={action.id}
                onClick={() => {
                  onShortcut(app.id, action.id)
                }}
              >
                <QuickActionFace action={action} />
              </ContextMenu.Item>
            ))}
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}
