import { Button } from '@base-ui/react/button'
import type { ReactElement } from 'react'

import {
  CHILDREN_CLASS,
  GROUP_ACTIONS_CLASS,
  GROUP_HEADER_CLASS,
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
}

/** What {@link GroupBlock} draws. */
interface GroupBlockProps {
  /** The group to draw. */
  readonly group: Group
  /** The whole rule and what names its parts. */
  readonly view: RuleView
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
export function GroupBlock({ group, view }: GroupBlockProps): ReactElement {
  const { rule, rowNumbers, groupNumbers, onAction } = view
  const isRoot = group.id === ROOT_ID
  const groupNumber = String(groupNumbers.get(group.id))
  const name = isRoot ? 'the rule' : `group ${groupNumber}`
  const fitsRule = canAddRule(rule)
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
              onClick={() => {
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
        {group.children.map((child) =>
          child.type === 'group' ? (
            <li key={child.id}>
              <GroupBlock group={child} view={view} />
            </li>
          ) : (
            <ConditionRow
              canAddGroup={canAddGroup(rule, child.id)}
              canAddRule={fitsRule}
              condition={child}
              key={child.id}
              onAction={onAction}
              rowNumber={rowNumbers.get(child.id) ?? 0}
            />
          ),
        )}
      </ul>
    </div>
  )
}
