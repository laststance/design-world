import { Button } from '@base-ui/react/button'
import type { MouseEvent, ReactElement } from 'react'

import { listSlotsOf, slotIndexOf } from '../shared/held-rooms.ts'
import type { HeldRoom } from '../shared/held-rooms.ts'

import {
  CHILDREN_CLASS,
  GROUP_ACTIONS_CLASS,
  GROUP_HEADER_CLASS,
  HELD_ROW_CLASS,
  ICON_BUTTON_CLASS,
  MATCH_CELL_CLASS,
  NESTED_GROUP_CLASS,
} from './class-names.ts'
import { ConditionRow } from './ConditionRow.tsx'
import type { EditorAction } from './editor-state.ts'
import { MinusIcon, PlusIcon } from './icons.tsx'
import { MATCH_ITEMS, matchModeOf } from './pop-up-items.ts'
import { PopUp } from './PopUp.tsx'
import { canAddGroup, canAddRule, ROOT_ID } from './rule-model.ts'
import type { Group } from './rule-model.ts'
import { unavailableMarks } from './unavailable-marks.ts'

/** What a group needs to know about the whole rule to draw itself: the rule and the numbers that name its parts. */
interface RuleView {
  /** The root group: the whole rule. */
  readonly rule: Group
  /** Each row's number by its id. */
  readonly rowNumbers: ReadonlyMap<string, number>
  /** Each nested group's number by its id. */
  readonly groupNumbers: ReadonlyMap<string, number>
  /** Called with every change the reader makes. */
  readonly onAction: (action: EditorAction) => void
  /** The rooms that removed rows and groups still hold until the pointer is done with the editor. */
  readonly rooms: readonly HeldRoom[]
  /** Holds the room of a row or group that a pointer press removed. */
  readonly holdRoom: (room: HeldRoom) => void
}

/** What {@link GroupBlock} draws. */
interface GroupBlockProps {
  /** The group to draw. */
  readonly group: Group
  /** The whole rule and what names its parts. */
  readonly view: RuleView
  /** Called when a nested group's Remove button is pressed, so its parent list can keep its room. */
  readonly onRemoveSelf?: (event: MouseEvent<HTMLButtonElement>) => void
}

/**
 * A group of rows and its compound row: "Match [all] of the following", the group's own buttons (remove the group, add a
 * rule to it) and, under it, the rows and the groups that stand in it. The root group is drawn without a frame, and a nested
 * group stands in with a rule down its left edge. Every control is named after its group ("Match of group 1").
 *
 * The editor draws the root; a group draws each group inside it.
 *
 * @param props - The group and the view of the whole rule.
 * @returns The group.
 *
 * @example
 * ```tsx
 * <GroupBlock group={state.rule} view={view} />
 * ```
 */
export function GroupBlock({
  group,
  view,
  onRemoveSelf,
}: GroupBlockProps): ReactElement {
  const { rule, rowNumbers, groupNumbers, onAction, rooms, holdRoom } = view
  const isRoot = group.id === ROOT_ID
  const groupNumber = String(groupNumbers.get(group.id))
  const name = isRoot ? 'the rule' : `group ${groupNumber}`
  const fitsRule = canAddRule(rule)
  const slots = listSlotsOf(
    group.children,
    rooms.filter((room) => room.listId === group.id),
  )

  /**
   * Removes a direct child row or nested group, keeping its room when a pointer pressed Remove.
   *
   * @param childId - The removed row's or nested group's id.
   * @param event - The click event, whose `detail` separates pointer presses from keyboard presses.
   */
  function removeChild(
    childId: string,
    event: MouseEvent<HTMLButtonElement>,
  ): void {
    // A pointer press holds the item's room until the pointer is done with the editor; a keyboard press moves focus directly
    if (event.detail > 0) {
      const heightPx =
        event.currentTarget.closest('li')?.getBoundingClientRect().height ?? 0
      holdRoom({
        id: childId,
        listId: group.id,
        index: slotIndexOf(slots, childId),
        heightPx,
      })
    }
    onAction({ type: 'remove', id: childId })
  }

  return (
    <div
      className={isRoot ? 'flex flex-col gap-2' : NESTED_GROUP_CLASS}
      data-group-id={group.id}
    >
      <div className={GROUP_HEADER_CLASS}>
        <span>Match</span>
        <div className={MATCH_CELL_CLASS}>
          <PopUp
            focusKey={`${group.id}:match`}
            items={MATCH_ITEMS}
            label={`Match of ${name}`}
            onValueChange={(next) => {
              const match = matchModeOf(next)
              // A value that is no mode changes nothing
              if (match !== undefined) {
                onAction({ type: 'set-match', groupId: group.id, match })
              }
            }}
            value={group.match}
          />
        </div>
        <span>of the following</span>
        <div className={GROUP_ACTIONS_CLASS}>
          {isRoot ? null : (
            <Button
              aria-label={`Remove group ${groupNumber}`}
              className={ICON_BUTTON_CLASS}
              data-focus-key={`${group.id}:remove`}
              onClick={(event) => {
                // Delegate to parent list when present so the nested group's room can be held
                if (onRemoveSelf !== undefined) {
                  onRemoveSelf(event)
                  return
                }
                onAction({ type: 'remove', id: group.id })
              }}
            >
              <MinusIcon />
            </Button>
          )}
          <Button
            aria-label={`Add a rule to ${name}`}
            className={ICON_BUTTON_CLASS}
            data-focus-key={`${group.id}:add`}
            {...unavailableMarks(!fitsRule)}
            onClick={() => {
              onAction({ type: 'add-rule-to-group', groupId: group.id })
            }}
          >
            <PlusIcon />
          </Button>
        </div>
      </div>
      <ul
        aria-label={isRoot ? 'Rules' : `Rules of group ${groupNumber}`}
        className={CHILDREN_CLASS}
      >
        {slots.map((slot) =>
          // A room stands where a removed row or group stood, so the next Remove button stays clear
          slot.type === 'room' ? (
            <li
              aria-hidden="true"
              className={HELD_ROW_CLASS}
              data-room={slot.id}
              key={slot.id}
              style={{ height: slot.heightPx }}
            />
          ) : slot.item.type === 'group' ? (
            <li key={slot.item.id}>
              <GroupBlock
                group={slot.item}
                onRemoveSelf={(event) => {
                  removeChild(slot.item.id, event)
                }}
                view={view}
              />
            </li>
          ) : (
            <ConditionRow
              canAddGroup={canAddGroup(rule, slot.item.id)}
              canAddRule={fitsRule}
              condition={slot.item}
              key={slot.item.id}
              onAction={onAction}
              onRemove={(event) => {
                removeChild(slot.item.id, event)
              }}
              rowNumber={rowNumbers.get(slot.item.id) ?? 0}
            />
          ),
        )}
      </ul>
    </div>
  )
}
