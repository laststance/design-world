import { expect, test } from 'vitest'

import { DOCUMENTS } from './documents.ts'
import type { SampleDocument } from './documents.ts'
import {
  addConditionAfter,
  addConditionToGroup,
  addGroupAfter,
  canAddGroup,
  canAddRule,
  conditionsOf,
  countConditions,
  defaultValueOf,
  depthOf,
  filterDocuments,
  findNode,
  groupNumbers,
  isActive,
  matchesCondition,
  matchesNode,
  newCondition,
  placeOf,
  problemOf,
  removeNode,
  ROOT_ID,
  rowNumbers,
  setCriterion,
  setMatch,
  setOperator,
  setValue,
  statusOf,
} from './rule-model.ts'
import type { Condition, Group } from './rule-model.ts'

/** The first sample file, a draft document named "Quarterly report" of 48 KB, edited 2 days ago, tagged "planning". */
const QUARTERLY: SampleDocument = {
  id: 'quarterly-report',
  name: 'Quarterly report',
  kind: 'Document',
  status: 'Draft',
  sizeKb: 48,
  daysSinceEdit: 2,
  tags: ['planning'],
}

/**
 * Writes a row for a test, with the fields a test cares about.
 *
 * @param fields - The fields that differ from a new Name row.
 * @returns The row.
 */
function row(fields: Partial<Condition> & { id: string }): Condition {
  return { ...newCondition(fields.id), ...fields }
}

/**
 * Writes a root group for a test.
 *
 * @param match - What the root asks.
 * @param children - The rows and groups in it.
 * @returns The root.
 */
function root(match: Group['match'], children: Group['children']): Group {
  return { type: 'group', id: ROOT_ID, match, children }
}

test('a Name row without words does not filter, so every file passes it', () => {
  // Arrange
  const emptyName = newCondition('r1')

  // Act
  const status = statusOf(emptyName)

  // Assert
  expect(status).toBe('needs-value')
  expect(matchesCondition(emptyName, QUARTERLY)).toBe(true)
  expect(isActive(emptyName)).toBe(false)
})

test('a Name row with only spaces is as empty as one with nothing typed', () => {
  // Arrange
  const spaces = row({ id: 'r1', value: '   ' })

  // Act
  const status = statusOf(spaces)

  // Assert
  expect(status).toBe('needs-value')
})

test('a Name row that contains "REPORT" passes a file named "Quarterly report" whatever the letter case', () => {
  // Arrange
  const condition = row({ id: 'r1', operator: 'contains', value: 'REPORT' })

  // Act
  const passes = matchesCondition(condition, QUARTERLY)

  // Assert
  expect(passes).toBe(true)
})

test('each text operator reads the Name of a file its own way', () => {
  // Arrange
  const doesNotContain = row({
    id: 'a',
    operator: 'not-contains',
    value: 'sheet',
  })
  const beginsWith = row({ id: 'b', operator: 'begins-with', value: 'quarter' })
  const beginsWithWrong = row({
    id: 'c',
    operator: 'begins-with',
    value: 'report',
  })
  const endsWith = row({ id: 'd', operator: 'ends-with', value: 'report' })
  const endsWithWrong = row({
    id: 'e',
    operator: 'ends-with',
    value: 'quarter',
  })
  const isExactly = row({ id: 'f', operator: 'is', value: 'quarterly report' })
  const isNotExactly = row({ id: 'g', operator: 'is', value: 'quarterly' })

  // Act
  const results = [
    doesNotContain,
    beginsWith,
    beginsWithWrong,
    endsWith,
    endsWithWrong,
    isExactly,
    isNotExactly,
  ].map((condition) => matchesCondition(condition, QUARTERLY))

  // Assert
  expect(results).toEqual([true, true, false, true, false, true, false])
})

test('an operator that a Name row does not offer passes no file', () => {
  // Arrange
  const wrongOperator = row({ id: 'r1', operator: 'greater', value: 'report' })

  // Act
  const passes = matchesCondition(wrongOperator, QUARTERLY)

  // Assert
  expect(passes).toBe(false)
})

test('a Tag row is read over every tag of the file, and "does not contain" needs all of them to miss', () => {
  // Arrange
  const twoTags: SampleDocument = { ...QUARTERLY, tags: ['planning', 'urgent'] }
  const isUrgent = row({
    id: 'a',
    criterion: 'tag',
    operator: 'is',
    value: 'urgent',
  })
  const hasNoPlan = row({
    id: 'b',
    criterion: 'tag',
    operator: 'not-contains',
    value: 'plan',
  })
  const hasNoOther = row({
    id: 'c',
    criterion: 'tag',
    operator: 'not-contains',
    value: 'other',
  })

  // Act
  const results = [isUrgent, hasNoPlan, hasNoOther].map((condition) =>
    matchesCondition(condition, twoTags),
  )

  // Assert
  expect(results).toEqual([true, false, true])
})

test('a Kind row with "is" passes only files of that kind, and "is not" passes all the others', () => {
  // Arrange
  const isDocument = row({
    id: 'a',
    criterion: 'kind',
    operator: 'is',
    value: 'Document',
  })
  const isNotDocument = row({
    id: 'b',
    criterion: 'kind',
    operator: 'is-not',
    value: 'Document',
  })
  const isNotImage = row({
    id: 'c',
    criterion: 'kind',
    operator: 'is-not',
    value: 'Image',
  })

  // Act
  const results = [isDocument, isNotDocument, isNotImage].map((condition) =>
    matchesCondition(condition, QUARTERLY),
  )

  // Assert
  expect(results).toEqual([true, false, true])
})

test('a Status row reads the status of a file', () => {
  // Arrange
  const isDraft = row({
    id: 'a',
    criterion: 'status',
    operator: 'is',
    value: 'Draft',
  })
  const isNotDraft = row({
    id: 'b',
    criterion: 'status',
    operator: 'is-not',
    value: 'Draft',
  })

  // Act
  const results = [isDraft, isNotDraft].map((condition) =>
    matchesCondition(condition, QUARTERLY),
  )

  // Assert
  expect(results).toEqual([true, false])
})

test('a Size row compares the kilobytes of a file with its number, and a Days since edit row compares its days', () => {
  // Arrange
  const sizeGreater = row({
    id: 'a',
    criterion: 'size',
    operator: 'greater',
    value: 47,
  })
  const sizeLess = row({
    id: 'b',
    criterion: 'size',
    operator: 'less',
    value: 48,
  })
  const sizeIs = row({ id: 'c', criterion: 'size', operator: 'is', value: 48 })
  const daysLess = row({
    id: 'd',
    criterion: 'edited',
    operator: 'less',
    value: 3,
  })
  const daysIsWrong = row({
    id: 'e',
    criterion: 'edited',
    operator: 'is',
    value: 1,
  })

  // Act
  const results = [sizeGreater, sizeLess, sizeIs, daysLess, daysIsWrong].map(
    (condition) => matchesCondition(condition, QUARTERLY),
  )

  // Assert
  expect(results).toEqual([true, false, true, true, false])
})

test('an operator that a Size row does not offer passes no file', () => {
  // Arrange
  const wrongOperator = row({
    id: 'r1',
    criterion: 'size',
    operator: 'contains',
    value: 10,
  })

  // Act
  const passes = matchesCondition(wrongOperator, QUARTERLY)

  // Assert
  expect(passes).toBe(false)
})

test('a size that is negative, fractional or past a gigabyte is invalid, and 0 and 1,000,000 are fine', () => {
  // Arrange
  const sizes = [-1, 2.5, 1_000_001, 0, 1_000_000].map((value) =>
    row({ id: 'r1', criterion: 'size', operator: 'greater', value }),
  )

  // Act
  const statuses = sizes.map(statusOf)

  // Assert
  expect(statuses).toEqual(['invalid', 'invalid', 'invalid', 'ready', 'ready'])
})

test('a Size row with no number yet is empty, not wrong', () => {
  // Arrange
  const empty = row({
    id: 'r1',
    criterion: 'size',
    operator: 'greater',
    value: null,
  })

  // Act
  const status = statusOf(empty)

  // Assert
  expect(status).toBe('needs-value')
  expect(problemOf(empty)).toBeNull()
})

test('a Kind row whose value is no option of Kind is invalid', () => {
  // Arrange
  const unknownKind = row({
    id: 'r1',
    criterion: 'kind',
    operator: 'is',
    value: 'Podcast',
  })
  const numberForKind = row({
    id: 'r2',
    criterion: 'kind',
    operator: 'is',
    value: 4,
  })

  // Act
  const statuses = [unknownKind, numberForKind].map(statusOf)

  // Assert
  expect(statuses).toEqual(['invalid', 'invalid'])
})

test('a negative size says in words that Size must be a whole number from 0 to 1,000,000 KB', () => {
  // Arrange
  const negative = row({
    id: 'r1',
    criterion: 'size',
    operator: 'greater',
    value: -5,
  })

  // Act
  const problem = problemOf(negative)

  // Assert
  expect(problem).toBe('Size must be a whole number from 0 to 1,000,000 KB.')
})

test('a days value past ten years says its range with the word days', () => {
  // Arrange
  const tooMany = row({
    id: 'r1',
    criterion: 'edited',
    operator: 'less',
    value: 9999,
  })

  // Act
  const problem = problemOf(tooMany)

  // Assert
  expect(problem).toBe(
    'Days since edit must be a whole number from 0 to 3,650 days.',
  )
})

test('a usable value has no problem to report', () => {
  // Arrange
  const fine = row({ id: 'r1', value: 'report' })

  // Act
  const problem = problemOf(fine)

  // Assert
  expect(problem).toBeNull()
})

test('a new row asks for a Name that contains nothing, and a criterion starts with its own kind of value', () => {
  // Arrange
  const newRowId = 'r7'

  // Act
  const created = newCondition(newRowId)

  // Assert
  expect(created).toEqual({
    type: 'condition',
    id: 'r7',
    criterion: 'name',
    operator: 'contains',
    value: '',
    locked: false,
  })
  expect(defaultValueOf('kind')).toBe('Document')
  expect(defaultValueOf('status')).toBe('Draft')
  expect(defaultValueOf('size')).toBeNull()
  expect(defaultValueOf('tag')).toBe('')
})

test('a group that asks for all of its rows keeps only the files that pass every usable row', () => {
  // Arrange
  const rule = root('all', [
    row({ id: 'r1', criterion: 'kind', operator: 'is', value: 'Document' }),
    row({ id: 'r2', criterion: 'size', operator: 'greater', value: 100 }),
  ])

  // Act
  const names = filterDocuments(rule, DOCUMENTS).map((file) => file.name)

  // Assert
  expect(names).toEqual(['Annual report', 'Team handbook'])
})

test('a group that asks for any of its rows keeps the files that pass at least one', () => {
  // Arrange
  const rule = root('any', [
    row({ id: 'r1', criterion: 'kind', operator: 'is', value: 'Archive' }),
    row({
      id: 'r2',
      criterion: 'name',
      operator: 'begins-with',
      value: 'meeting',
    }),
  ])

  // Act
  const names = filterDocuments(rule, DOCUMENTS).map((file) => file.name)

  // Assert
  expect(names).toEqual(['Backup archive', 'Old exports', 'Meeting notes'])
})

test('a group that asks for none of its rows drops every file that passes one', () => {
  // Arrange
  const rule = root('none', [
    row({ id: 'r1', criterion: 'kind', operator: 'is', value: 'Archive' }),
    row({ id: 'r2', criterion: 'kind', operator: 'is', value: 'Image' }),
    row({ id: 'r3', criterion: 'kind', operator: 'is', value: 'Slides' }),
    row({ id: 'r4', criterion: 'kind', operator: 'is', value: 'Spreadsheet' }),
  ])

  // Act
  const names = filterDocuments(rule, DOCUMENTS).map((file) => file.name)

  // Assert
  expect(names).toEqual([
    'Quarterly report',
    'Annual report',
    'Report outline',
    'Team handbook',
    'Meeting notes',
    'Release notes',
  ])
})

test('a rule with no rows, and a rule whose rows are all empty, show every file', () => {
  // Arrange
  const noRows = root('all', [])
  const emptyRows = root('any', [
    newCondition('r1'),
    row({ id: 'r2', criterion: 'size', value: null }),
  ])

  // Act
  const counts = [noRows, emptyRows].map(
    (rule) => filterDocuments(rule, DOCUMENTS).length,
  )

  // Assert
  expect(counts).toEqual([14, 14])
})

test('a row with an invalid value is left out of the filtering, while the valid rows still filter', () => {
  // Arrange
  const rule = root('all', [
    row({ id: 'r1', criterion: 'kind', operator: 'is', value: 'Slides' }),
    row({ id: 'r2', criterion: 'size', operator: 'greater', value: -5 }),
  ])

  // Act
  const names = filterDocuments(rule, DOCUMENTS).map((file) => file.name)

  // Assert
  expect(names).toEqual(['Launch slides', 'Training slides'])
})

test('a nested group filters inside the group above it, and an empty nested group is left out', () => {
  // Arrange
  const rule = root('all', [
    row({ id: 'r1', criterion: 'kind', operator: 'is-not', value: 'Archive' }),
    {
      type: 'group',
      id: 'g1',
      match: 'any',
      children: [
        row({ id: 'r2', criterion: 'tag', operator: 'is', value: 'urgent' }),
        row({ id: 'r3', criterion: 'status', operator: 'is', value: 'Draft' }),
      ],
    },
    { type: 'group', id: 'g2', match: 'all', children: [newCondition('r4')] },
  ])

  // Act
  const names = filterDocuments(rule, DOCUMENTS).map((file) => file.name)

  // Assert
  expect(names).toEqual([
    'Quarterly report',
    'Report outline',
    'Budget sheet',
    'Launch slides',
    'Banner drafts',
    'Meeting notes',
    'Release notes',
  ])
  expect(isActive(rule.children[2] ?? rule)).toBe(false)
  expect(matchesNode(rule.children[2] ?? rule, QUARTERLY)).toBe(true)
})

test('rows are counted and numbered in reading order, across nested groups', () => {
  // Arrange
  const rule = root('all', [
    row({ id: 'a' }),
    {
      type: 'group',
      id: 'g1',
      match: 'any',
      children: [row({ id: 'b' }), row({ id: 'c' })],
    },
    row({ id: 'd' }),
  ])

  // Act
  const numbers = rowNumbers(rule)

  // Assert
  expect(conditionsOf(rule).map((condition) => condition.id)).toEqual([
    'a',
    'b',
    'c',
    'd',
  ])
  expect(countConditions(rule)).toBe(4)
  expect([...numbers.entries()]).toEqual([
    ['a', 1],
    ['b', 2],
    ['c', 3],
    ['d', 4],
  ])
})

test('nested groups are numbered in reading order, outer before inner', () => {
  // Arrange
  const rule = root('all', [
    {
      type: 'group',
      id: 'outer',
      match: 'all',
      children: [
        {
          type: 'group',
          id: 'inner',
          match: 'all',
          children: [row({ id: 'a' })],
        },
      ],
    },
    { type: 'group', id: 'second', match: 'all', children: [row({ id: 'b' })] },
  ])

  // Act
  const numbers = groupNumbers(rule)

  // Assert
  expect([...numbers.entries()]).toEqual([
    ['outer', 1],
    ['inner', 2],
    ['second', 3],
  ])
})

test('a node is found by its id at any depth, and the place of a nested row names its group and index', () => {
  // Arrange
  const inner = row({ id: 'b' })
  const rule = root('all', [
    row({ id: 'a' }),
    {
      type: 'group',
      id: 'g1',
      match: 'any',
      children: [row({ id: 'x' }), inner],
    },
  ])

  // Act
  const found = findNode(rule, 'b')
  const place = placeOf(rule, 'b')

  // Assert
  expect(found).toBe(inner)
  expect(findNode(rule, 'g1')?.type).toBe('group')
  expect(findNode(rule, ROOT_ID)).toBe(rule)
  expect(findNode(rule, 'missing')).toBeUndefined()
  expect(place?.parent.id).toBe('g1')
  expect(place?.index).toBe(1)
  expect(placeOf(rule, 'a')?.parent.id).toBe('root')
  expect(placeOf(rule, ROOT_ID)).toBeUndefined()
  expect(placeOf(rule, 'missing')).toBeUndefined()
})

test('depth counts the groups between the root and a node', () => {
  // Arrange
  const rule = root('all', [
    row({ id: 'a' }),
    {
      type: 'group',
      id: 'g1',
      match: 'all',
      children: [
        row({ id: 'b' }),
        { type: 'group', id: 'g2', match: 'all', children: [row({ id: 'c' })] },
      ],
    },
  ])

  // Act
  const depths = ['a', 'g1', 'b', 'g2', 'c', ROOT_ID, 'missing'].map((id) =>
    depthOf(rule, id),
  )

  // Assert
  expect(depths).toEqual([0, 0, 1, 1, 2, 0, 0])
})

test('a new row is added right after the row whose plus was pressed, in the same group', () => {
  // Arrange
  const rule = root('all', [
    row({ id: 'a' }),
    {
      type: 'group',
      id: 'g1',
      match: 'any',
      children: [row({ id: 'b' }), row({ id: 'c' })],
    },
  ])

  // Act
  const afterRoot = addConditionAfter(rule, 'a', 'n1')
  const afterNested = addConditionAfter(rule, 'b', 'n2')

  // Assert
  expect(conditionsOf(afterRoot).map((condition) => condition.id)).toEqual([
    'a',
    'n1',
    'b',
    'c',
  ])
  expect(conditionsOf(afterNested).map((condition) => condition.id)).toEqual([
    'a',
    'b',
    'n2',
    'c',
  ])
  expect(addConditionAfter(rule, 'missing', 'n3')).toBe(rule)
  expect(rule.children).toHaveLength(2)
})

test('the plus of a group adds a row at the end of that group, and the root takes one at its end', () => {
  // Arrange
  const rule = root('all', [
    { type: 'group', id: 'g1', match: 'any', children: [row({ id: 'b' })] },
    row({ id: 'a' }),
  ])

  // Act
  const inGroup = addConditionToGroup(rule, 'g1', 'n1')
  const inRoot = addConditionToGroup(rule, ROOT_ID, 'n2')

  // Assert
  expect(conditionsOf(inGroup).map((condition) => condition.id)).toEqual([
    'b',
    'n1',
    'a',
  ])
  expect(conditionsOf(inRoot).map((condition) => condition.id)).toEqual([
    'b',
    'a',
    'n2',
  ])
})

test('a row id and a missing id are no group to add a row to', () => {
  // Arrange
  const rule = root('all', [row({ id: 'a' })])

  // Act
  const toRow = addConditionToGroup(rule, 'a', 'n1')
  const toMissing = addConditionToGroup(rule, 'missing', 'n2')

  // Assert
  expect(toRow).toBe(rule)
  expect(toMissing).toBe(rule)
})

test('two presses of the plus of a nested group add two rows at its end, in the order pressed', () => {
  // Arrange
  const rule = root('all', [
    { type: 'group', id: 'g1', match: 'any', children: [row({ id: 'b' })] },
  ])

  // Act
  const next = addConditionToGroup(
    addConditionToGroup(rule, 'g1', 'n1'),
    'g1',
    'n2',
  )

  // Assert
  expect(conditionsOf(next).map((condition) => condition.id)).toEqual([
    'b',
    'n1',
    'n2',
  ])
})

test('a new group holds one new row, asks for all of it, and stands right after the row it was added from', () => {
  // Arrange
  const rule = root('all', [row({ id: 'a' }), row({ id: 'b' })])

  // Act
  const next = addGroupAfter(rule, 'a', 'g1', 'n1')

  // Assert
  expect(next.children.map((child) => child.id)).toEqual(['a', 'g1', 'b'])
  const group = next.children[1]
  expect(group?.type === 'group' ? group.match : null).toBe('all')
  expect(
    group?.type === 'group' ? group.children.map((child) => child.id) : [],
  ).toEqual(['n1'])
  expect(addGroupAfter(rule, 'missing', 'g2', 'n2')).toBe(rule)
})

test('removing a row takes it out and leaves the rows around it', () => {
  // Arrange
  const rule = root('all', [
    row({ id: 'a' }),
    row({ id: 'b' }),
    row({ id: 'c' }),
  ])

  // Act
  const next = removeNode(rule, 'b')

  // Assert
  expect(next.children.map((child) => child.id)).toEqual(['a', 'c'])
  expect(rule.children).toHaveLength(3)
})

test('removing the last row of a group takes the empty group with it, up through every empty group', () => {
  // Arrange
  const rule = root('all', [
    row({ id: 'a' }),
    {
      type: 'group',
      id: 'outer',
      match: 'all',
      children: [
        {
          type: 'group',
          id: 'inner',
          match: 'all',
          children: [row({ id: 'b' })],
        },
      ],
    },
  ])

  // Act
  const next = removeNode(rule, 'b')

  // Assert
  expect(next.children.map((child) => child.id)).toEqual(['a'])
})

test('removing a whole group takes its rows with it', () => {
  // Arrange
  const rule = root('all', [
    row({ id: 'a' }),
    {
      type: 'group',
      id: 'g1',
      match: 'any',
      children: [row({ id: 'b' }), row({ id: 'c' })],
    },
  ])

  // Act
  const next = removeNode(rule, 'g1')

  // Assert
  expect(conditionsOf(next).map((condition) => condition.id)).toEqual(['a'])
})

test('the root, a locked row and an id that is no node cannot be removed', () => {
  // Arrange
  const rule = root('all', [row({ id: 'a', locked: true }), row({ id: 'b' })])

  // Act
  const results = [ROOT_ID, 'a', 'missing'].map((id) => removeNode(rule, id))

  // Assert
  expect(results.every((result) => result === rule)).toBe(true)
})

test('the match of the root and of a nested group change on their own', () => {
  // Arrange
  const rule = root('all', [
    { type: 'group', id: 'g1', match: 'all', children: [row({ id: 'a' })] },
    row({ id: 'b' }),
  ])

  // Act
  const rootAny = setMatch(rule, ROOT_ID, 'any')
  const groupNone = setMatch(rule, 'g1', 'none')
  const rowIgnored = setMatch(rule, 'b', 'none')

  // Assert
  expect(rootAny.match).toBe('any')
  expect(groupNone.match).toBe('all')
  expect(groupNone.children[0]).toMatchObject({ id: 'g1', match: 'none' })
  expect(rowIgnored.children[1]).toEqual(row({ id: 'b' }))
})

test('changing the criterion resets the operator and the value, except that words stay words', () => {
  // Arrange
  const rule = root('all', [
    row({
      id: 'a',
      criterion: 'name',
      operator: 'begins-with',
      value: 'report',
    }),
    row({ id: 'b', criterion: 'kind', operator: 'is-not', value: 'Image' }),
  ])

  // Act
  const toTag = setCriterion(rule, 'a', 'tag')
  const toSize = setCriterion(rule, 'a', 'size')
  const toStatus = setCriterion(rule, 'b', 'status')

  // Assert
  expect(toTag.children[0]).toMatchObject({
    criterion: 'tag',
    operator: 'contains',
    value: 'report',
  })
  expect(toSize.children[0]).toMatchObject({
    criterion: 'size',
    operator: 'greater',
    value: null,
  })
  expect(toStatus.children[1]).toMatchObject({
    criterion: 'status',
    operator: 'is',
    value: 'Draft',
  })
})

test('a locked row keeps its criterion, its operator and its value', () => {
  // Arrange
  const locked = row({
    id: 'a',
    criterion: 'kind',
    operator: 'is-not',
    value: 'Archive',
    locked: true,
  })
  const rule = root('all', [locked])

  // Act
  const results = [
    setCriterion(rule, 'a', 'size'),
    setOperator(rule, 'a', 'is'),
    setValue(rule, 'a', 'Image'),
  ]

  // Assert
  expect(results.every((result) => result.children[0] === locked)).toBe(true)
})

test('an operator is taken only when the criterion of the row offers it', () => {
  // Arrange
  const rule = root('all', [
    row({ id: 'a', criterion: 'kind', operator: 'is', value: 'Image' }),
  ])

  // Act
  const isNot = setOperator(rule, 'a', 'is-not')
  const contains = setOperator(rule, 'a', 'contains')

  // Assert
  expect(isNot.children[0]).toMatchObject({ operator: 'is-not' })
  expect(contains.children[0]).toMatchObject({ operator: 'is' })
})

test('a group is skipped when an edit names a group id as a row', () => {
  // Arrange
  const rule = root('all', [
    { type: 'group', id: 'g1', match: 'all', children: [row({ id: 'a' })] },
  ])

  // Act
  const results = [
    setCriterion(rule, 'g1', 'size'),
    setOperator(rule, 'g1', 'is'),
    setValue(rule, 'g1', 'x'),
  ]

  // Assert
  expect(results.map((result) => result.children[0]?.id)).toEqual([
    'g1',
    'g1',
    'g1',
  ])
  expect(results.map((result) => conditionsOf(result)[0]?.value)).toEqual([
    '',
    '',
    '',
  ])
})

test('a value is set on the row with the id, in a nested group too', () => {
  // Arrange
  const rule = root('all', [
    { type: 'group', id: 'g1', match: 'all', children: [row({ id: 'a' })] },
  ])

  // Act
  const next = setValue(rule, 'a', 'budget')

  // Assert
  expect(conditionsOf(next)[0]?.value).toBe('budget')
  expect(conditionsOf(rule)[0]?.value).toBe('')
})

test('the rule is full at ten rows, and a group needs room for its row and no more than two levels', () => {
  // Arrange
  const nine = root(
    'all',
    Array.from({ length: 9 }, (_unused, index) =>
      row({ id: `r${String(index)}` }),
    ),
  )
  const ten = addConditionToGroup(nine, ROOT_ID, 'r9')
  const nested = root('all', [
    {
      type: 'group',
      id: 'g1',
      match: 'all',
      children: [
        row({ id: 'a' }),
        { type: 'group', id: 'g2', match: 'all', children: [row({ id: 'b' })] },
      ],
    },
    row({ id: 'c' }),
  ])

  // Act
  const answers = {
    nineTakesRow: canAddRule(nine),
    tenTakesRow: canAddRule(ten),
    nineTakesGroup: canAddGroup(nine, 'r0'),
    tenTakesGroup: canAddGroup(ten, 'r0'),
    groupAfterRootRow: canAddGroup(nested, 'c'),
    groupAfterLevelOneRow: canAddGroup(nested, 'a'),
    groupAfterLevelTwoRow: canAddGroup(nested, 'b'),
  }

  // Assert
  expect(answers).toEqual({
    nineTakesRow: true,
    tenTakesRow: false,
    nineTakesGroup: true,
    tenTakesGroup: false,
    groupAfterRootRow: true,
    groupAfterLevelOneRow: true,
    groupAfterLevelTwoRow: false,
  })
})
