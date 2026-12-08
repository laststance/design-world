import { Menu } from '@base-ui/react/menu'
import { Separator } from '@base-ui/react/separator'
import { Fragment, useRef } from 'react'
import type { ReactElement } from 'react'

import { returnFocusAfterClose } from '../shared/return-focus.ts'
import { rowIdOf, startMarkOf } from '../shared/sample-files.ts'
import type { SampleFile } from '../shared/sample-files.ts'

import {
  DANGER_ITEM_CLASS,
  DOTS_BUTTON_CLASS,
  MENU_ITEM_CLASS,
  MENU_POPUP_CLASS,
  NEUTRAL_ITEM_CLASS,
  POSITIONER_CLASS,
  REASON_CLASS,
  SEPARATOR_CLASS,
} from './class-names.ts'
import { DOCUMENT_ACTIONS } from './documents-model.ts'
import type { ActionId, DotsOrientation } from './documents-model.ts'
import { DotsIcon } from './DotsIcon.tsx'

/** What {@link DocumentMenu} needs of the row it stands in. */
interface DocumentMenuProps {
  /** The document the menu acts on. */
  readonly file: SampleFile
  /** Whether the menu is open. */
  readonly isOpen: boolean
  /** How the dots of the button are drawn. */
  readonly orientation: DotsOrientation
  /**
   * The element the popup is drawn in, inside the page's own landmark so that no content of the page stands outside
   * one (a menu portalled to the end of the document would); `null` until the page has drawn it, when the menu waits.
   */
  readonly container: HTMLElement | null
  /** Called when the menu opens or closes; `didChoose` is true when an item press closed it. */
  readonly onOpenChange: (isOpen: boolean, didChoose: boolean) => void
  /** Called when an item that can be chosen is chosen. */
  readonly onChoose: (action: ActionId) => void
}

/**
 * The three dots button of a document's row and the menu it opens: Rename, Duplicate, Move to, a disabled Publish that
 * says why in words, a line, and Delete in the danger colour. It is a Base UI menu, so the arrow keys, Home and End
 * move over the items, typing a letter jumps to the item that starts with it, Escape closes it and focus goes back to
 * the button, and a press outside closes it. The popup flips to the other side of the button where the screen's edge
 * leaves no room, and it never leaves the screen's width.
 *
 * Each row of the specimen draws one; its button's name says which document it acts on.
 *
 * @param props - The document, whether its menu is open, the dots' orientation, the element the popup is drawn in and
 * the two handlers.
 * @returns The button and its menu.
 *
 * @example
 * ```tsx
 * <DocumentMenu container={box} file={file} isOpen={false} orientation="horizontal" onChoose={choose} onOpenChange={change} />
 * ```
 */
export function DocumentMenu({
  file,
  isOpen,
  orientation,
  container,
  onOpenChange,
  onChoose,
}: DocumentMenuProps): ReactElement {
  const triggerRef = useRef<HTMLButtonElement>(null)
  return (
    <Menu.Root
      onOpenChange={(open, details) => {
        onOpenChange(open, details.reason === 'item-press')
      }}
      // A press on empty space moves the focus to the screen's scrolling area: once the menu is gone the button gets it back
      onOpenChangeComplete={(open) => {
        returnFocusAfterClose(open, triggerRef.current)
      }}
      // A menu that is open from the first render waits one render for the element it is drawn in
      open={isOpen && container !== null}
    >
      <Menu.Trigger
        aria-label={`More actions for ${file.name}`}
        className={DOTS_BUTTON_CLASS}
        id={rowIdOf(file.id)}
        ref={triggerRef}
        {...startMarkOf(file.id)}
      >
        <DotsIcon orientation={orientation} />
      </Menu.Trigger>
      <Menu.Portal container={container}>
        <Menu.Positioner
          align="end"
          className={POSITIONER_CLASS}
          collisionPadding={8}
          sideOffset={4}
        >
          <Menu.Popup className={MENU_POPUP_CLASS} data-specimen-overlay="">
            {DOCUMENT_ACTIONS.map((action, index) => (
              <Fragment key={action.id}>
                {/* The item that destroys stands apart, under a line */}
                {action.isDanger ? (
                  <Separator className={SEPARATOR_CLASS} />
                ) : null}
                <Menu.Item
                  className={`${MENU_ITEM_CLASS} ${action.isDanger ? DANGER_ITEM_CLASS : NEUTRAL_ITEM_CLASS}`}
                  // The first item is where the reader's work starts while the menu is open
                  data-specimen-start={index === 0 ? '' : undefined}
                  disabled={action.unavailableBecause !== null}
                  label={action.label}
                  onClick={() => {
                    onChoose(action.id)
                  }}
                >
                  {action.label}
                  {/* An item that cannot be chosen says why, so that no colour carries it alone */}
                  {action.unavailableBecause === null ? null : (
                    <span className={REASON_CLASS}>
                      {action.unavailableBecause}
                    </span>
                  )}
                </Menu.Item>
              </Fragment>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
