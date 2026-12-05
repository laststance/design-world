import { CRITERIA_BY_ID, operatorsOf } from './criteria.ts'
import type { CriterionId, OperatorId } from './criteria.ts'
import type { SampleDocument } from './documents.ts'

/** The id of the group at the top of every rule: the compound row all the other rows stand under. */
export const ROOT_ID = 'root'

/** The most rows (conditions) a rule holds, so that the editor stays a screen and the add buttons can say "full". */
export const MAX_RULES = 10

/** How deep a group may stand below the root: a group in the root is level 1, a group in that one level 2. */
const MAX_GROUP_LEVEL = 2

/** What a group asks of its rows: all of them, any of them, or none of them. */
export type MatchMode = 'all' | 'any' | 'none'

/** The match modes, in the order the Match pop-up lists them. */
export const MATCH_MODES: readonly MatchMode[] = ['all', 'any', 'none']

/** What a row's value holds: words, a choice, a number, or nothing yet. */
export type RuleValue = string | number | null

/** One row: a criterion, an operator and a value. */
export interface Condition {
  /** Marks the node as a row. */
  readonly type: 'condition'
  /** The row's id, unique in the rule. */
  readonly id: string
  /** What the row checks. */
  readonly criterion: CriterionId
  /** How the row compares. */
  readonly operator: OperatorId
  /** What the row compares to. */
  readonly value: RuleValue
  /** Whether the row is set by the folder: its controls are disabled and it cannot be removed. */
  readonly locked: boolean
}

/** A compound row: rows (and groups) that stand under it, indented, and the rule they must follow together. */
export interface Group {
  /** Marks the node as a group. */
  readonly type: 'group'
  /** The group's id, unique in the rule; the root's is {@link ROOT_ID}. */
  readonly id: string
  /** Whether all, any or none of the group's usable rows must match. */
  readonly match: MatchMode
  /** The rows and groups under the group, top to bottom. */
  readonly children: readonly RuleNode[]
}

/** A row or a group. */
export type RuleNode = Condition | Group

/** Where a row's value stands: ready to filter with, still empty, or not usable. */
type ConditionStatus = 'ready' | 'needs-value' | 'invalid'

/**
 * Gives the value a row starts with when its criterion is chosen: nothing typed, the first option, or no number.
 *
 * {@link newCondition} and {@link setCriterion} call it.
 *
 * @param criterionId - The criterion.
 * @returns `''` for words, the first option for a choice, `null` for a number.
 *
 * @example
 * ```ts
 * defaultValueOf('kind') // => 'Document'
 * ```
 */
export function defaultValueOf(criterionId: CriterionId): RuleValue {
  const criterion = CRITERIA_BY_ID[criterionId]
  // A choice starts on its first option, so that it is never empty
  if (criterion.kind === 'choice') {
    return criterion.options[0] ?? ''
  }
  // A number starts empty, because no number is a fair guess
  if (criterion.kind === 'number') {
    return null
  }
  return ''
}

/**
 * Makes a row the way the add buttons make it: a Name that contains nothing yet.
 *
 * The reducer calls it for each row it adds.
 *
 * @param id - The new row's id.
 * @returns The row.
 *
 * @example
 * ```ts
 * newCondition('r5') // => { type: 'condition', id: 'r5', criterion: 'name', operator: 'contains', value: '', locked: false }
 * ```
 */
export function newCondition(id: string): Condition {
  return {
    type: 'condition',
    id,
    criterion: 'name',
    operator: 'contains',
    value: defaultValueOf('name'),
    locked: false,
  }
}

/**
 * Tells how far a row's value can be used: a number must be whole and inside its range, words must not be blank, and a
 * choice must be one of the options.
 *
 * {@link isActive}, {@link problemOf} and the sentence of the rules call it.
 *
 * @param condition - The row.
 * @returns `'ready'` when the row filters, `'needs-value'` when nothing is entered yet, `'invalid'` when the value is
 * entered but cannot be used.
 *
 * @example
 * ```ts
 * statusOf({ ...newCondition('r1'), value: 'report' }) // => 'ready'
 * statusOf(newCondition('r1')) // => 'needs-value'
 * ```
 */
export function statusOf(condition: Condition): ConditionStatus {
  const criterion = CRITERIA_BY_ID[condition.criterion]
  const { value } = condition
  // Words: blank is not an entry yet, anything else is usable
  if (criterion.kind === 'text') {
    return typeof value === 'string' && value.trim() !== ''
      ? 'ready'
      : 'needs-value'
  }
  // A choice is usable when it is one of the criterion's options
  if (criterion.kind === 'choice') {
    return typeof value === 'string' && criterion.options.includes(value)
      ? 'ready'
      : 'invalid'
  }
  // A number that was never typed is empty, not wrong
  if (typeof value !== 'number') {
    return 'needs-value'
  }
  // A number must be whole and inside the criterion's range
  return Number.isInteger(value) &&
    value >= criterion.min &&
    value <= criterion.max
    ? 'ready'
    : 'invalid'
}

/**
 * Writes the sentence that says why a row's value cannot be used, for the field's error message.
 *
 * The value field shows it under the field and points to it, so that a screen reader reads it with the field.
 *
 * @param condition - The row.
 * @returns The sentence, or `null` while the value is usable or still empty.
 *
 * @example
 * ```ts
 * problemOf({ ...newCondition('r1'), criterion: 'size', operator: 'greater', value: -5 })
 * // => 'Size must be a whole number from 0 to 1,000,000 KB.'
 * ```
 */
export function problemOf(condition: Condition): string | null {
  // Only a value that was entered and cannot be used is a problem
  if (statusOf(condition) !== 'invalid') {
    return null
  }
  const criterion = CRITERIA_BY_ID[condition.criterion]
  const unit = criterion.unit === '' ? '' : ` ${criterion.unit}`
  return `${criterion.label} must be a whole number from ${criterion.min.toLocaleString('en-US')} to ${criterion.max.toLocaleString('en-US')}${unit}.`
}

/**
 * Tells whether a node takes part in the filtering: a row with a usable value, or a group with such a row somewhere
 * under it. A row that is empty or invalid, and a group with none, is left out as if it were not there.
 *
 * {@link matchesNode} and the counts call it.
 *
 * @param node - The row or the group.
 * @returns Whether it filters.
 *
 * @example
 * ```ts
 * isActive(newCondition('r1')) // => false
 * ```
 */
export function isActive(node: RuleNode): boolean {
  // A group filters when one of its rows does
  if (node.type === 'group') {
    return node.children.some(isActive)
  }
  return statusOf(node) === 'ready'
}

/**
 * Compares words with a row's words the way the Name and Tag pop-ups mean it: without regard to letter case, and over
 * every text the file has for the criterion (one name, or several tags).
 *
 * {@link matchesCondition} calls it.
 *
 * @param operator - The operator.
 * @param texts - The file's words for the criterion.
 * @param typed - What the row holds.
 * @returns Whether the file passes the row.
 */
function textPasses(
  operator: OperatorId,
  texts: readonly string[],
  typed: string,
): boolean {
  const wanted = typed.trim().toLowerCase()
  const lowered = texts.map((text) => text.toLowerCase())
  // Each operator reads the file's words its own way
  switch (operator) {
    case 'contains':
      return lowered.some((text) => text.includes(wanted))
    case 'not-contains':
      return !lowered.some((text) => text.includes(wanted))
    case 'begins-with':
      return lowered.some((text) => text.startsWith(wanted))
    case 'ends-with':
      return lowered.some((text) => text.endsWith(wanted))
    case 'is':
      return lowered.includes(wanted)
    default:
      // An operator that words do not offer passes nothing
      return false
  }
}

/**
 * Compares a number of a file with a row's number.
 *
 * {@link matchesCondition} calls it.
 *
 * @param operator - The operator.
 * @param actual - The file's number.
 * @param wanted - The row's number.
 * @returns Whether the file passes the row.
 */
function numberPasses(
  operator: OperatorId,
  actual: number,
  wanted: number,
): boolean {
  // Each operator reads the numbers its own way
  switch (operator) {
    case 'greater':
      return actual > wanted
    case 'less':
      return actual < wanted
    case 'is':
      return actual === wanted
    default:
      // An operator that numbers do not offer passes nothing
      return false
  }
}

/**
 * Tells whether a file passes one row. A row that is not ready passes every file, because it does not filter.
 *
 * {@link matchesNode} calls it.
 *
 * @param condition - The row.
 * @param file - The file.
 * @returns Whether the file passes the row.
 *
 * @example
 * ```ts
 * matchesCondition({ ...newCondition('r1'), value: 'report' }, DOCUMENTS[0]) // => true
 * ```
 */
export function matchesCondition(
  condition: Condition,
  file: SampleDocument,
): boolean {
  // A row without a usable value does not filter
  if (statusOf(condition) !== 'ready') {
    return true
  }
  const { value, operator } = condition
  // The file's own value for the criterion is read by the way the criterion is entered
  switch (condition.criterion) {
    case 'name':
      return textPasses(operator, [file.name], String(value))
    case 'tag':
      return textPasses(operator, file.tags, String(value))
    case 'kind':
      return (file.kind === value) === (operator === 'is')
    case 'status':
      return (file.status === value) === (operator === 'is')
    case 'size':
      return numberPasses(operator, file.sizeKb, Number(value))
    case 'edited':
      return numberPasses(operator, file.daysSinceEdit, Number(value))
  }
}

/**
 * Tells whether a file passes a row or a group. A group asks all, any or none of its active rows; a group with no active
 * row passes every file.
 *
 * {@link filterDocuments} calls it for the root.
 *
 * @param node - The row or the group.
 * @param file - The file.
 * @returns Whether the file passes.
 *
 * @example
 * ```ts
 * matchesNode({ type: 'group', id: 'root', match: 'all', children: [] }, DOCUMENTS[0]) // => true
 * ```
 */
export function matchesNode(node: RuleNode, file: SampleDocument): boolean {
  // A row compares itself
  if (node.type === 'condition') {
    return matchesCondition(node, file)
  }
  const active = node.children.filter(isActive)
  // A group with nothing to ask lets every file through
  if (active.length === 0) {
    return true
  }
  // The group's mode says how many of its active rows must pass
  if (node.match === 'all') {
    return active.every((child) => matchesNode(child, file))
  }
  // Any: one passing row is enough
  if (node.match === 'any') {
    return active.some((child) => matchesNode(child, file))
  }
  return !active.some((child) => matchesNode(child, file))
}

/**
 * Keeps the files that pass the rule, in their own order.
 *
 * The specimen calls it on every change of the rule to list the results.
 *
 * @param rule - The root group.
 * @param files - The files to filter.
 * @returns The files that pass.
 *
 * @example
 * ```ts
 * filterDocuments({ type: 'group', id: 'root', match: 'all', children: [] }, DOCUMENTS).length // => 14
 * ```
 */
export function filterDocuments(
  rule: Group,
  files: readonly SampleDocument[],
): SampleDocument[] {
  return files.filter((file) => matchesNode(rule, file))
}

/**
 * Lists every row of the rule in reading order, groups opened where they stand.
 *
 * {@link rowNumbers}, {@link countConditions} and the sentence call it.
 *
 * @param group - The group to read.
 * @returns The rows, top to bottom.
 *
 * @example
 * ```ts
 * conditionsOf({ type: 'group', id: 'root', match: 'all', children: [] }) // => []
 * ```
 */
export function conditionsOf(group: Group): Condition[] {
  return group.children.flatMap((child) =>
    child.type === 'group' ? conditionsOf(child) : [child],
  )
}

/**
 * Counts the rows of the rule, at every depth.
 *
 * The add buttons ask whether the rule is full ({@link MAX_RULES}).
 *
 * @param rule - The root group.
 * @returns The number of rows.
 *
 * @example
 * ```ts
 * countConditions({ type: 'group', id: 'root', match: 'all', children: [] }) // => 0
 * ```
 */
export function countConditions(rule: Group): number {
  return conditionsOf(rule).length
}

/**
 * Numbers the rows 1, 2, 3 in reading order, which is how every control names its row ("Operator of rule 2").
 *
 * The rows and the messages call it.
 *
 * @param rule - The root group.
 * @returns Each row's number by its id.
 *
 * @example
 * ```ts
 * rowNumbers({ type: 'group', id: 'root', match: 'all', children: [newCondition('r1')] }).get('r1') // => 1
 * ```
 */
export function rowNumbers(rule: Group): ReadonlyMap<string, number> {
  return new Map(
    conditionsOf(rule).map((condition, index) => [condition.id, index + 1]),
  )
}

/**
 * Lists every group of the rule below the root in reading order.
 *
 * {@link groupNumbers} calls it.
 *
 * @param group - The group to read.
 * @returns The nested groups, top to bottom, each before the groups inside it.
 */
function nestedGroupsOf(group: Group): Group[] {
  return group.children.flatMap((child) =>
    child.type === 'group' ? [child, ...nestedGroupsOf(child)] : [],
  )
}

/**
 * Numbers the nested groups 1, 2, 3 in reading order, which is how their controls are named ("Match of group 1").
 *
 * The group blocks and the messages call it.
 *
 * @param rule - The root group.
 * @returns Each nested group's number by its id.
 *
 * @example
 * ```ts
 * groupNumbers({ type: 'group', id: 'root', match: 'all', children: [] }).size // => 0
 * ```
 */
export function groupNumbers(rule: Group): ReadonlyMap<string, number> {
  return new Map(
    nestedGroupsOf(rule).map((group, index) => [group.id, index + 1]),
  )
}

/**
 * Finds a node by its id, at any depth.
 *
 * The operations and the focus rules call it.
 *
 * @param node - Where to look, the node itself included.
 * @param id - The node's id.
 * @returns The node, or `undefined` when no node has the id.
 *
 * @example
 * ```ts
 * findNode({ type: 'group', id: 'root', match: 'all', children: [] }, 'root')?.type // => 'group'
 * ```
 */
export function findNode(node: RuleNode, id: string): RuleNode | undefined {
  // The node itself may be the one asked for
  if (node.id === id) {
    return node
  }
  // A row has nothing under it to look through
  if (node.type === 'condition') {
    return undefined
  }
  // Each child is searched in turn
  for (const child of node.children) {
    const found = findNode(child, id)
    // A node below holds it
    if (found !== undefined) {
      return found
    }
  }
  return undefined
}

/** Where a node stands: the group that holds it and its place among that group's children. */
interface Place {
  /** The group that holds the node. */
  readonly parent: Group
  /** The node's index among the parent's children. */
  readonly index: number
}

/**
 * Finds the group that holds a node and the node's place in it.
 *
 * The focus rules and the depth check call it.
 *
 * @param group - Where to look.
 * @param id - The node's id.
 * @returns The place, or `undefined` for the root and for an id no node has.
 *
 * @example
 * ```ts
 * placeOf({ type: 'group', id: 'root', match: 'all', children: [newCondition('r1')] }, 'r1')?.index // => 0
 * ```
 */
export function placeOf(group: Group, id: string): Place | undefined {
  const index = group.children.findIndex((child) => child.id === id)
  // The node is one of this group's children
  if (index >= 0) {
    return { parent: group, index }
  }
  // Each group below is searched in turn
  for (const child of group.children) {
    const found = child.type === 'group' ? placeOf(child, id) : undefined
    // A group below holds it
    if (found !== undefined) {
      return found
    }
  }
  return undefined
}

/**
 * Counts how many groups stand between the root and a node: 0 for a row of the root, 1 for a row of a group in the root.
 *
 * The add-group check and the indentation of the rows call it.
 *
 * @param rule - The root group.
 * @param id - The node's id.
 * @returns The depth; 0 for an id no node has.
 *
 * @example
 * ```ts
 * depthOf({ type: 'group', id: 'root', match: 'all', children: [newCondition('r1')] }, 'r1') // => 0
 * ```
 */
export function depthOf(rule: Group, id: string): number {
  const place = placeOf(rule, id)
  // The root, and an id that is not there, stand at the top
  if (place === undefined) {
    return 0
  }
  return place.parent.id === rule.id ? 0 : 1 + depthOf(rule, place.parent.id)
}

/**
 * Tells whether another row fits: the rule is not full.
 *
 * The add buttons are disabled while it is false.
 *
 * @param rule - The root group.
 * @returns Whether a row can be added.
 *
 * @example
 * ```ts
 * canAddRule({ type: 'group', id: 'root', match: 'all', children: [] }) // => true
 * ```
 */
export function canAddRule(rule: Group): boolean {
  return countConditions(rule) < MAX_RULES
}

/**
 * Tells whether a group fits after a row: the rule is not full, and the new group would not stand deeper than
 * {@link MAX_GROUP_LEVEL}.
 *
 * The add-group buttons are disabled while it is false.
 *
 * @param rule - The root group.
 * @param afterId - The row the group would come after.
 * @returns Whether a group can be added there.
 *
 * @example
 * ```ts
 * canAddGroup({ type: 'group', id: 'root', match: 'all', children: [newCondition('r1')] }, 'r1') // => true
 * ```
 */
export function canAddGroup(rule: Group, afterId: string): boolean {
  // The new group stands one level below the group that holds the row
  return canAddRule(rule) && depthOf(rule, afterId) + 1 <= MAX_GROUP_LEVEL
}

/**
 * Rebuilds a group with a change applied to the one node that has an id. Nothing is changed in place: every group on the
 * way down to a changed node is a new object, and what the change does not reach is shared. A change that alters nothing
 * gives the very same group back.
 *
 * The operations below call it.
 *
 * @param group - The group to rebuild.
 * @param id - The id of the node to change.
 * @param change - Gives the nodes that replace the one with the id: none removes it, two or more insert.
 * @returns The new group.
 */
function rebuild(
  group: Group,
  id: string,
  change: (node: RuleNode) => readonly RuleNode[],
): Group {
  const children = group.children.flatMap((child): readonly RuleNode[] => {
    // The node to change
    if (child.id === id) {
      return change(child)
    }
    // A group on the way down is rebuilt; a row is shared
    return child.type === 'group' ? [rebuild(child, id, change)] : [child]
  })
  // Nothing changed below: the very same group goes back, so that a caller can tell an edit that did nothing
  if (
    children.length === group.children.length &&
    children.every((child, index) => child === group.children[index])
  ) {
    return group
  }
  return { ...group, children }
}

/**
 * Drops every group below the root that has no child left, from the bottom up, so that a group whose last row was removed
 * goes with it.
 *
 * {@link removeNode} calls it.
 *
 * @param group - The group to tidy.
 * @returns The group without empty groups below it.
 */
function withoutEmptyGroups(group: Group): Group {
  const children = group.children.flatMap((child): readonly RuleNode[] => {
    // A row stays as it is
    if (child.type === 'condition') {
      return [child]
    }
    const tidy = withoutEmptyGroups(child)
    return tidy.children.length === 0 ? [] : [tidy]
  })
  return { ...group, children }
}

/**
 * Adds a new row after another row, in the same group.
 *
 * The plus button at the end of a row calls it, through the reducer.
 *
 * @param rule - The root group.
 * @param afterId - The row the new one goes under.
 * @param newId - The new row's id.
 * @returns The new rule; the same one when no node has `afterId`.
 *
 * @example
 * ```ts
 * addConditionAfter(rule, 'r1', 'r2') // => the rule with a new Name row right under r1
 * ```
 */
export function addConditionAfter(
  rule: Group,
  afterId: string,
  newId: string,
): Group {
  // An id that is no node's leaves the rule as it is
  if (findNode(rule, afterId) === undefined) {
    return rule
  }
  return rebuild(rule, afterId, (node) => [node, newCondition(newId)])
}

/**
 * Adds a new row at the end of a group.
 *
 * The plus button of a group's own row and the add button of the empty list call it, through the reducer.
 *
 * @param rule - The root group.
 * @param groupId - The group that takes the row.
 * @param newId - The new row's id.
 * @returns The new rule; the same one when no group has `groupId`.
 *
 * @example
 * ```ts
 * addConditionToGroup(rule, 'root', 'r9') // => the rule with a new Name row last in the root
 * ```
 */
export function addConditionToGroup(
  rule: Group,
  groupId: string,
  newId: string,
): Group {
  const target = findNode(rule, groupId)
  // Only a group takes a row at its end
  if (target?.type !== 'group') {
    return rule
  }
  // The root is rebuilt by hand, a group below it by its id
  if (target.id === rule.id) {
    return { ...rule, children: [...rule.children, newCondition(newId)] }
  }
  return rebuild(rule, groupId, (node) =>
    node.type === 'group'
      ? [{ ...node, children: [...node.children, newCondition(newId)] }]
      : [node],
  )
}

/**
 * Adds a new group, holding one new row, after a node.
 *
 * The group button at the end of a row calls it, through the reducer.
 *
 * @param rule - The root group.
 * @param afterId - The node the group goes under.
 * @param groupId - The new group's id.
 * @param conditionId - The id of the row inside it.
 * @returns The new rule; the same one when no node has `afterId`.
 *
 * @example
 * ```ts
 * addGroupAfter(rule, 'r1', 'g1', 'r2') // => the rule with a group "all of" holding r2 under r1
 * ```
 */
export function addGroupAfter(
  rule: Group,
  afterId: string,
  groupId: string,
  conditionId: string,
): Group {
  // An id that is no node's leaves the rule as it is
  if (findNode(rule, afterId) === undefined) {
    return rule
  }
  const group: Group = {
    type: 'group',
    id: groupId,
    match: 'all',
    children: [newCondition(conditionId)],
  }
  return rebuild(rule, afterId, (node) => [node, group])
}

/**
 * Removes a row or a group, and any group that is left with nothing in it.
 *
 * The minus button of a row or a group calls it, through the reducer. A locked row and the root stay.
 *
 * @param rule - The root group.
 * @param id - The node to remove.
 * @returns The new rule; the same one for the root, a locked row and an id no node has.
 *
 * @example
 * ```ts
 * removeNode(rule, 'r2') // => the rule without r2
 * ```
 */
export function removeNode(rule: Group, id: string): Group {
  const node = findNode(rule, id)
  // The root cannot go, a locked row is not the reader's to remove, and an id that is no node's removes nothing
  if (
    node === undefined ||
    id === rule.id ||
    (node.type === 'condition' && node.locked)
  ) {
    return rule
  }
  return withoutEmptyGroups(rebuild(rule, id, () => []))
}

/**
 * Sets what a group asks of its rows.
 *
 * The Match pop-up of a group calls it, through the reducer.
 *
 * @param rule - The root group.
 * @param groupId - The group.
 * @param match - All, any or none.
 * @returns The new rule.
 *
 * @example
 * ```ts
 * setMatch(rule, 'root', 'any') // => the rule whose root asks for any of its rows
 * ```
 */
export function setMatch(
  rule: Group,
  groupId: string,
  match: MatchMode,
): Group {
  // The root is changed by hand, a group below it by its id
  if (groupId === rule.id) {
    return { ...rule, match }
  }
  return rebuild(rule, groupId, (node) =>
    node.type === 'group' ? [{ ...node, match }] : [node],
  )
}

/**
 * Changes a row to another criterion. The operator goes back to the first one the criterion offers, and the value to
 * the criterion's start, except that words stay words (a Name that becomes a Tag keeps what was typed).
 *
 * The criterion pop-up of a row calls it, through the reducer. A locked row does not change.
 *
 * @param rule - The root group.
 * @param id - The row.
 * @param criterionId - The new criterion.
 * @returns The new rule.
 *
 * @example
 * ```ts
 * setCriterion(rule, 'r1', 'size') // => r1 now reads "Size is greater than" with no number
 * ```
 */
export function setCriterion(
  rule: Group,
  id: string,
  criterionId: CriterionId,
): Group {
  return rebuild(rule, id, (node) => {
    // Only an unlocked row changes its criterion
    if (node.type !== 'condition' || node.locked) {
      return [node]
    }
    const keepsWords =
      CRITERIA_BY_ID[node.criterion].kind === 'text' &&
      CRITERIA_BY_ID[criterionId].kind === 'text'
    return [
      {
        ...node,
        criterion: criterionId,
        operator: operatorsOf(criterionId)[0]?.id ?? 'is',
        value: keepsWords ? node.value : defaultValueOf(criterionId),
      },
    ]
  })
}

/**
 * Changes how a row compares. An operator that the row's criterion does not offer changes nothing.
 *
 * The operator pop-up of a row calls it, through the reducer. A locked row does not change.
 *
 * @param rule - The root group.
 * @param id - The row.
 * @param operatorId - The new operator.
 * @returns The new rule.
 *
 * @example
 * ```ts
 * setOperator(rule, 'r1', 'begins-with') // => r1 now reads "Name begins with ..."
 * ```
 */
export function setOperator(
  rule: Group,
  id: string,
  operatorId: OperatorId,
): Group {
  return rebuild(rule, id, (node) => {
    // Only an unlocked row takes an operator that its criterion offers
    if (
      node.type !== 'condition' ||
      node.locked ||
      !operatorsOf(node.criterion).some(
        (operator) => operator.id === operatorId,
      )
    ) {
      return [node]
    }
    return [{ ...node, operator: operatorId }]
  })
}

/**
 * Changes what a row compares to.
 *
 * The value field of a row calls it on every change, through the reducer. A locked row does not change.
 *
 * @param rule - The root group.
 * @param id - The row.
 * @param value - The new value.
 * @returns The new rule.
 *
 * @example
 * ```ts
 * setValue(rule, 'r1', 'report') // => r1 now reads "Name contains report"
 * ```
 */
export function setValue(rule: Group, id: string, value: RuleValue): Group {
  return rebuild(rule, id, (node) =>
    node.type === 'condition' && !node.locked ? [{ ...node, value }] : [node],
  )
}
