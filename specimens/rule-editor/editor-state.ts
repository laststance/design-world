import type { CriterionId, OperatorId } from './criteria.ts'
import { DOCUMENTS } from './documents.ts'
import { EXAMPLES, exampleRuleOf } from './examples.ts'
import type { ExampleId } from './examples.ts'
import {
  addConditionAfter,
  addConditionToGroup,
  addGroupAfter,
  canAddGroup,
  canAddRule,
  conditionsOf,
  filterDocuments,
  findNode,
  groupNumbers,
  MAX_RULES,
  placeOf,
  removeNode,
  ROOT_ID,
  rowNumbers,
  setCriterion,
  setMatch,
  setOperator,
  setValue,
  statusOf,
} from './rule-model.ts'
import type { Group, MatchMode, RuleValue } from './rule-model.ts'
import { summaryOf } from './rule-text.ts'

/** What the editor keeps: the rule, the counter that gives new ids, and the sentence the live region says. */
export interface EditorState {
  /** The root group: the whole rule. */
  readonly rule: Group
  /** The number the next new row or group takes in its id; it only grows, so that an id is never used twice. */
  readonly nextId: number
  /** What the last action did, in words, for the live region. */
  readonly message: string
}

/** Everything the reader can do to the rule. */
export type EditorAction =
  | { readonly type: 'add-rule'; readonly afterId: string }
  | { readonly type: 'add-rule-to-group'; readonly groupId: string }
  | { readonly type: 'add-group'; readonly afterId: string }
  | { readonly type: 'remove'; readonly id: string }
  | {
      readonly type: 'set-match'
      readonly groupId: string
      readonly match: MatchMode
    }
  | {
      readonly type: 'set-criterion'
      readonly id: string
      readonly criterion: CriterionId
    }
  | {
      readonly type: 'set-operator'
      readonly id: string
      readonly operator: OperatorId
    }
  | {
      readonly type: 'set-value'
      readonly id: string
      readonly value: RuleValue
    }
  | { readonly type: 'load-example'; readonly example: ExampleId }

/** The name of one of the editor's states, as the status panel says it. */
type PhaseName =
  | 'No rules'
  | 'One rule'
  | 'Several rules'
  | 'Nested group'
  | 'Invalid value'
  | 'No match'

/** The id the first row or group the reader adds takes; examples use the small numbers. */
const FIRST_NEW_ID_NUMBER = 100

/**
 * Starts the editor on the nested example, the state its still shows.
 *
 * `useReducer` calls it once, when the specimen mounts.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialEditorState().rule.children.length // => 3
 * ```
 */
export function initialEditorState(): EditorState {
  return {
    rule: exampleRuleOf('nested'),
    nextId: FIRST_NEW_ID_NUMBER,
    message: `Nested group loaded. ${summaryOf(exampleRuleOf('nested'), DOCUMENTS)}`,
  }
}

/**
 * Names the state the editor is in, the most notable one first: no rules, a value that cannot be used, no file that
 * passes, a group inside the rule, one row, and several.
 *
 * The status panel shows it, and the end-to-end spec reads it.
 *
 * @param rule - The root group.
 * @returns The state's name.
 *
 * @example
 * ```ts
 * phaseOf(exampleRuleOf('one')) // => 'One rule'
 * ```
 */
export function phaseOf(rule: Group): PhaseName {
  const rows = conditionsOf(rule)
  // Nothing to filter with
  if (rows.length === 0) {
    return 'No rules'
  }
  // A value that cannot be used is the most urgent thing to say
  if (rows.some((row) => statusOf(row) === 'invalid')) {
    return 'Invalid value'
  }
  // A rule that keeps every file out is the next
  if (filterDocuments(rule, DOCUMENTS).length === 0) {
    return 'No match'
  }
  // A group inside the rule: some child of the root is a group
  if (rule.children.some((child) => child.type === 'group')) {
    return 'Nested group'
  }
  return rows.length === 1 ? 'One rule' : 'Several rules'
}

/**
 * Says how a rule changed, then how many files pass it now.
 *
 * Every case of the reducer ends its message with it.
 *
 * @param what - What happened, in a sentence; empty for a change that needs no words.
 * @param rule - The rule after the change.
 * @returns The message.
 */
function messageOf(what: string, rule: Group): string {
  const summary = summaryOf(rule, DOCUMENTS)
  return what === '' ? summary : `${what} ${summary}`
}

/**
 * Says the rule is full, and leaves the state as it was.
 *
 * The reducer returns it for an add that does not fit.
 *
 * @param state - The state.
 * @returns The state with a message that says why nothing was added.
 */
function fullState(state: EditorState): EditorState {
  return {
    ...state,
    message: `The rule is full: it holds at most ${String(MAX_RULES)} rows. Remove one to add another.`,
  }
}

/**
 * Applies one action to the editor's state.
 *
 * `useReducer` runs it for every press, choice and keystroke in the editor.
 *
 * @param state - The state.
 * @param action - What the reader did.
 * @returns The new state.
 *
 * @example
 * ```ts
 * editorReducer(initialEditorState(), { type: 'remove', id: 'r1' }).rule.children.length // => 2
 * ```
 */
export function editorReducer(
  state: EditorState,
  action: EditorAction,
): EditorState {
  const { rule, nextId } = state
  const newRowId = `r${String(nextId)}`
  // Each kind of action changes the rule its own way
  switch (action.type) {
    case 'add-rule': {
      // A full rule takes no more rows
      if (!canAddRule(rule)) {
        return fullState(state)
      }
      const next = addConditionAfter(rule, action.afterId, newRowId)
      return {
        rule: next,
        nextId: nextId + 1,
        message: messageOf(
          `Rule ${String(rowNumbers(next).get(newRowId))} added.`,
          next,
        ),
      }
    }
    case 'add-rule-to-group': {
      // A full rule takes no more rows
      if (!canAddRule(rule)) {
        return fullState(state)
      }
      const next = addConditionToGroup(rule, action.groupId, newRowId)
      return {
        rule: next,
        nextId: nextId + 1,
        message: messageOf(
          `Rule ${String(rowNumbers(next).get(newRowId))} added.`,
          next,
        ),
      }
    }
    case 'add-group': {
      // A full rule, or a group that would stand too deep, takes no more
      if (!canAddGroup(rule, action.afterId)) {
        return fullState(state)
      }
      const groupId = `g${String(nextId)}`
      const conditionId = `r${String(nextId + 1)}`
      const next = addGroupAfter(rule, action.afterId, groupId, conditionId)
      return {
        rule: next,
        nextId: nextId + 2,
        message: messageOf(
          `Group ${String(groupNumbers(next).get(groupId))} added with rule ${String(rowNumbers(next).get(conditionId))}.`,
          next,
        ),
      }
    }
    case 'remove': {
      const removed = findNode(rule, action.id)
      const next = removeNode(rule, action.id)
      // Nothing was removed (the root, a locked row, an unknown id): say nothing new
      if (next === rule) {
        return state
      }
      const what =
        removed?.type === 'group'
          ? `Group ${String(groupNumbers(rule).get(action.id))} removed.`
          : `Rule ${String(rowNumbers(rule).get(action.id))} removed.`
      return { ...state, rule: next, message: messageOf(what, next) }
    }
    case 'set-match': {
      const next = setMatch(rule, action.groupId, action.match)
      const number = groupNumbers(rule).get(action.groupId)
      const name = number === undefined ? 'The rule' : `Group ${String(number)}`
      return {
        ...state,
        rule: next,
        message: messageOf(`${name} now matches ${action.match}.`, next),
      }
    }
    case 'set-criterion':
      return changed(state, setCriterion(rule, action.id, action.criterion))
    case 'set-operator':
      return changed(state, setOperator(rule, action.id, action.operator))
    case 'set-value':
      return changed(state, setValue(rule, action.id, action.value))
    case 'load-example':
      return {
        ...state,
        rule: exampleRuleOf(action.example),
        message: messageOf(
          `${EXAMPLES[action.example].label} loaded.`,
          exampleRuleOf(action.example),
        ),
      }
  }
}

/**
 * Builds the state after an edit of a row's criterion, operator or value: only the count of files is said again.
 *
 * {@link editorReducer} calls it for the three kinds of edit.
 *
 * @param state - The state before.
 * @param next - The rule after.
 * @returns The new state; the same one when the edit changed nothing.
 */
function changed(state: EditorState, next: Group): EditorState {
  // An edit that the model refused (a locked row, an operator the criterion lacks) changes nothing
  if (next === state.rule) {
    return state
  }
  return { ...state, rule: next, message: messageOf('', next) }
}

/**
 * Finds where focus goes after a row or a group is removed: the remove button of the row that took its place, else of the
 * one before it, else the add button of the group, and the empty list's add button when nothing is left. A group that
 * goes because its last row went hands the question to the group above it.
 *
 * {@link focusKeyAfterAction} calls it.
 *
 * @param rule - The rule before the removal.
 * @param id - The removed node's id.
 * @returns The `data-focus-key` of the control to focus.
 *
 * @example
 * ```ts
 * focusKeyAfterRemoval(exampleRuleOf('several'), 'r1') // => 'r2:remove'
 * ```
 */
export function focusKeyAfterRemoval(rule: Group, id: string): string {
  const place = placeOf(rule, id)
  // An id that is no node's has no neighbour: stay at the top of the list
  if (place === undefined) {
    return `${ROOT_ID}:add`
  }
  const { parent, index } = place
  const siblings = parent.children.filter((child) => child.id !== id)
  const neighbour = siblings[index] ?? siblings[index - 1]
  // A row or a group beside the removed one takes the focus on its remove button
  if (neighbour !== undefined) {
    return `${neighbour.id}:remove`
  }
  // The group is empty now: the root keeps its add button, any other group goes and passes the question up
  return parent.id === ROOT_ID
    ? `${ROOT_ID}:add`
    : focusKeyAfterRemoval(rule, parent.id)
}

/**
 * Finds the control that takes focus after an action, or nothing when focus stays where it is. A new row takes it on
 * its criterion pop-up, so that a keyboard reader can fill it in at once.
 *
 * The editor calls it before it dispatches, with the state the action starts from, and focuses the control once the
 * new state is on the page.
 *
 * @param state - The state before the action.
 * @param action - The action.
 * @returns The `data-focus-key` of the control to focus, or `null`.
 *
 * @example
 * ```ts
 * focusKeyAfterAction(initialEditorState(), { type: 'add-rule', afterId: 'r1' }) // => 'r100:criterion'
 * ```
 */
export function focusKeyAfterAction(
  state: EditorState,
  action: EditorAction,
): string | null {
  const { rule, nextId } = state
  // Only an add or a remove moves focus
  switch (action.type) {
    case 'add-rule':
    case 'add-rule-to-group':
      // A rule that is full takes no row, so focus stays on the button that was pressed
      return canAddRule(rule) ? `r${String(nextId)}:criterion` : null
    case 'add-group':
      // The new group holds one row, which takes the id after the group's
      return canAddGroup(rule, action.afterId)
        ? `r${String(nextId + 1)}:criterion`
        : null
    case 'remove':
      // A removal the model refuses leaves focus where it is
      return removeNode(rule, action.id) === rule
        ? null
        : focusKeyAfterRemoval(rule, action.id)
    default:
      return null
  }
}
