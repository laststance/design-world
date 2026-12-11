import { Select } from '@base-ui/react/select'
import { use } from 'react'
import type { ReactElement } from 'react'

import { holdPageAroundPress } from '../label-presses.ts'

import {
  POPUP_CLASS,
  POPUP_ITEM_CLASS,
  POPUP_POSITIONER_CLASS,
  POPUP_TRIGGER_CLASS,
} from './class-names.ts'
import { CaretsIcon, CheckIcon } from './icons.tsx'
import type { PopUpItem } from './pop-up-items.ts'
import { PortalContainerContext } from './portal-container.ts'

/** What {@link PopUp} draws. */
interface PopUpProps {
  /** The pop-up's accessible name, which says what it sets and in which row ("Operator of rule 2"). */
  readonly label: string
  /** The value of the chosen item. */
  readonly value: string
  /** The items of the list, each a value and its words. */
  readonly items: PopUpItem[]
  /** Called with the value of the item the reader chose. */
  readonly onValueChange: (value: string) => void
  /** Whether the pop-up ignores the reader; not by default. */
  readonly disabled?: boolean
  /** The `data-focus-key` that lets the editor put focus back on this pop-up; none by default. */
  readonly focusKey?: string
  /** Whether this is where the reader's work starts (`data-specimen-start`): the stage focuses it when it lets the reader in. */
  readonly isStart?: boolean
}

/**
 * A pop-up button of the rule editor: a button that shows the chosen item and opens a list of the others, built on Base UI's
 * Select so that the keyboard (Enter, Space and the arrows open it, the arrows and the first letters move through it,
 * Escape closes it and gives focus back), a screen reader (a named combobox with a listbox) and a touch screen all work.
 *
 * The criterion, the operator, a choice's value and a group's match are all this one component.
 *
 * @param props - The name, the value, the items and what to do when one is chosen.
 * @returns The pop-up button and its list.
 *
 * @example
 * ```tsx
 * <PopUp items={[{ value: 'all', label: 'all' }]} label="Match of the rule" onValueChange={setMatch} value="all" />
 * ```
 */
export function PopUp({
  label,
  value,
  items,
  onValueChange,
  disabled = false,
  focusKey,
  isStart = false,
}: PopUpProps): ReactElement {
  // The list is drawn into the editor, so that it stands inside the page's landmark
  const container = use(PortalContainerContext)
  return (
    <Select.Root
      disabled={disabled}
      items={items}
      onValueChange={(chosen) => {
        // The list holds only strings, and a reader cannot clear it, so a choice is always a string
        if (typeof chosen === 'string') {
          onValueChange(chosen)
        }
      }}
      value={value}
    >
      <Select.Trigger
        aria-label={label}
        className={POPUP_TRIGGER_CLASS}
        data-focus-key={focusKey}
        data-specimen-start={isStart ? '' : undefined}
        onClick={(event) => {
          // The list takes the focus as it opens: the page around the button stays where the press found it
          holdPageAroundPress(event.currentTarget)
        }}
      >
        <Select.Value className="truncate" />
        <Select.Icon className="shrink-0 text-neutral-300">
          <CaretsIcon size={16} />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal container={container}>
        <Select.Positioner className={POPUP_POSITIONER_CLASS} sideOffset={4}>
          {/* An open list takes Escape: the stage's frame must not read it as "leave" */}
          <Select.Popup className={POPUP_CLASS} data-specimen-overlay="">
            <Select.List className="max-h-[var(--available-height)] overflow-y-auto">
              {items.map((item) => (
                <Select.Item
                  className={POPUP_ITEM_CLASS}
                  key={item.value}
                  value={item.value}
                >
                  <Select.ItemIndicator className="col-start-1">
                    <CheckIcon size={16} />
                  </Select.ItemIndicator>
                  <Select.ItemText className="col-start-2">
                    {item.label}
                  </Select.ItemText>
                </Select.Item>
              ))}
            </Select.List>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  )
}
