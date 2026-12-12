import { Button } from '@base-ui/react/button'
import type { MouseEvent, ReactElement } from 'react'

import {
  ERROR_CLASS,
  HINT_CLASS,
  ICON_BUTTON_CLASS,
  ROW_ACTIONS_CLASS,
  ROW_CLASS,
  ROW_NOTE_CLASS,
  ROW_TAIL_CLASS,
  VALUE_CELL_CLASS,
} from './class-names.ts'
import type { EditorAction } from './editor-state.ts'
import { GroupIcon, MinusIcon, PlusIcon } from './icons.tsx'
import {
  CRITERION_ITEMS,
  criterionIdOf,
  operatorIdOf,
  operatorItemsOf,
} from './pop-up-items.ts'
import { PopUp } from './PopUp.tsx'
import { problemOf, statusOf } from './rule-model.ts'
import type { Condition } from './rule-model.ts'
import { unavailableMarks } from './unavailable-marks.ts'
import { ValueField } from './ValueField.tsx'

/** What {@link ConditionRow} draws. */
interface ConditionRowProps {
  /** The row. */
  readonly condition: Condition
  /** The row's number in reading order, which names each of its controls. */
  readonly rowNumber: number
  /** Whether another row fits (the rule is not full). */
  readonly canAddRule: boolean
  /** Whether a group fits after this row (the rule is not full and the group would not stand too deep). */
  readonly canAddGroup: boolean
  /** Called with every change the reader makes in the row. */
  readonly onAction: (action: EditorAction) => void
  /** Called when Remove is pressed, with the press event so a pointer removal can keep the row's room. */
  readonly onRemove: (event: MouseEvent<HTMLButtonElement>) => void
}

/**
 * One row of the rule: a pop-up for the criterion, a second for the operator, a field for the value and, at the end, the
 * buttons that remove the row, add a rule under it and add a group under it. Each control is named after the row's number ("Operator of
 * rule 2"). A value that cannot be used says why in words under the field, and a value still empty says the row filters
 * nothing yet. A locked row has every control disabled except the two add buttons, and says Locked in words.
 *
 * Every row of every group of the editor draws one.
 *
 * @param props - The row, its number, whether the add buttons fit and where its changes go.
 * @returns The row's list item.
 *
 * @example
 * ```tsx
 * <ConditionRow canAddGroup canAddRule condition={row} onAction={act} rowNumber={1} />
 * ```
 */
export function ConditionRow({
  condition,
  rowNumber,
  canAddRule,
  canAddGroup,
  onAction,
  onRemove,
}: ConditionRowProps): ReactElement {
  const number = String(rowNumber)
  const problem = problemOf(condition)
  const status = statusOf(condition)
  const noteId = `note-${condition.id}`
  // Words only appear when the row has something to say about its value
  const hasNote = problem !== null || status === 'needs-value'
  return (
    <li
      className={ROW_CLASS}
      data-condition-id={condition.id}
      data-invalid={problem === null ? undefined : ''}
      data-locked={condition.locked ? '' : undefined}
      data-status={status}
    >
      <PopUp
        disabled={condition.locked}
        focusKey={`${condition.id}:criterion`}
        isStart={rowNumber === 1}
        items={CRITERION_ITEMS}
        label={`Criterion of rule ${number}`}
        onValueChange={(next) => {
          const criterion = criterionIdOf(next)
          // A value that is no criterion's id changes nothing
          if (criterion !== undefined) {
            onAction({ type: 'set-criterion', id: condition.id, criterion })
          }
        }}
        value={condition.criterion}
      />
      <PopUp
        disabled={condition.locked}
        items={operatorItemsOf(condition.criterion)}
        label={`Operator of rule ${number}`}
        onValueChange={(next) => {
          const operator = operatorIdOf(condition.criterion, next)
          // A value that is none of the criterion's operators changes nothing
          if (operator !== undefined) {
            onAction({ type: 'set-operator', id: condition.id, operator })
          }
        }}
        value={condition.operator}
      />
      <div className={ROW_TAIL_CLASS}>
        <div className={VALUE_CELL_CLASS}>
          <ValueField
            condition={condition}
            isInvalid={problem !== null}
            noteId={hasNote ? noteId : undefined}
            onValueChange={(value) => {
              onAction({ type: 'set-value', id: condition.id, value })
            }}
            rowNumber={rowNumber}
          />
          {problem === null ? null : (
            <p className={ERROR_CLASS} id={noteId}>
              {problem}
            </p>
          )}
          {status === 'needs-value' ? (
            <p className={HINT_CLASS} id={noteId}>
              No value yet, so this rule filters nothing.
            </p>
          ) : null}
        </div>
        <div className={ROW_ACTIONS_CLASS}>
          <Button
            aria-label={`Remove rule ${number}`}
            className={ICON_BUTTON_CLASS}
            data-focus-key={`${condition.id}:remove`}
            disabled={condition.locked}
            onClick={onRemove}
          >
            <MinusIcon />
          </Button>
          <Button
            aria-label={`Add a rule below rule ${number}`}
            className={ICON_BUTTON_CLASS}
            {...unavailableMarks(!canAddRule)}
            onClick={() => {
              onAction({ type: 'add-rule', afterId: condition.id })
            }}
          >
            <PlusIcon />
          </Button>
          <Button
            aria-label={`Add a group below rule ${number}`}
            className={ICON_BUTTON_CLASS}
            {...unavailableMarks(!canAddGroup)}
            onClick={() => {
              onAction({ type: 'add-group', afterId: condition.id })
            }}
          >
            <GroupIcon />
          </Button>
        </div>
      </div>
      {condition.locked ? (
        <p className={ROW_NOTE_CLASS}>
          Locked: the folder sets this rule, so it cannot be changed or removed.
        </p>
      ) : null}
    </li>
  )
}
