import { expect, test } from 'vitest'

import {
  SAMPLE_TREE,
  actionForKey,
  cascaderReducer,
  columnsOf,
  findNode,
  hasNextLevel,
  initialCascaderState,
  labelOfPath,
  pathTo,
} from './cascader-model.ts'
import type { CascaderNode, CascaderState } from './cascader-model.ts'

/** A state with the panel open, for the tests that start from one. */
function openState(): CascaderState {
  return cascaderReducer(initialCascaderState(), { type: 'open' })
}

/**
 * Finds a node the tests name, so that a typo fails at once instead of reading `undefined` later.
 *
 * @param id - The node's id.
 * @returns The node.
 * @throws When the sample tree has no such node.
 */
function nodeNamed(id: string): CascaderNode {
  const node = findNode(SAMPLE_TREE, id)
  // A node the tree lacks is a mistake of the test
  if (node === undefined) {
    throw new Error(`The sample tree has no node ${id}.`)
  }
  return node
}

test('finds the ids of the path from the first column down to an end point', () => {
  // Arrange
  const id = 'millbrook'

  // Act
  const path = pathTo(SAMPLE_TREE, id)

  // Assert
  expect(path).toEqual(['marlowe-coast', 'ashby-reach', 'millbrook'])
})

test('finds the path of an option that only arrives after a wait, and none for an id the tree lacks', () => {
  // Arrange
  const arrived = 'pellam'
  const missing = 'nowhere'

  // Act
  const arrivedPath = pathTo(SAMPLE_TREE, arrived)
  const missingPath = pathTo(SAMPLE_TREE, missing)

  // Assert
  expect(arrivedPath).toEqual(['highmoor', 'eastfold', 'pellam'])
  expect(missingPath).toEqual([])
})

test('writes a path with each level divided by a slash', () => {
  // Arrange
  const ids = ['highmoor', 'cairn-vale', 'foxden']

  // Act
  const words = labelOfPath(ids)

  // Assert
  expect(words).toBe('Highmoor / Cairn Vale / Foxden')
})

test('says an option leads to a next level when it has children, an empty branch or a list that arrives later', () => {
  // Arrange
  const branch = nodeNamed('highmoor')
  const emptyBranch = nodeNamed('quietfen')
  const lateBranch = nodeNamed('eastfold')
  const endPoint = nodeNamed('millbrook')

  // Act
  const answers = [branch, emptyBranch, lateBranch, endPoint].map(hasNextLevel)

  // Assert
  expect(answers).toEqual([true, true, true, false])
})

test('lays out one column for each open option after the first column of top places', () => {
  // Arrange
  const trail = ['marlowe-coast', 'ashby-reach']

  // Act
  const columns = columnsOf(trail, [])

  // Assert
  expect(columns.map((column) => column.parentId)).toEqual([
    null,
    'marlowe-coast',
    'ashby-reach',
  ])
  expect(columns.at(-1)?.nodes.map((node) => node.label)).toEqual([
    'Millbrook',
    'Quay Street',
    'Tern Wharf',
  ])
})

test('marks the column of a branch that arrives later as loading until the branch is loaded', () => {
  // Arrange
  const trail = ['highmoor', 'eastfold']

  // Act
  const waiting = columnsOf(trail, []).at(-1)
  const arrived = columnsOf(trail, ['eastfold']).at(-1)

  // Assert
  expect(waiting?.status).toBe('loading')
  expect(arrived?.status).toBe('ready')
  expect(arrived?.nodes.map((node) => node.label)).toEqual(['Marren', 'Pellam'])
})

test('marks the column of a branch with nothing in it as empty, and adds none for an end point', () => {
  // Arrange
  const trail = ['quietfen', 'millbrook', 'not-a-place']

  // Act
  const columns = columnsOf(trail, [])

  // Assert
  expect(columns.map((column) => column.status)).toEqual(['ready', 'empty'])
})

test('opening the panel on a chosen path shows the columns that lead to the end point and gives it the keyboard', () => {
  // Arrange
  const chosen = cascaderReducer(openState(), {
    type: 'commit',
    id: 'windle',
  })

  // Act
  const reopened = cascaderReducer(chosen, { type: 'open' })

  // Assert
  expect(reopened.isOpen).toBe(true)
  expect(reopened.trail).toEqual(['marlowe-coast', 'tern-point'])
  expect(reopened.focusId).toBe('windle')
})

test('opening the panel with nothing chosen gives the keyboard to the first place that can be chosen', () => {
  // Arrange
  const state = initialCascaderState()

  // Act
  const opened = cascaderReducer(state, { type: 'open' })

  // Assert
  expect(opened.trail).toEqual([])
  expect(opened.focusId).toBe('marlowe-coast')
})

test('choosing an end point closes the panel, keeps the whole path and says what was chosen', () => {
  // Arrange
  const state = openState()

  // Act
  const chosen = cascaderReducer(state, { type: 'commit', id: 'millbrook' })

  // Assert
  expect(chosen.isOpen).toBe(false)
  expect(chosen.committed).toEqual([
    'marlowe-coast',
    'ashby-reach',
    'millbrook',
  ])
  expect(chosen.message).toBe(
    'Chosen: Marlowe Coast / Ashby Reach / Millbrook.',
  )
})

test('a disabled end point is not chosen: the panel stays open and the message says it is unavailable', () => {
  // Arrange
  const state = openState()

  // Act
  const refused = cascaderReducer(state, { type: 'commit', id: 'tern-wharf' })

  // Assert
  expect(refused.isOpen).toBe(true)
  expect(refused.committed).toEqual([])
  expect(refused.message).toBe('Tern Wharf is unavailable.')
})

test('opening a branch adds its column and gives the keyboard to its first place that can be chosen', () => {
  // Arrange
  const state = openState()

  // Act
  const opened = cascaderReducer(state, {
    type: 'expand',
    id: 'highmoor',
    depth: 0,
  })

  // Assert
  expect(opened.trail).toEqual(['highmoor'])
  expect(opened.focusId).toBe('cairn-vale')
  expect(opened.message).toBe('Highmoor opened, 2 places.')
})

test('opening a disabled branch opens nothing and says it is unavailable', () => {
  // Arrange
  const state = openState()

  // Act
  const refused = cascaderReducer(state, {
    type: 'expand',
    id: 'saltmere',
    depth: 0,
  })

  // Assert
  expect(refused.trail).toEqual([])
  expect(refused.message).toBe('Saltmere is unavailable.')
})

test('opening a branch with nothing in it keeps the keyboard on its option and says it is empty', () => {
  // Arrange
  const state = openState()

  // Act
  const opened = cascaderReducer(state, {
    type: 'expand',
    id: 'quietfen',
    depth: 0,
  })

  // Assert
  expect(opened.trail).toEqual(['quietfen'])
  expect(opened.focusId).toBe('quietfen')
  expect(opened.message).toBe('Quietfen has nothing in it yet.')
})

test('opening a branch that arrives later starts a load, and the arrival ends it', () => {
  // Arrange
  const inHighmoor = cascaderReducer(openState(), {
    type: 'expand',
    id: 'highmoor',
    depth: 0,
  })

  // Act
  const waiting = cascaderReducer(inHighmoor, {
    type: 'expand',
    id: 'eastfold',
    depth: 1,
  })
  const arrived = cascaderReducer(waiting, { type: 'loaded', id: 'eastfold' })

  // Assert
  expect(waiting.loadingId).toBe('eastfold')
  expect(waiting.message).toBe('Loading the places in Eastfold.')
  expect(arrived.loadingId).toBeNull()
  expect(arrived.loadedIds).toEqual(['eastfold'])
  expect(arrived.message).toBe('2 places arrived in Eastfold.')
})

test('a branch that has arrived opens at once the next time', () => {
  // Arrange
  const arrived = cascaderReducer(openState(), {
    type: 'loaded',
    id: 'eastfold',
  })

  // Act
  const opened = cascaderReducer(arrived, {
    type: 'expand',
    id: 'eastfold',
    depth: 1,
  })

  // Assert
  expect(opened.loadingId).toBeNull()
  expect(opened.focusId).toBe('marren')
})

test('going back from a column drops the columns after it and returns the keyboard to the option that opened it', () => {
  // Arrange
  const deep = cascaderReducer(
    cascaderReducer(openState(), {
      type: 'expand',
      id: 'marlowe-coast',
      depth: 0,
    }),
    { type: 'expand', id: 'ashby-reach', depth: 1 },
  )

  // Act
  const back = cascaderReducer(deep, { type: 'back', depth: 2 })
  const backAgain = cascaderReducer(back, { type: 'back', depth: 1 })
  const atTheFirst = cascaderReducer(backAgain, { type: 'back', depth: 0 })

  // Assert
  expect(back.trail).toEqual(['marlowe-coast', 'ashby-reach'])
  expect(back.focusId).toBe('ashby-reach')
  expect(backAgain.trail).toEqual(['marlowe-coast'])
  expect(backAgain.focusId).toBe('marlowe-coast')
  expect(atTheFirst).toBe(backAgain)
})

test('going up one level in the phone layout removes the last column and returns the keyboard to the option that opened it', () => {
  // Arrange
  const deep = cascaderReducer(
    cascaderReducer(openState(), {
      type: 'expand',
      id: 'highmoor',
      depth: 0,
    }),
    { type: 'expand', id: 'cairn-vale', depth: 1 },
  )

  // Act
  const up = cascaderReducer(deep, { type: 'up' })

  // Assert
  expect(up.trail).toEqual(['highmoor'])
  expect(up.focusId).toBe('cairn-vale')
})

test('closing the panel without a choice keeps the chosen path and puts away a load on its way', () => {
  // Arrange
  const chosen = cascaderReducer(openState(), { type: 'commit', id: 'foxden' })
  const loading = cascaderReducer(cascaderReducer(chosen, { type: 'open' }), {
    type: 'expand',
    id: 'eastfold',
    depth: 1,
  })

  // Act
  const closed = cascaderReducer(loading, { type: 'close' })

  // Assert
  expect(closed.isOpen).toBe(false)
  expect(closed.committed).toEqual(['highmoor', 'cairn-vale', 'foxden'])
  expect(closed.loadingId).toBeNull()
})

test('moving the keyboard to an option only records which option has it', () => {
  // Arrange
  const state = openState()

  // Act
  const moved = cascaderReducer(state, { type: 'focus', id: 'highmoor' })

  // Assert
  expect(moved.focusId).toBe('highmoor')
  expect(moved.trail).toEqual(state.trail)
})

test('an unknown id to expand changes nothing', () => {
  // Arrange
  const state = openState()

  // Act
  const same = cascaderReducer(state, {
    type: 'expand',
    id: 'nowhere',
    depth: 0,
  })

  // Assert
  expect(same).toBe(state)
})

test('the arrow keys move within a column and stop at its ends, and Home and End go to them', () => {
  // Arrange
  const first = {
    column: SAMPLE_TREE,
    node: nodeNamed('marlowe-coast'),
    depth: 0,
    layout: 'columns',
  } as const
  const last = { ...first, node: nodeNamed('quietfen') }

  // Act
  const down = actionForKey('ArrowDown', first)
  const upAtTop = actionForKey('ArrowUp', first)
  const downAtEnd = actionForKey('ArrowDown', last)
  const home = actionForKey('Home', last)
  const end = actionForKey('End', first)

  // Assert
  expect(down).toEqual({ type: 'focus', id: 'highmoor' })
  expect(upAtTop).toEqual({ type: 'focus', id: 'marlowe-coast' })
  expect(downAtEnd).toEqual({ type: 'focus', id: 'quietfen' })
  expect(home).toEqual({ type: 'focus', id: 'marlowe-coast' })
  expect(end).toEqual({ type: 'focus', id: 'quietfen' })
})

test('Right, Enter and Space open a level of a branch, and Enter and Space choose an end point while Right does nothing', () => {
  // Arrange
  const branch = {
    column: SAMPLE_TREE,
    node: nodeNamed('highmoor'),
    depth: 0,
    layout: 'columns',
  } as const
  const endPoint = {
    column: nodeNamed('ashby-reach').children ?? [],
    node: nodeNamed('millbrook'),
    depth: 2,
    layout: 'columns',
  } as const

  // Act
  const right = actionForKey('ArrowRight', branch)
  const enter = actionForKey('Enter', branch)
  const space = actionForKey(' ', branch)
  const choose = actionForKey('Enter', endPoint)
  const rightOnEnd = actionForKey('ArrowRight', endPoint)

  // Assert
  expect(right).toEqual({ type: 'expand', id: 'highmoor', depth: 0 })
  expect(enter).toEqual({ type: 'expand', id: 'highmoor', depth: 0 })
  expect(space).toEqual({ type: 'expand', id: 'highmoor', depth: 0 })
  expect(choose).toEqual({ type: 'commit', id: 'millbrook' })
  expect(rightOnEnd).toBeNull()
})

test('Left and Backspace go back a column in the columns layout and up a level in the phone layout, and nothing from the first column', () => {
  // Arrange
  const deepColumns = {
    column: nodeNamed('cairn-vale').children ?? [],
    node: nodeNamed('foxden'),
    depth: 2,
    layout: 'columns',
  } as const
  const deepDrill = { ...deepColumns, layout: 'drill' } as const
  const firstColumn = { ...deepColumns, depth: 0 } as const

  // Act
  const left = actionForKey('ArrowLeft', deepColumns)
  const backspaceOnPhone = actionForKey('Backspace', deepDrill)
  const noWayBack = actionForKey('ArrowLeft', firstColumn)

  // Assert
  expect(left).toEqual({ type: 'back', depth: 2 })
  expect(backspaceOnPhone).toEqual({ type: 'up' })
  expect(noWayBack).toBeNull()
})

test('a key the cascader does not take is left to the browser', () => {
  // Arrange
  const context = {
    column: SAMPLE_TREE,
    node: nodeNamed('highmoor'),
    depth: 0,
    layout: 'columns',
  } as const

  // Act
  const action = actionForKey('Tab', context)

  // Assert
  expect(action).toBeNull()
})
