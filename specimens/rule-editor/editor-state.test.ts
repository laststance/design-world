import { expect, test } from 'vitest'

import {
  editorReducer,
  focusKeyAfterAction,
  focusKeyAfterRemoval,
  initialEditorState,
  phaseOf,
} from './editor-state.ts'
import type { EditorState } from './editor-state.ts'
import { exampleRuleOf } from './examples.ts'
import { conditionsOf, MAX_RULES, ROOT_ID } from './rule-model.ts'

/**
 * Starts a state on one of the examples, as a press on its button does.
 *
 * @param example - The example's id.
 * @returns The state.
 */
function stateOn(example: Parameters<typeof exampleRuleOf>[0]): EditorState {
  return editorReducer(initialEditorState(), { type: 'load-example', example })
}

test('the editor starts on the nested example and says how many files match', () => {
  // Arrange
  // Nothing to arrange: the editor starts from its own first state

  // Act
  const state = initialEditorState()

  // Assert
  expect(state.rule.children.map((child) => child.id)).toEqual([
    'r1',
    'r2',
    'g1',
  ])
  expect(state.message).toBe('Nested group loaded. 7 of 14 files match.')
})

test('adding a rule after a row puts a new Name row under it and says which number it has', () => {
  // Arrange
  const state = stateOn('several')

  // Act
  const next = editorReducer(state, { type: 'add-rule', afterId: 'r1' })

  // Assert
  expect(conditionsOf(next.rule).map((condition) => condition.id)).toEqual([
    'r1',
    'r100',
    'r2',
    'r3',
  ])
  expect(next.message).toBe('Rule 2 added. 3 of 14 files match.')
  expect(next.nextId).toBe(101)
})

test('adding a rule to a group puts the row at the end of that group', () => {
  // Arrange
  const state = stateOn('nested')

  // Act
  const next = editorReducer(state, {
    type: 'add-rule-to-group',
    groupId: 'g1',
  })

  // Assert
  expect(conditionsOf(next.rule).map((condition) => condition.id)).toEqual([
    'r1',
    'r2',
    'r3',
    'r4',
    'r100',
  ])
  expect(next.message).toBe('Rule 5 added. 7 of 14 files match.')
})

test('adding a group puts a new group of one row under the row and says both numbers', () => {
  // Arrange
  const state = stateOn('one')

  // Act
  const next = editorReducer(state, { type: 'add-group', afterId: 'r1' })

  // Assert
  expect(next.rule.children.map((child) => child.id)).toEqual(['r1', 'g100'])
  expect(next.message).toBe('Group 1 added with rule 2. 3 of 14 files match.')
  expect(next.nextId).toBe(102)
})

test('a full rule takes no more rows and says why', () => {
  // Arrange
  let state = stateOn('empty')
  // Ten rows fill the rule
  for (let count = 0; count < MAX_RULES; count += 1) {
    state = editorReducer(state, {
      type: 'add-rule-to-group',
      groupId: ROOT_ID,
    })
  }

  // Act
  const addedRule = editorReducer(state, { type: 'add-rule', afterId: 'r100' })
  const addedToGroup = editorReducer(state, {
    type: 'add-rule-to-group',
    groupId: ROOT_ID,
  })
  const addedGroup = editorReducer(state, {
    type: 'add-group',
    afterId: 'r100',
  })

  // Assert
  expect(conditionsOf(state.rule)).toHaveLength(10)
  expect(addedRule.rule).toBe(state.rule)
  expect(addedToGroup.rule).toBe(state.rule)
  expect(addedGroup.rule).toBe(state.rule)
  expect(addedRule.message).toBe(
    'The rule is full: it holds at most 10 rows. Remove one to add another.',
  )
})

test('removing a row says which number it had, and removing a group says its number', () => {
  // Arrange
  const state = stateOn('nested')

  // Act
  const withoutRow = editorReducer(state, { type: 'remove', id: 'r2' })
  const withoutGroup = editorReducer(state, { type: 'remove', id: 'g1' })

  // Assert
  expect(withoutRow.message).toBe('Rule 2 removed. 7 of 14 files match.')
  expect(withoutGroup.message).toBe('Group 1 removed. 8 of 14 files match.')
  expect(withoutGroup.rule.children.map((child) => child.id)).toEqual([
    'r1',
    'r2',
  ])
})

test('removing a locked row, the root or an unknown id leaves the state as it was', () => {
  // Arrange
  const state = stateOn('locked')

  // Act
  const results = ['r1', ROOT_ID, 'missing'].map((id) =>
    editorReducer(state, { type: 'remove', id }),
  )

  // Assert
  expect(results.every((result) => result === state)).toBe(true)
})

test('the match of a group says which group and what it now matches', () => {
  // Arrange
  const state = stateOn('nested')

  // Act
  const group = editorReducer(state, {
    type: 'set-match',
    groupId: 'g1',
    match: 'none',
  })
  const wholeRule = editorReducer(state, {
    type: 'set-match',
    groupId: ROOT_ID,
    match: 'any',
  })

  // Assert
  expect(group.message).toBe('Group 1 now matches none. 1 of 14 files match.')
  expect(wholeRule.message).toBe(
    'The rule now matches any. 13 of 14 files match.',
  )
})

test('editing a criterion, an operator or a value says only how many files match now', () => {
  // Arrange
  const state = stateOn('one')

  // Act
  const criterion = editorReducer(state, {
    type: 'set-criterion',
    id: 'r1',
    criterion: 'tag',
  })
  const operator = editorReducer(state, {
    type: 'set-operator',
    id: 'r1',
    operator: 'begins-with',
  })
  const value = editorReducer(state, {
    type: 'set-value',
    id: 'r1',
    value: 'annual',
  })

  // Assert
  expect(criterion.message).toBe('0 of 14 files match.')
  expect(operator.message).toBe('1 of 14 files match.')
  expect(value.message).toBe('1 of 14 files match.')
})

test('an edit the model refuses leaves the state as it was', () => {
  // Arrange
  const state = stateOn('locked')

  // Act
  const result = editorReducer(state, {
    type: 'set-value',
    id: 'r1',
    value: 'Image',
  })

  // Assert
  expect(result).toBe(state)
})

test('loading an example replaces the rule and says its name', () => {
  // Arrange
  const state = initialEditorState()

  // Act
  const next = editorReducer(state, {
    type: 'load-example',
    example: 'none-match',
  })

  // Assert
  expect(next.message).toBe('No file matches loaded. 0 of 14 files match.')
  expect(next.rule.children.map((child) => child.id)).toEqual([
    'r1',
    'r2',
    'r3',
  ])
  expect(next.nextId).toBe(100)
})

test('each example names the state it shows', () => {
  // Arrange
  const examples = [
    'empty',
    'one',
    'several',
    'nested',
    'invalid',
    'none-match',
    'locked',
  ] as const

  // Act
  const phases = examples.map((example) => phaseOf(exampleRuleOf(example)))

  // Assert
  expect(phases).toEqual([
    'No rules',
    'One rule',
    'Several rules',
    'Nested group',
    'Invalid value',
    'No match',
    'Several rules',
  ])
})

test('after a row is removed focus goes to the remove button of the row that took its place, else the one before it', () => {
  // Arrange
  const rule = exampleRuleOf('several')

  // Act
  const first = focusKeyAfterRemoval(rule, 'r1')
  const middle = focusKeyAfterRemoval(rule, 'r2')
  const last = focusKeyAfterRemoval(rule, 'r3')

  // Assert
  expect(first).toBe('r2:remove')
  expect(middle).toBe('r3:remove')
  expect(last).toBe('r2:remove')
})

test('after the only row is removed focus goes to the add button of the empty list', () => {
  // Arrange
  const rule = exampleRuleOf('one')

  // Act
  const key = focusKeyAfterRemoval(rule, 'r1')

  // Assert
  expect(key).toBe('root:add')
})

test('after the last row of a group is removed the group goes and focus goes to the group beside it', () => {
  // Arrange
  const rule = exampleRuleOf('nested')
  const withOneRow = editorReducer(
    editorReducer(
      { ...initialEditorState(), rule },
      { type: 'remove', id: 'r3' },
    ),
    { type: 'remove', id: 'r4' },
  )

  // Act
  const lastKey = focusKeyAfterRemoval(
    { ...rule, children: [rule.children[0] ?? rule, rule.children[2] ?? rule] },
    'r3',
  )
  const afterGroup = focusKeyAfterRemoval(exampleRuleOf('nested'), 'g1')

  // Assert
  expect(withOneRow.rule.children.map((child) => child.id)).toEqual([
    'r1',
    'r2',
  ])
  expect(lastKey).toBe('r4:remove')
  expect(afterGroup).toBe('r2:remove')
})

test('removing the only row of the only group hands focus up to the root add button', () => {
  // Arrange
  const rule = {
    ...exampleRuleOf('empty'),
    children: [
      {
        type: 'group' as const,
        id: 'g1',
        match: 'all' as const,
        children: [exampleRuleOf('one').children[0] ?? exampleRuleOf('one')],
      },
    ],
  }

  // Act
  const key = focusKeyAfterRemoval(rule, 'r1')

  // Assert
  expect(key).toBe('root:add')
})

test('an id that is no node has focus go to the root add button', () => {
  // Arrange
  const rule = exampleRuleOf('several')

  // Act
  const key = focusKeyAfterRemoval(rule, 'missing')

  // Assert
  expect(key).toBe('root:add')
})

test('focus goes to the criterion of a new row, and to the row inside a new group', () => {
  // Arrange
  const state = stateOn('several')

  // Act
  const keys = [
    focusKeyAfterAction(state, { type: 'add-rule', afterId: 'r1' }),
    focusKeyAfterAction(state, { type: 'add-rule-to-group', groupId: ROOT_ID }),
    focusKeyAfterAction(state, { type: 'add-group', afterId: 'r1' }),
    focusKeyAfterAction(state, { type: 'remove', id: 'r1' }),
  ]

  // Assert
  expect(keys).toEqual([
    'r100:criterion',
    'r100:criterion',
    'r101:criterion',
    'r2:remove',
  ])
})

test('focus stays where it is when an action adds nothing, removes nothing or only edits', () => {
  // Arrange
  let full = stateOn('empty')
  // Ten rows fill the rule
  for (let count = 0; count < MAX_RULES; count += 1) {
    full = editorReducer(full, { type: 'add-rule-to-group', groupId: ROOT_ID })
  }
  const locked = stateOn('locked')

  // Act
  const keys = [
    focusKeyAfterAction(full, { type: 'add-rule', afterId: 'r100' }),
    focusKeyAfterAction(full, { type: 'add-rule-to-group', groupId: ROOT_ID }),
    focusKeyAfterAction(full, { type: 'add-group', afterId: 'r100' }),
    focusKeyAfterAction(locked, { type: 'remove', id: 'r1' }),
    focusKeyAfterAction(locked, { type: 'set-value', id: 'r2', value: 'a' }),
  ]

  // Assert
  expect(keys).toEqual([null, null, null, null, null])
})
