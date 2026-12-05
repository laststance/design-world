import { KINDS, STATUSES } from './documents.ts'

/** The ids of the things a row can check, in the order the criterion pop-up lists them. */
export const CRITERION_IDS = [
  'name',
  'kind',
  'status',
  'size',
  'edited',
  'tag',
] as const

/** The id of one thing a row can check. */
export type CriterionId = (typeof CRITERION_IDS)[number]

/** How a criterion's value is entered: typed words, one choice from a list, or a whole number. */
type ValueKind = 'text' | 'choice' | 'number'

/** The ids of every way a row can compare, over all three kinds of value. */
export type OperatorId =
  | 'contains'
  | 'not-contains'
  | 'begins-with'
  | 'ends-with'
  | 'is'
  | 'is-not'
  | 'greater'
  | 'less'

/** One way to compare: its id and the words the operator pop-up and the sentence use. */
interface Operator {
  /** The operator's id. */
  readonly id: OperatorId
  /** The words of the operator, which read after the criterion's name ("Name contains ..."). */
  readonly label: string
}

/** The operators of each kind of value, in the order the operator pop-up lists them. */
const OPERATORS_BY_KIND: Readonly<Record<ValueKind, readonly Operator[]>> = {
  text: [
    { id: 'contains', label: 'contains' },
    { id: 'not-contains', label: 'does not contain' },
    { id: 'begins-with', label: 'begins with' },
    { id: 'ends-with', label: 'ends with' },
    { id: 'is', label: 'is' },
  ],
  choice: [
    { id: 'is', label: 'is' },
    { id: 'is-not', label: 'is not' },
  ],
  number: [
    { id: 'greater', label: 'is greater than' },
    { id: 'less', label: 'is less than' },
    { id: 'is', label: 'is' },
  ],
}

/** One thing a row can check about a file, and how its value is entered. */
interface Criterion {
  /** The criterion's id. */
  readonly id: CriterionId
  /** The words of the criterion, as the pop-up and the sentence show them. */
  readonly label: string
  /** How the value is entered, which decides the operators and the kind of value field. */
  readonly kind: ValueKind
  /** For a choice: the options in the order the value pop-up lists them; none for the other kinds. */
  readonly options: readonly string[]
  /** For a number: the unit written after the value; none for the other kinds. */
  readonly unit: string
  /** For a number: the least value that is allowed. */
  readonly min: number
  /** For a number: the greatest value that is allowed. */
  readonly max: number
}

/** The largest size, in kilobytes, a Size rule accepts: one gigabyte. */
const MAX_SIZE_KB = 1_000_000

/** The largest number of days a Days since edit rule accepts: about ten years. */
const MAX_DAYS = 3650

/** Every criterion by its id. A record over the ids, so that a missing criterion is a type error. */
export const CRITERIA_BY_ID: Readonly<Record<CriterionId, Criterion>> = {
  name: {
    id: 'name',
    label: 'Name',
    kind: 'text',
    options: [],
    unit: '',
    min: 0,
    max: 0,
  },
  kind: {
    id: 'kind',
    label: 'Kind',
    kind: 'choice',
    options: KINDS,
    unit: '',
    min: 0,
    max: 0,
  },
  status: {
    id: 'status',
    label: 'Status',
    kind: 'choice',
    options: STATUSES,
    unit: '',
    min: 0,
    max: 0,
  },
  size: {
    id: 'size',
    label: 'Size',
    kind: 'number',
    options: [],
    unit: 'KB',
    min: 0,
    max: MAX_SIZE_KB,
  },
  edited: {
    id: 'edited',
    label: 'Days since edit',
    kind: 'number',
    options: [],
    unit: 'days',
    min: 0,
    max: MAX_DAYS,
  },
  tag: {
    id: 'tag',
    label: 'Tag',
    kind: 'text',
    options: [],
    unit: '',
    min: 0,
    max: 0,
  },
}

/**
 * Gives the operators a criterion offers, which depend only on how its value is entered.
 *
 * The operator pop-up of each row and the model's checks that an operator fits its criterion call it.
 *
 * @param criterionId - The criterion's id.
 * @returns The operators, in the order the pop-up lists them.
 *
 * @example
 * ```ts
 * operatorsOf('kind').map((operator) => operator.label) // => ['is', 'is not']
 * ```
 */
export function operatorsOf(criterionId: CriterionId): readonly Operator[] {
  return OPERATORS_BY_KIND[CRITERIA_BY_ID[criterionId].kind]
}

/**
 * Gives the words an operator is shown with, for a criterion.
 *
 * The sentence of the rules and the unit tests call it.
 *
 * @param criterionId - The criterion the operator belongs to.
 * @param operatorId - The operator's id.
 * @returns The operator's words, or the id itself for an operator the criterion does not offer.
 *
 * @example
 * ```ts
 * operatorLabelOf('size', 'greater') // => 'is greater than'
 * ```
 */
export function operatorLabelOf(
  criterionId: CriterionId,
  operatorId: OperatorId,
): string {
  return (
    operatorsOf(criterionId).find((operator) => operator.id === operatorId)
      ?.label ?? operatorId
  )
}
