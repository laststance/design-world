import { countWords } from '../../lib/count-words.ts'

import { CRITERIA_BY_ID, operatorLabelOf } from './criteria.ts'
import type { SampleDocument } from './documents.ts'
import {
  conditionsOf,
  filterDocuments,
  isActive,
  statusOf,
} from './rule-model.ts'
import type { Condition, Group, MatchMode, RuleNode } from './rule-model.ts'

/** The word each match mode puts in the sentence. */
const MATCH_WORDS: Readonly<Record<MatchMode, string>> = {
  all: 'all',
  any: 'any',
  none: 'none',
}

/**
 * Writes a row's value the way the sentence shows it: words in quotes, a number with its unit, a choice as it is.
 *
 * {@link describeCondition} calls it.
 *
 * @param condition - The row.
 * @returns The value's words.
 *
 * @example
 * ```ts
 * valueTextOf({ type: 'condition', id: 'r1', criterion: 'size', operator: 'greater', value: 200, locked: false }) // => '200 KB'
 * ```
 */
export function valueTextOf(condition: Condition): string {
  const criterion = CRITERIA_BY_ID[condition.criterion]
  // Words are quoted, so that the sentence shows where they begin and end
  if (criterion.kind === 'text') {
    return `"${String(condition.value).trim()}"`
  }
  // A number carries its unit
  if (criterion.kind === 'number') {
    return criterion.unit === ''
      ? String(condition.value)
      : `${String(condition.value)} ${criterion.unit}`
  }
  return String(condition.value)
}

/**
 * Writes one row as a clause: criterion, operator and value.
 *
 * {@link describeRule} calls it.
 *
 * @param condition - The row.
 * @returns The clause.
 *
 * @example
 * ```ts
 * describeCondition({ type: 'condition', id: 'r1', criterion: 'kind', operator: 'is-not', value: 'Archive', locked: false })
 * // => 'Kind is not Archive'
 * ```
 */
export function describeCondition(condition: Condition): string {
  const criterion = CRITERIA_BY_ID[condition.criterion]
  const operator = operatorLabelOf(condition.criterion, condition.operator)
  return `${criterion.label} ${operator} ${valueTextOf(condition)}`
}

/**
 * Writes a node as a clause, or says it has none: a row that is not ready and a group with no active row are left out.
 *
 * {@link describeRule} calls it for every child.
 *
 * @param node - The row or the group.
 * @returns The clause, or `null` when the node does not filter.
 */
function describeNode(node: RuleNode): string | null {
  // A row or a group that does not filter has no part in the sentence
  if (!isActive(node)) {
    return null
  }
  // A row is one clause
  if (node.type === 'condition') {
    return describeCondition(node)
  }
  const parts = node.children.map(describeNode).filter((part) => part !== null)
  return `(${MATCH_WORDS[node.match]} of: ${parts.join('; ')})`
}

/**
 * Counts the rows that do not filter yet because their value is empty or cannot be used.
 *
 * {@link describeRule} says how many are left out.
 *
 * @param rule - The root group.
 * @returns The number of rows that are not ready.
 *
 * @example
 * ```ts
 * countUnusable({ type: 'group', id: 'root', match: 'all', children: [] }) // => 0
 * ```
 */
export function countUnusable(rule: Group): number {
  return conditionsOf(rule).filter(
    (condition) => statusOf(condition) !== 'ready',
  ).length
}

/**
 * Writes the whole rule as one plain sentence, which the page shows under the rows so that the rows can be checked
 * against words. Rows that do not filter are left out of it, and the sentence says how many.
 *
 * The specimen draws it in the "Rules as a sentence" panel on every change of the rule.
 *
 * @param rule - The root group.
 * @returns The sentence.
 *
 * @example
 * ```ts
 * describeRule({ type: 'group', id: 'root', match: 'all', children: [] }) // => 'No rule filters yet, so every file is shown.'
 * ```
 */
export function describeRule(rule: Group): string {
  const parts = rule.children.map(describeNode).filter((part) => part !== null)
  const unusable = countUnusable(rule)
  const main =
    parts.length === 0
      ? 'No rule filters yet, so every file is shown.'
      : `Show files that match ${MATCH_WORDS[rule.match]} of the following: ${parts.join('; ')}.`
  // A row that does not filter is named, so that the sentence is not taken for the whole rule
  if (unusable === 0) {
    return main
  }
  const left =
    unusable === 1
      ? '1 row is left out until its value is usable.'
      : `${String(unusable)} rows are left out until their values are usable.`
  return `${main} ${left}`
}

/**
 * Says how many files pass the rule, in the words the live region and the results heading use.
 *
 * The reducer builds its messages with it and the results panel shows it.
 *
 * @param rule - The root group.
 * @param files - The files to filter.
 * @returns "7 of 14 files match." for any count (a single file reads "1 of 14 files match.").
 *
 * @example
 * ```ts
 * summaryOf({ type: 'group', id: 'root', match: 'all', children: [] }, DOCUMENTS) // => '14 of 14 files match.'
 * ```
 */
export function summaryOf(
  rule: Group,
  files: readonly SampleDocument[],
): string {
  return `${String(filterDocuments(rule, files).length)} of ${countWords(files.length, 'file', 'files')} match.`
}
