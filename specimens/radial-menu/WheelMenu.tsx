import type { KeyboardEvent, ReactElement, RefObject } from 'react'

import { ITEM_CLASS, MENU_CLASS } from './wheel-class-names.ts'
import { itemsOf, positionOf } from './wheel-model.ts'
import type { WheelState } from './wheel-model.ts'

/** What {@link WheelMenu} draws and calls. */
interface WheelMenuProps {
  /** The wheel's state. */
  readonly state: WheelState
  /** Whether the items have left the centre yet. */
  readonly isOut: boolean
  /** Whether the wheel has closed and its items are on their way back: the menu then takes no focus and no press. */
  readonly isInert: boolean
  /** Where the item buttons are kept, so that the wheel can move focus to the one the keys are on. */
  readonly itemRefs: RefObject<(HTMLButtonElement | null)[]>
  /** Called with an item's id when the reader chooses it. */
  readonly onChoose: (id: string) => void
  /** Called for every key pressed inside the menu. */
  readonly onKeyDown: (event: KeyboardEvent<HTMLElement>) => void
}

/**
 * The menu of an open wheel: one button for each item, each a pill with its label, standing in its place round the
 * centre (the item the keys are on takes the tab stop, the others do not). The items sit on the centre with no opacity
 * until `isOut` says they may travel to their places, and go back the same way once it says they may not.
 *
 * Drawn by the wheel's main component while the wheel is open and while its items go back after it closes.
 *
 * @param props - The state, whether the items are out, whether the menu is inert, the refs, and the two handlers.
 * @returns The menu.
 *
 * @example
 * ```tsx
 * <WheelMenu isInert={false} isOut itemRefs={itemRefs} onChoose={choose} onKeyDown={keys} state={state} />
 * ```
 */
export function WheelMenu({
  state,
  isOut,
  isInert,
  itemRefs,
  onChoose,
  onKeyDown,
}: WheelMenuProps): ReactElement {
  return (
    <div
      aria-label="Tools"
      className={MENU_CLASS}
      inert={isInert}
      onKeyDown={onKeyDown}
      role="menu"
    >
      {itemsOf(state.arc).map((item, index) => {
        const place = positionOf(state.arc, index)
        return (
          <button
            className={`${ITEM_CLASS} ${isOut ? 'opacity-100' : 'opacity-0'}`}
            key={item.id}
            onClick={() => {
              onChoose(item.id)
            }}
            ref={(node) => {
              itemRefs.current[index] = node
            }}
            role="menuitem"
            style={{
              translate: isOut ? `${place.x}px ${place.y}px` : '0px 0px',
            }}
            tabIndex={index === state.active ? 0 : -1}
            type="button"
          >
            {item.label}
          </button>
        )
      })}
    </div>
  )
}
