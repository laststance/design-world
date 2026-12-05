import type { CriterionId, OperatorId } from './criteria.ts'
import { ROOT_ID } from './rule-model.ts'
import type { Condition, Group, MatchMode, RuleValue } from './rule-model.ts'

/** The ids of the examples the "Start from" buttons load, in the order the buttons stand. */
export const EXAMPLE_IDS = [
  'empty',
  'one',
  'several',
  'nested',
  'invalid',
  'none-match',
  'locked',
] as const

/** The id of one example. */
export type ExampleId = (typeof EXAMPLE_IDS)[number]

/**
 * Makes a row for an example, with the id the example gives it.
 *
 * The examples below call it.
 *
 * @param id - The row's id.
 * @param criterion - What the row checks.
 * @param operator - How it compares.
 * @param value - What it compares to.
 * @param locked - Whether the folder sets the row; not by default.
 * @returns The row.
 */
function row(
  id: string,
  criterion: CriterionId,
  operator: OperatorId,
  value: RuleValue,
  locked = false,
): Condition {
  return { type: 'condition', id, criterion, operator, value, locked }
}

/**
 * Makes a group for an example.
 *
 * The examples below call it.
 *
 * @param id - The group's id.
 * @param match - What the group asks of its rows.
 * @param children - The rows and groups under it.
 * @returns The group.
 */
function group(
  id: string,
  match: MatchMode,
  children: readonly (Condition | Group)[],
): Group {
  return { type: 'group', id, match, children }
}

/** One example: the words of its button, a sentence for the live region, and the rule it loads. */
interface Example {
  /** The words of the button that loads the example. */
  readonly label: string
  /** The rule the example loads. */
  readonly rule: Group
}

/**
 * The seven rules the buttons load. Each shows one state of the editor that the others do not: no rule, one row, several
 * rows, a nested group, a value that cannot be used, a rule no file passes, and a row the folder has locked.
 *
 * The specimen starts on `nested`, and loads another when a button is pressed ({@link exampleRuleOf}).
 */
export const EXAMPLES: Readonly<Record<ExampleId, Example>> = {
  empty: {
    label: 'No rules',
    rule: group(ROOT_ID, 'all', []),
  },
  one: {
    label: 'One rule',
    rule: group(ROOT_ID, 'all', [row('r1', 'name', 'contains', 'report')]),
  },
  several: {
    label: 'Several rules',
    rule: group(ROOT_ID, 'all', [
      row('r1', 'kind', 'is', 'Document'),
      row('r2', 'size', 'greater', 20),
      row('r3', 'status', 'is-not', 'Draft'),
    ]),
  },
  nested: {
    label: 'Nested group',
    rule: group(ROOT_ID, 'all', [
      row('r1', 'kind', 'is-not', 'Archive'),
      row('r2', 'edited', 'less', 30),
      group('g1', 'any', [
        row('r3', 'tag', 'is', 'urgent'),
        row('r4', 'status', 'is', 'Draft'),
      ]),
    ]),
  },
  invalid: {
    label: 'Value that fails',
    rule: group(ROOT_ID, 'all', [
      row('r1', 'kind', 'is', 'Slides'),
      row('r2', 'size', 'greater', -5),
    ]),
  },
  'none-match': {
    label: 'No file matches',
    rule: group(ROOT_ID, 'all', [
      row('r1', 'kind', 'is', 'Archive'),
      row('r2', 'status', 'is', 'Draft'),
      row('r3', 'edited', 'less', 30),
    ]),
  },
  locked: {
    label: 'Locked rule',
    rule: group(ROOT_ID, 'all', [
      row('r1', 'kind', 'is-not', 'Archive', true),
      row('r2', 'name', 'contains', 'sheet'),
    ]),
  },
}

/**
 * Gives the rule an example loads.
 *
 * The reducer calls it for a press on a "Start from" button and for the first state of the specimen.
 *
 * @param exampleId - The example's id.
 * @returns The example's rule.
 *
 * @example
 * ```ts
 * exampleRuleOf('one').children.length // => 1
 * ```
 */
export function exampleRuleOf(exampleId: ExampleId): Group {
  return EXAMPLES[exampleId].rule
}
