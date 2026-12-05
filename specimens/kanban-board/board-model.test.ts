import { expect, test } from 'vitest'

import {
  boardReducer,
  cardOf,
  cardStatusOf,
  dropTargetOf,
  initialBoardState,
  isKeyHandled,
  longestMessage,
  moveCard,
  phaseOf,
  gapAt,
  scrollStepAt,
  stepPosition,
  targetAt,
} from './board-model.ts'
import type { BoardState } from './board-model.ts'

/** The ids of every column's cards, in column order. */
function cardIdsOf(state: Pick<BoardState, 'columns'>): string[][] {
  return state.columns.map((column) => [...column.cardIds])
}

test('moving a card to another column takes it out of its old column and puts it at the index asked', () => {
  // Arrange
  const { columns } = initialBoardState()

  // Act
  const moved = moveCard(columns, 'outline', { columnId: 'done', index: 0 })

  // Assert
  expect(cardIdsOf({ columns: moved })).toEqual([
    ['palette', 'checklist'],
    ['layout', 'review'],
    ['outline'],
  ])
})

test('moving a card within its column reorders it and keeps every card', () => {
  // Arrange
  const { columns } = initialBoardState()

  // Act
  const moved = moveCard(columns, 'checklist', { columnId: 'todo', index: 0 })

  // Assert
  expect(cardIdsOf({ columns: moved })).toEqual([
    ['checklist', 'outline', 'palette'],
    ['layout', 'review'],
    [],
  ])
})

test('an index past the end of a column puts the card last, and a column that does not exist moves nothing', () => {
  // Arrange
  const { columns } = initialBoardState()

  // Act
  const atEnd = moveCard(columns, 'outline', { columnId: 'doing', index: 99 })
  const nowhere = moveCard(columns, 'outline', { columnId: 'later', index: 0 })

  // Assert
  expect(cardIdsOf({ columns: atEnd })[1]).toEqual([
    'layout',
    'review',
    'outline',
  ])
  expect(nowhere).toBe(columns)
})

test('arrow keys step within a column, cross to the next column and stop at the edges of the board', () => {
  // Arrange
  const { columns } = initialBoardState()

  // Act
  const right = stepPosition(
    columns,
    { columnId: 'todo', index: 2 },
    'ArrowRight',
  )
  const left = stepPosition(
    columns,
    { columnId: 'todo', index: 0 },
    'ArrowLeft',
  )
  const up = stepPosition(columns, { columnId: 'todo', index: 0 }, 'ArrowUp')
  const down = stepPosition(
    columns,
    { columnId: 'todo', index: 2 },
    'ArrowDown',
  )

  // Assert
  expect(right).toEqual({ columnId: 'doing', index: 2 })
  expect(left).toEqual({ columnId: 'todo', index: 0 })
  expect(up).toEqual({ columnId: 'todo', index: 0 })
  expect(down).toEqual({ columnId: 'todo', index: 2 })
})

test('Space picks a card up, an arrow moves it to the next column, Enter drops it, and each step is announced', () => {
  // Arrange
  const start = initialBoardState()

  // Act
  const pickedUp = boardReducer(start, {
    type: 'key',
    key: ' ',
    cardId: 'palette',
  })
  const moved = boardReducer(pickedUp, {
    type: 'key',
    key: 'ArrowRight',
    cardId: 'palette',
  })
  const dropped = boardReducer(moved, {
    type: 'key',
    key: 'Enter',
    cardId: 'palette',
  })

  // Assert
  expect(pickedUp.message).toBe(
    'Picked up Pick the palette, position 2 of 3 in To do. Arrow keys move it, Space or Enter drops it, Escape cancels.',
  )
  expect(moved.message).toBe(
    'Moved Pick the palette to position 2 of 3 in In progress.',
  )
  expect(dropped.message).toBe(
    'Dropped Pick the palette at position 2 of 3 in In progress.',
  )
  expect(cardIdsOf(dropped)).toEqual([
    ['outline', 'checklist'],
    ['layout', 'palette', 'review'],
    [],
  ])
  expect(dropped.held).toBeNull()
  expect(dropped.droppedCardId).toBe('palette')
})

test('Escape puts a card picked up with the keyboard back where it was and marks no card as dropped', () => {
  // Arrange
  const start = initialBoardState()
  const pickedUp = boardReducer(start, {
    type: 'key',
    key: 'Enter',
    cardId: 'outline',
  })
  const moved = boardReducer(pickedUp, {
    type: 'key',
    key: 'ArrowRight',
    cardId: 'outline',
  })

  // Act
  const cancelled = boardReducer(moved, {
    type: 'key',
    key: 'Escape',
    cardId: 'outline',
  })

  // Assert
  expect(cardIdsOf(cancelled)).toEqual(cardIdsOf(start))
  expect(cancelled.message).toBe(
    'Cancelled. Write the outline is back at position 1 of 3 in To do.',
  )
  expect(cancelled.droppedCardId).toBeNull()
})

test('a card at the edge of the board says it cannot move further and stays in hand', () => {
  // Arrange
  const pickedUp = boardReducer(initialBoardState(), {
    type: 'key',
    key: ' ',
    cardId: 'outline',
  })

  // Act
  const blocked = boardReducer(pickedUp, {
    type: 'key',
    key: 'ArrowUp',
    cardId: 'outline',
  })

  // Assert
  expect(blocked.message).toBe(
    'Write the outline cannot move further. It stays at position 1 of 3 in To do.',
  )
  expect(blocked.held?.cardId).toBe('outline')
})

test('a locked card is not picked up and the board says why', () => {
  // Arrange
  const start = initialBoardState()

  // Act
  const result = boardReducer(start, {
    type: 'key',
    key: 'Enter',
    cardId: 'review',
  })

  // Assert
  expect(result.held).toBeNull()
  expect(result.message).toBe(
    'Wait for sign-off is locked and cannot be moved.',
  )
})

test('a pointer drag grabs a card, aims it at a column and drops it there on release', () => {
  // Arrange
  const start = initialBoardState()

  // Act
  const grabbed = boardReducer(start, { type: 'grab', cardId: 'palette' })
  const aimed = boardReducer(grabbed, {
    type: 'aim',
    target: { columnId: 'done', index: 0 },
  })
  const released = boardReducer(aimed, { type: 'release' })

  // Assert
  expect(grabbed.message).toBe(
    'Dragging Pick the palette. Release over a column to drop it.',
  )
  expect(aimed.message).toBe('Drop target: Done, position 1.')
  expect(released.message).toBe(
    'Dropped Pick the palette at position 1 of 1 in Done.',
  )
  expect(cardIdsOf(released)).toEqual([
    ['outline', 'checklist'],
    ['layout', 'review'],
    ['palette'],
  ])
})

test('releasing a pointer drag outside every column leaves the card in its column', () => {
  // Arrange
  const grabbed = boardReducer(initialBoardState(), {
    type: 'grab',
    cardId: 'palette',
  })
  const aimedAway = boardReducer(grabbed, { type: 'aim', target: null })

  // Act
  const released = boardReducer(aimedAway, { type: 'release' })

  // Assert
  expect(cardIdsOf(released)).toEqual([
    ['outline', 'palette', 'checklist'],
    ['layout', 'review'],
    [],
  ])
})

test('Escape belongs to the board only while a card is in hand', () => {
  // Arrange
  const idle = initialBoardState()
  const holding = boardReducer(idle, {
    type: 'key',
    key: ' ',
    cardId: 'outline',
  })

  // Act
  const idleEscape = isKeyHandled(idle, 'Escape')
  const holdingEscape = isKeyHandled(holding, 'Escape')

  // Assert
  expect(idleEscape).toBe(false)
  expect(holdingEscape).toBe(true)
})

test('the drop target is the column under the pointer and the number of cards above it', () => {
  // Arrange
  const columns = [
    {
      columnId: 'todo',
      left: 0,
      top: 0,
      right: 100,
      bottom: 200,
      cards: [
        { left: 0, top: 0, right: 100, bottom: 40 },
        { left: 0, top: 50, right: 100, bottom: 90 },
      ],
    },
  ]

  // Act
  const below = targetAt(columns, { x: 50, y: 120 })
  const between = targetAt(columns, { x: 50, y: 60 })
  const outside = targetAt(columns, { x: 150, y: 10 })

  // Assert
  expect(below).toEqual({ columnId: 'todo', index: 2 })
  expect(between).toEqual({ columnId: 'todo', index: 1 })
  expect(outside).toBeNull()
})

test('a column puts the landing line in front of the card that would stand below the dropped one, last past the end, and in an empty column too', () => {
  // Arrange
  const [todo, , done] = initialBoardState().columns
  // The sample board has three columns; the test needs the first and the last
  if (todo === undefined || done === undefined) {
    throw new Error('The sample board has three columns.')
  }

  // Act
  const inTodo = gapAt(todo, 'outline', { columnId: 'todo', index: 1 })
  const atTheTop = gapAt(todo, 'checklist', { columnId: 'todo', index: 0 })
  const atTheEnd = gapAt(todo, 'outline', { columnId: 'todo', index: 2 })
  const inDone = gapAt(done, 'outline', { columnId: 'done', index: 0 })
  const inAnotherColumn = gapAt(todo, 'outline', { columnId: 'done', index: 0 })
  const noTarget = gapAt(todo, 'outline', null)

  // Assert
  expect(inTodo).toBe(2)
  expect(atTheTop).toBe(0)
  expect(atTheEnd).toBe(3)
  expect(inDone).toBe(0)
  expect(inAnotherColumn).toBeNull()
  expect(noTarget).toBeNull()
})

test('a drag that aims at the place it already aims at leaves the board the very same object, so that a pointer move over one place renders nothing', () => {
  // Arrange
  const grabbed = boardReducer(initialBoardState(), {
    type: 'grab',
    cardId: 'palette',
  })
  const aimed = boardReducer(grabbed, {
    type: 'aim',
    target: { columnId: 'done', index: 0 },
  })

  // Act
  const aimedAgain = boardReducer(aimed, {
    type: 'aim',
    target: { columnId: 'done', index: 0 },
  })

  // Assert
  expect(aimedAgain).toBe(aimed)
})

test('grabbing a locked card with a pointer holds nothing and says the card is locked', () => {
  // Arrange
  const start = initialBoardState()

  // Act
  const result = boardReducer(start, { type: 'grab', cardId: 'review' })

  // Assert
  expect(result.held).toBeNull()
  expect(result.message).toBe(
    'Wait for sign-off is locked and cannot be moved.',
  )
})

test('Escape during a pointer drag leaves every card where it was and says where the card is', () => {
  // Arrange
  const grabbed = boardReducer(initialBoardState(), {
    type: 'grab',
    cardId: 'palette',
  })
  const aimed = boardReducer(grabbed, {
    type: 'aim',
    target: { columnId: 'done', index: 0 },
  })

  // Act
  const cancelled = boardReducer(aimed, {
    type: 'key',
    key: 'Escape',
    cardId: 'palette',
  })

  // Assert
  expect(cardIdsOf(cancelled)).toEqual([
    ['outline', 'palette', 'checklist'],
    ['layout', 'review'],
    [],
  ])
  expect(cancelled.held).toBeNull()
  expect(cancelled.message).toBe(
    'Cancelled. Pick the palette is back at position 2 of 3 in To do.',
  )
})

test('Space during a pointer drag does not drop the card: only the pointer drops it', () => {
  // Arrange
  const grabbed = boardReducer(initialBoardState(), {
    type: 'grab',
    cardId: 'palette',
  })

  // Act
  const afterSpace = boardReducer(grabbed, {
    type: 'key',
    key: ' ',
    cardId: 'palette',
  })

  // Assert
  expect(afterSpace).toBe(grabbed)
})

test('a drag that is aimed outside every column says so and drops nothing on release', () => {
  // Arrange
  const grabbed = boardReducer(initialBoardState(), {
    type: 'grab',
    cardId: 'palette',
  })
  const aimedAway = boardReducer(grabbed, {
    type: 'aim',
    target: { columnId: 'done', index: 0 },
  })

  // Act
  const outside = boardReducer(aimedAway, { type: 'aim', target: null })
  const released = boardReducer(outside, { type: 'release' })

  // Assert
  expect(outside.message).toBe(
    'Pick the palette is outside the columns. Release over a column to drop it.',
  )
  expect(released.message).toBe(
    'Pick the palette was not moved. It stays at position 2 of 3 in To do.',
  )
  expect(released.droppedCardId).toBeNull()
})

test('the board names its phase: rest, picked up, drag in progress, drop target and after drop', () => {
  // Arrange
  const rest = initialBoardState()
  const pickedUp = boardReducer(rest, {
    type: 'key',
    key: ' ',
    cardId: 'outline',
  })
  const dragging = boardReducer(rest, { type: 'grab', cardId: 'outline' })
  const overTarget = boardReducer(dragging, {
    type: 'aim',
    target: { columnId: 'done', index: 0 },
  })
  const afterDrop = boardReducer(overTarget, { type: 'release' })

  // Act
  const phases = [rest, pickedUp, dragging, overTarget, afterDrop].map(phaseOf)

  // Assert
  expect(phases).toEqual([
    'rest',
    'picked-up',
    'dragging',
    'drop-target',
    'after-drop',
  ])
})

test('a dropped card stays marked as dropped until the next card is picked up', () => {
  // Arrange
  const dropped = boardReducer(
    boardReducer(initialBoardState(), {
      type: 'key',
      key: 'Enter',
      cardId: 'outline',
    }),
    { type: 'key', key: ' ', cardId: 'outline' },
  )

  // Act
  const nextPickUp = boardReducer(dropped, {
    type: 'key',
    key: ' ',
    cardId: 'palette',
  })

  // Assert
  expect(dropped.droppedCardId).toBe('outline')
  expect(nextPickUp.droppedCardId).toBeNull()
})

test('the board scrolls towards an edge faster the closer the pointer comes, and not at all away from the edges', () => {
  // Arrange
  const board = { left: 0, right: 400 }

  // Act
  const middle = scrollStepAt(200, board)
  const nearStart = scrollStepAt(28, board)
  const atStart = scrollStepAt(0, board)
  const beyondStart = scrollStepAt(-30, board)
  const nearEnd = scrollStepAt(372, board)
  const atEnd = scrollStepAt(400, board)

  // Assert
  expect(middle).toBe(0)
  expect(nearStart).toBe(-9)
  expect(atStart).toBe(-18)
  expect(beyondStart).toBe(-18)
  expect(nearEnd).toBe(9)
  expect(atEnd).toBe(18)
})

test('a card that arrives from the side may take the slot below the last card, and an arrow up at the top changes nothing', () => {
  // Arrange
  const { columns } = initialBoardState()

  // Act
  const intoDone = stepPosition(
    columns,
    { columnId: 'doing', index: 1 },
    'ArrowRight',
  )
  const backToDoing = stepPosition(
    columns,
    { columnId: 'done', index: 0 },
    'ArrowLeft',
  )

  // Assert
  expect(intoDone).toEqual({ columnId: 'done', index: 0 })
  expect(backToDoing).toEqual({ columnId: 'doing', index: 0 })
})

test("arrows are not the board's while nothing is in hand, so the page can scroll with them", () => {
  // Arrange
  const idle = initialBoardState()

  // Act
  const arrow = isKeyHandled(idle, 'ArrowDown')
  const space = isKeyHandled(idle, ' ')

  // Assert
  expect(arrow).toBe(false)
  expect(space).toBe(true)
})

test('each card shows its status: locked, in hand, dragging, dropped or rest', () => {
  // Arrange
  const rest = initialBoardState()
  const pickedUp = boardReducer(rest, {
    type: 'key',
    key: ' ',
    cardId: 'outline',
  })
  const dragging = boardReducer(rest, { type: 'grab', cardId: 'palette' })
  const dropped = boardReducer(
    boardReducer(rest, { type: 'key', key: ' ', cardId: 'outline' }),
    { type: 'key', key: ' ', cardId: 'outline' },
  )
  const statusOf = (state: typeof rest, cardId: string) => {
    const card = cardOf(cardId)
    // A card the sample board lacks would be a mistake of the test
    if (card === undefined) {
      throw new Error(`The sample board has a card ${cardId}.`)
    }
    return cardStatusOf(card, state)
  }

  // Act
  const statuses = [
    statusOf(rest, 'review'),
    statusOf(rest, 'outline'),
    statusOf(pickedUp, 'outline'),
    statusOf(dragging, 'palette'),
    statusOf(dropped, 'outline'),
  ]

  // Assert
  expect(statuses).toEqual([
    'locked',
    'rest',
    'picked-up',
    'dragging',
    'dropped',
  ])
})

test('only a card dragged by a pointer has a drop target, and only once the pointer is over a column', () => {
  // Arrange
  const rest = initialBoardState()
  const pickedUp = boardReducer(rest, {
    type: 'key',
    key: ' ',
    cardId: 'outline',
  })
  const dragging = boardReducer(rest, { type: 'grab', cardId: 'outline' })
  const overDone = boardReducer(dragging, {
    type: 'aim',
    target: { columnId: 'done', index: 0 },
  })

  // Act
  const targets = [rest, pickedUp, dragging, overDone].map(dropTargetOf)

  // Assert
  expect(targets).toEqual([null, null, null, { columnId: 'done', index: 0 }])
})

test('the longest sentence the status panel keeps room for is the pick up of the longest title, in the last place of the column with the longest name', () => {
  // Arrange
  // Nothing to set up: the sentence comes from the board's own cards and columns

  // Act
  const sentence = longestMessage()

  // Assert
  expect(sentence).toBe(
    'Picked up Draft the checklist, position 5 of 5 in In progress. Arrow keys move it, Space or Enter drops it, Escape cancels.',
  )
})

test('no sentence the board says is longer than the one the status panel keeps room for, so that no message moves the columns', () => {
  // Arrange
  const room = longestMessage().length
  const said: string[] = [initialBoardState().message]
  const keys = [
    'ArrowRight',
    'ArrowRight',
    'ArrowRight',
    'ArrowDown',
    'ArrowUp',
    'ArrowLeft',
    'ArrowLeft',
    'ArrowLeft',
    'ArrowUp',
    ' ',
  ]

  // Act
  // Each card: picked up by keyboard and walked to every edge, then dragged by a pointer to a column, to no column and to a drop
  for (const cardId of [
    'outline',
    'palette',
    'checklist',
    'layout',
    'review',
  ]) {
    let state = initialBoardState()
    // Each key of the card walked to every edge, space first (the card in hand)
    for (const key of [' ', ...keys]) {
      state = boardReducer(state, { type: 'key', key, cardId })
      said.push(state.message)
    }
    state = boardReducer(initialBoardState(), { type: 'grab', cardId })
    said.push(state.message)
    // A pointer drag that ends at no column and at a column
    for (const target of [null, { columnId: 'doing', index: 1 }]) {
      state = boardReducer(state, { type: 'aim', target })
      said.push(state.message)
    }
    state = boardReducer(state, { type: 'release' })
    said.push(state.message)
  }

  // Assert
  expect(said.length).toBeGreaterThan(50)
  expect(said.filter((sentence) => sentence.length > room)).toEqual([])
})
