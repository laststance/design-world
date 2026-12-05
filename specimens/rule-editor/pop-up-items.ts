import { CRITERIA_BY_ID, CRITERION_IDS, operatorsOf } from './criteria.ts'
import type { CriterionId, OperatorId } from './criteria.ts'
import { MATCH_MODES } from './rule-model.ts'
import type { MatchMode } from './rule-model.ts'

/** One choice of a pop-up's list: the value the editor keeps and the words the list shows. */
export interface PopUpItem {
  /** The value the editor keeps. */
  readonly value: string
  /** The words the list and the button show. */
  readonly label: string
}

/** The criteria, in the order the criterion pop-up lists them. */
export const CRITERION_ITEMS: PopUpItem[] = CRITERION_IDS.map((id) => ({
  value: id,
  label: CRITERIA_BY_ID[id].label,
}))

/** The match modes, in the order the Match pop-up lists them. */
export const MATCH_ITEMS: PopUpItem[] = MATCH_MODES.map((mode) => ({
  value: mode,
  label: mode,
}))

/**
 * Lists the operators of a criterion as the items of the operator pop-up.
 *
 * The operator pop-up of a row calls it on every render of the row.
 *
 * @param criterionId - The row's criterion.
 * @returns The items, in the order the criterion offers its operators.
 *
 * @example
 * ```ts
 * operatorItemsOf('kind') // => [{ value: 'is', label: 'is' }, { value: 'is-not', label: 'is not' }]
 * ```
 */
export function operatorItemsOf(criterionId: CriterionId): PopUpItem[] {
  return operatorsOf(criterionId).map((operator) => ({
    value: operator.id,
    label: operator.label,
  }))
}

/**
 * Lists the options of a choice criterion as the items of the value pop-up.
 *
 * The value field of a Kind or Status row calls it.
 *
 * @param criterionId - The row's criterion.
 * @returns The items; none for a criterion that is not a choice.
 *
 * @example
 * ```ts
 * choiceItemsOf('status').map((item) => item.label) // => ['Draft', 'In review', 'Published']
 * ```
 */
export function choiceItemsOf(criterionId: CriterionId): PopUpItem[] {
  return CRITERIA_BY_ID[criterionId].options.map((option) => ({
    value: option,
    label: option,
  }))
}

/**
 * Tells whether a string is the id of a criterion, so that a pop-up's value can be used as one without a cast.
 *
 * The criterion pop-up of a row calls it before it dispatches.
 *
 * @param value - What the pop-up gave.
 * @returns The criterion's id, or `undefined` for any other string.
 *
 * @example
 * ```ts
 * criterionIdOf('size') // => 'size'
 * criterionIdOf('colour') // => undefined
 * ```
 */
export function criterionIdOf(value: string): CriterionId | undefined {
  return CRITERION_IDS.find((id) => id === value)
}

/**
 * Tells whether a string is one of the operators a criterion offers, so that a pop-up's value can be used as one without a
 * cast.
 *
 * The operator pop-up of a row calls it before it dispatches.
 *
 * @param criterionId - The row's criterion.
 * @param value - What the pop-up gave.
 * @returns The operator's id, or `undefined` for any other string.
 *
 * @example
 * ```ts
 * operatorIdOf('kind', 'is-not') // => 'is-not'
 * operatorIdOf('kind', 'greater') // => undefined
 * ```
 */
export function operatorIdOf(
  criterionId: CriterionId,
  value: string,
): OperatorId | undefined {
  return operatorsOf(criterionId).find((operator) => operator.id === value)?.id
}

/**
 * Tells whether a string is a match mode, so that a pop-up's value can be used as one without a cast.
 *
 * The Match pop-up of a group calls it before it dispatches.
 *
 * @param value - What the pop-up gave.
 * @returns The mode, or `undefined` for any other string.
 *
 * @example
 * ```ts
 * matchModeOf('any') // => 'any'
 * matchModeOf('some') // => undefined
 * ```
 */
export function matchModeOf(value: string): MatchMode | undefined {
  return MATCH_MODES.find((mode) => mode === value)
}
