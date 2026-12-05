import { expect, test } from 'vitest'

import {
  focusAfterDelete,
  graphReducer,
  initialGraphState,
  isInProgress,
  lineCountAt,
  lineEndsOf,
  lineKeyAction,
  lineStatusOf,
  lineWords,
  nodeKeyAction,
  nodeStatusOf,
  phaseOf,
  portLabelOf,
  portStatusOf,
} from './graph-model.ts'
import type { GraphAction } from './graph-model.ts'

/** The ports the sample graph's tests aim at. */
const TONE_2_OUT = { nodeId: 'tone-2', portId: 'out' }
const MIX_A = { nodeId: 'mix-1', portId: 'a' }
const MIX_B = { nodeId: 'mix-1', portId: 'b' }
const SPEAKER_IN = { nodeId: 'speaker-1', portId: 'in' }
const MIX_OUT = { nodeId: 'mix-1', portId: 'out' }

test('the sample graph starts with two tones, a mixer and a speaker, the first tone joined to the mixer and the mixer to the speaker, and nothing selected', () => {
  // Arrange
  const state = initialGraphState()

  // Act
  const names = state.nodes.map((node) => node.name)
  const lines = state.lines.map((line) => lineWords(state, line))

  // Assert
  expect(names).toEqual(['Tone 1', 'Tone 2', 'Mix 1', 'Speaker 1'])
  expect(lines).toEqual([
    'Tone 1 output to Mix 1 input A',
    'Mix 1 output to Speaker 1 input',
  ])
  expect(state.selection).toBeNull()
  expect(phaseOf(state)).toBe('idle')
  expect(isInProgress(state)).toBe(false)
})

test('adding a tone puts a node named Tone 3 at the first free place, selects it and says so', () => {
  // Arrange
  const state = initialGraphState()

  // Act
  const next = graphReducer(state, { type: 'add-node', kind: 'tone' })

  // Assert
  expect(next.nodes).toHaveLength(5)
  expect(next.nodes[4]).toEqual({
    id: 'node-1',
    kind: 'tone',
    name: 'Tone 3',
    x: 22,
    y: 272,
  })
  expect(next.selection).toEqual({ kind: 'node', id: 'node-1' })
  expect(next.message).toBe('Added Tone 3 at x 22, y 272.')
  expect(phaseOf(next)).toBe('selected')
})

test('adding nodes until the canvas is full ends with a refusal that says there is no free place, and the graph is left as it was', () => {
  // Arrange
  let state = initialGraphState()
  let added = 0

  // Act
  // Keep adding tones until one is refused, with a stop in case the rule never refuses
  while (added < 30 && !state.message.startsWith('There is no free place')) {
    state = graphReducer(state, { type: 'add-node', kind: 'tone' })
    added += 1
  }

  // Assert
  expect(state.message).toBe(
    'There is no free place for another node. Delete one or move one first.',
  )
  expect(state.nodes).toHaveLength(8)
  expect(added).toBe(5)
})

test('an arrow key moves a node 16 px, Shift moves it 48 px, the node is selected, and the lines follow it', () => {
  // Arrange
  const state = initialGraphState()
  const moveRight: GraphAction = {
    type: 'nudge',
    nodeId: 'mix-1',
    dx: 16,
    dy: 0,
  }
  const moveDownFar: GraphAction = {
    type: 'nudge',
    nodeId: 'mix-1',
    dx: 0,
    dy: 48,
  }

  // Act
  const afterRight = graphReducer(state, moveRight)
  const afterDown = graphReducer(afterRight, moveDownFar)
  const lineEnds = afterDown.lines.map((line) => lineEndsOf(afterDown, line))

  // Assert
  expect(afterRight.message).toBe('Moved Mix 1 to x 268, y 84.')
  expect(afterDown.message).toBe('Moved Mix 1 to x 268, y 132.')
  expect(afterDown.selection).toEqual({ kind: 'node', id: 'mix-1' })
  expect(lineEnds).toEqual([
    { start: { x: 158, y: 90 }, end: { x: 268, y: 198 } },
    { start: { x: 404, y: 286 }, end: { x: 482, y: 238 } },
  ])
})

test('a node at the right edge of the canvas stays there when the right arrow is pressed, and says it is at the edge', () => {
  // Arrange
  const state = initialGraphState()

  // Act
  const next = graphReducer(state, {
    type: 'nudge',
    nodeId: 'speaker-1',
    dx: 16,
    dy: 0,
  })

  // Assert
  expect(next.nodes[3]).toEqual(state.nodes[3])
  expect(next.message).toBe('Speaker 1 is at the right edge of the canvas.')
})

test('dragging a node by a pointer moves it to where the pointer takes it, keeps it on the canvas, and says where it landed', () => {
  // Arrange
  const state = initialGraphState()

  // Act
  const begun = graphReducer(state, { type: 'drag-begin', nodeId: 'tone-2' })
  const phaseWhileDragging = phaseOf(begun)
  const statusesWhileDragging = begun.nodes.map((node) =>
    nodeStatusOf(begun, node),
  )
  const moved = graphReducer(begun, {
    type: 'drag-to',
    nodeId: 'tone-2',
    position: { x: 100, y: 500 },
  })
  const ended = graphReducer(moved, { type: 'drag-end' })

  // Assert
  expect(phaseWhileDragging).toBe('moving')
  expect(statusesWhileDragging).toEqual(['rest', 'moving', 'rest', 'rest'])
  expect(moved.nodes[1]).toMatchObject({ x: 100, y: 312 })
  expect(ended.message).toBe('Moved Tone 2 to x 100, y 312.')
  expect(ended.gesture).toEqual({ mode: 'none' })
  expect(ended.selection).toEqual({ kind: 'node', id: 'tone-2' })
})

test('Escape during a pointer drag puts the node back where it was taken from', () => {
  // Arrange
  const state = initialGraphState()
  const dragged = [
    { type: 'drag-begin', nodeId: 'tone-2' },
    { type: 'drag-to', nodeId: 'tone-2', position: { x: 300, y: 300 } },
  ] satisfies GraphAction[]
  const midDrag = dragged.reduce(graphReducer, state)

  // Act
  const cancelled = graphReducer(midDrag, { type: 'cancel' })

  // Assert
  expect(cancelled.nodes[1]).toMatchObject({ x: 22, y: 168 })
  expect(cancelled.message).toBe('Cancelled. Tone 2 is back at x 22, y 168.')
  expect(cancelled.gesture).toEqual({ mode: 'none' })
})

test('a press on one port and then on another joins them with a line, selects it and shows the graph as connected', () => {
  // Arrange
  const state = initialGraphState()

  // Act
  const started = graphReducer(state, { type: 'port', port: TONE_2_OUT })
  const phaseWhileStarted = phaseOf(started)
  const joined = graphReducer(started, { type: 'port', port: MIX_B })

  // Assert
  expect(started.message).toBe(
    'Line started at Tone 2 output. Choose another port with Enter, a click or a tap, or press Escape to cancel.',
  )
  expect(phaseWhileStarted).toBe('drawing')
  expect(joined.lines).toHaveLength(3)
  expect(joined.lines[2]).toEqual({
    id: 'line-3',
    from: TONE_2_OUT,
    to: MIX_B,
  })
  expect(joined.message).toBe('Joined Tone 2 output to Mix 1 input B.')
  expect(joined.selection).toEqual({ kind: 'line', id: 'line-3' })
  expect(phaseOf(joined)).toBe('connected')
  expect(joined.lines.map((line) => lineStatusOf(joined, line))).toEqual([
    'rest',
    'rest',
    'joined',
  ])
  expect(lineCountAt(joined.lines, MIX_B)).toBe(1)
})

test('the connected state ends with the next step: selecting something else makes the graph merely selected', () => {
  // Arrange
  const steps: GraphAction[] = [
    { type: 'port', port: TONE_2_OUT },
    { type: 'port', port: MIX_B },
  ]
  const joined = steps.reduce(graphReducer, initialGraphState())

  // Act
  const next = graphReducer(joined, {
    type: 'select',
    target: { kind: 'node', id: 'tone-1' },
  })

  // Assert
  expect(phaseOf(joined)).toBe('connected')
  expect(phaseOf(next)).toBe('selected')
  expect(next.message).toBe('Selected Tone 1.')
})

test('joining a port to itself is refused, the refusal says why, and the line stays open for another port', () => {
  // Arrange
  const started = graphReducer(initialGraphState(), {
    type: 'port',
    port: TONE_2_OUT,
  })

  // Act
  const again = graphReducer(started, { type: 'port', port: TONE_2_OUT })

  // Assert
  expect(again.message).toBe(
    'Refused. Tone 2 output cannot join itself. A line runs between two ports.',
  )
  expect(again.lines).toHaveLength(2)
  expect(again.gesture.mode).toBe('drawing')
})

test('a second line into an input that already has one is refused with the reason, and the next try at the free input joins', () => {
  // Arrange
  const started = graphReducer(initialGraphState(), {
    type: 'port',
    port: TONE_2_OUT,
  })

  // Act
  const refused = graphReducer(started, { type: 'port', port: MIX_A })
  const retried = graphReducer(refused, { type: 'port', port: MIX_B })

  // Assert
  expect(refused.message).toBe(
    'Refused. Mix 1 input A already has a line, and an input takes only one. Delete that line first.',
  )
  expect(refused.lines).toHaveLength(2)
  expect(retried.lines).toHaveLength(3)
  expect(retried.message).toBe('Joined Tone 2 output to Mix 1 input B.')
})

test('an input that has a line cannot start another line, and says so without starting one', () => {
  // Arrange
  const state = initialGraphState()

  // Act
  const next = graphReducer(state, { type: 'port', port: MIX_A })

  // Assert
  expect(next.message).toBe(
    'Refused. Mix 1 input A already has a line, and an input takes only one. Delete that line first.',
  )
  expect(next.gesture).toEqual({ mode: 'none' })
})

test('a line started at an input can end at an output, and runs from the output to the input all the same', () => {
  // Arrange
  const started = graphReducer(initialGraphState(), {
    type: 'port',
    port: MIX_B,
  })

  // Act
  const joined = graphReducer(started, { type: 'port', port: TONE_2_OUT })

  // Assert
  expect(joined.lines[2]).toEqual({
    id: 'line-3',
    from: TONE_2_OUT,
    to: MIX_B,
  })
})

test('a line that would loop back into its own node is refused: the speaker feeds nothing, and the mixer cannot be fed by what it feeds', () => {
  // Arrange
  const withoutSecondTone = graphReducer(initialGraphState(), {
    type: 'delete',
    target: { kind: 'node', id: 'tone-2' },
  })
  const withSecondMixer = graphReducer(withoutSecondTone, {
    type: 'add-node',
    kind: 'mix',
  })
  const secondMixer = withSecondMixer.nodes[3]?.id ?? ''
  const steps: GraphAction[] = [
    { type: 'port', port: MIX_OUT },
    { type: 'port', port: { nodeId: secondMixer, portId: 'a' } },
  ]
  const chained = steps.reduce(graphReducer, withSecondMixer)

  // Act
  const started = graphReducer(chained, {
    type: 'port',
    port: { nodeId: secondMixer, portId: 'out' },
  })
  const refused = graphReducer(started, { type: 'port', port: MIX_B })

  // Assert
  expect(refused.message).toBe(
    'Refused. Mix 2 output to Mix 1 input B would make a loop: Mix 1 already feeds Mix 2.',
  )
  expect(refused.lines).toHaveLength(3)
})

test('a line drawn by a pointer is aimed at the port under it: a free input is a valid drop target, a taken input a refused one', () => {
  // Arrange
  const begun = graphReducer(initialGraphState(), {
    type: 'draw-begin',
    port: TONE_2_OUT,
    pointer: { x: 158, y: 234 },
  })

  // Act
  const overFree = graphReducer(begun, {
    type: 'draw-aim',
    pointer: { x: 252, y: 194 },
  })
  const overTaken = graphReducer(overFree, {
    type: 'draw-aim',
    pointer: { x: 252, y: 150 },
  })

  // Assert
  expect(phaseOf(begun)).toBe('drawing')
  expect(overFree.message).toBe('Drop target: Mix 1 input B. Release to join.')
  expect(phaseOf(overFree)).toBe('valid-target')
  expect(portStatusOf(overFree, MIX_B)).toBe('target')
  expect(overTaken.message).toBe(
    'Refused: Mix 1 input A already has a line, and an input takes only one. Delete that line first.',
  )
  expect(phaseOf(overTaken)).toBe('refused-target')
  expect(portStatusOf(overTaken, MIX_A)).toBe('refused')
})

test('releasing a pointer line over a free input joins it, over a taken input refuses it, and over the empty canvas draws nothing', () => {
  // Arrange
  const begun = graphReducer(initialGraphState(), {
    type: 'draw-begin',
    port: TONE_2_OUT,
    pointer: { x: 158, y: 234 },
  })

  // Act
  const joined = graphReducer(begun, {
    type: 'draw-end',
    pointer: { x: 250, y: 196 },
  })
  const refused = graphReducer(begun, {
    type: 'draw-end',
    pointer: { x: 252, y: 150 },
  })
  const dropped = graphReducer(begun, {
    type: 'draw-end',
    pointer: { x: 400, y: 330 },
  })

  // Assert
  expect(joined.message).toBe('Joined Tone 2 output to Mix 1 input B.')
  expect(joined.lines).toHaveLength(3)
  expect(refused.message).toBe(
    'Refused. Mix 1 input A already has a line, and an input takes only one. Delete that line first.',
  )
  expect(refused.gesture).toEqual({ mode: 'none' })
  expect(dropped.message).toBe(
    'Dropped on the empty canvas. No line was drawn.',
  )
  expect(dropped.lines).toHaveLength(2)
})

test('releasing a pointer line over the port it started at is refused as a port joined to itself', () => {
  // Arrange
  const begun = graphReducer(initialGraphState(), {
    type: 'draw-begin',
    port: TONE_2_OUT,
    pointer: { x: 158, y: 234 },
  })

  // Act
  const ended = graphReducer(begun, {
    type: 'draw-end',
    pointer: { x: 160, y: 236 },
  })

  // Assert
  expect(ended.message).toBe(
    'Refused. Tone 2 output cannot join itself. A line runs between two ports.',
  )
  expect(ended.gesture).toEqual({ mode: 'none' })
})

test('Escape calls off a line that is being drawn, by steps or by a pointer, and no line is added', () => {
  // Arrange
  const bySteps = graphReducer(initialGraphState(), {
    type: 'port',
    port: TONE_2_OUT,
  })
  const byPointer = graphReducer(initialGraphState(), {
    type: 'draw-begin',
    port: TONE_2_OUT,
    pointer: { x: 158, y: 234 },
  })

  // Act
  const stepsCancelled = graphReducer(bySteps, { type: 'cancel' })
  const pointerCancelled = graphReducer(byPointer, { type: 'cancel' })

  // Assert
  expect(stepsCancelled.message).toBe('Cancelled. No line was drawn.')
  expect(stepsCancelled.gesture).toEqual({ mode: 'none' })
  expect(pointerCancelled.gesture).toEqual({ mode: 'none' })
  expect(pointerCancelled.lines).toHaveLength(2)
})

test('while a line waits for its second port every other port says whether it can join, and the port the focus is on is the target', () => {
  // Arrange
  const started = graphReducer(initialGraphState(), {
    type: 'port',
    port: TONE_2_OUT,
  })

  // Act
  const aimed = graphReducer(started, { type: 'aim-port', port: MIX_B })
  const statuses = [TONE_2_OUT, MIX_A, MIX_B, SPEAKER_IN, MIX_OUT].map((port) =>
    portStatusOf(aimed, port),
  )
  const labels = [TONE_2_OUT, MIX_A, MIX_B, MIX_OUT].map((port) =>
    portLabelOf(aimed, port),
  )

  // Assert
  expect(statuses).toEqual([
    'start',
    'cannot-join',
    'target',
    'cannot-join',
    'cannot-join',
  ])
  expect(labels).toEqual([
    'Tone 2 output, the line starts here',
    'Mix 1 input A, cannot join: already has a line',
    'Mix 1 input B, can join',
    'Mix 1 output, cannot join: same kind of port',
  ])
  expect(phaseOf(aimed)).toBe('valid-target')
})

test('at rest a port is named with how many lines it has, and free ports say no line', () => {
  // Arrange
  const state = initialGraphState()

  // Act
  const labels = [MIX_A, MIX_B, TONE_2_OUT].map((port) =>
    portLabelOf(state, port),
  )
  const statuses = [MIX_A, MIX_B].map((port) => portStatusOf(state, port))

  // Assert
  expect(labels).toEqual([
    'Mix 1 input A, 1 line',
    'Mix 1 input B, no line',
    'Tone 2 output, no line',
  ])
  expect(statuses).toEqual(['joined', 'free'])
})

test('selecting a node selects it, selecting it again takes the selection off, and selecting a line selects the line', () => {
  // Arrange
  const state = initialGraphState()
  const pickNode = {
    type: 'select',
    target: { kind: 'node', id: 'mix-1' },
  } as const
  const pickLine = {
    type: 'select',
    target: { kind: 'line', id: 'line-1' },
  } as const

  // Act
  const picked = graphReducer(state, pickNode)
  const droppedAgain = graphReducer(picked, pickNode)
  const line = graphReducer(picked, pickLine)

  // Assert
  expect(picked.message).toBe('Selected Mix 1.')
  expect(picked.nodes.map((node) => nodeStatusOf(picked, node))).toEqual([
    'rest',
    'rest',
    'selected',
    'rest',
  ])
  expect(droppedAgain.selection).toBeNull()
  expect(droppedAgain.message).toBe('Selection cleared.')
  expect(line.message).toBe(
    'Selected the line from Tone 1 output to Mix 1 input A.',
  )
  expect(line.selection).toEqual({ kind: 'line', id: 'line-1' })
})

test('a press on the empty canvas takes the selection off, and calls off a line waiting for its second port', () => {
  // Arrange
  const selected = graphReducer(initialGraphState(), {
    type: 'select',
    target: { kind: 'node', id: 'mix-1' },
  })
  const drawing = graphReducer(selected, { type: 'port', port: TONE_2_OUT })

  // Act
  const cleared = graphReducer(selected, { type: 'clear' })
  const calledOff = graphReducer(drawing, { type: 'clear' })

  // Assert
  expect(cleared.selection).toBeNull()
  expect(cleared.message).toBe('Selection cleared.')
  expect(calledOff.gesture).toEqual({ mode: 'none' })
  expect(calledOff.message).toBe('Cancelled. No line was drawn.')
})

test('deleting a node removes it and every line that touched it, and says how many lines went', () => {
  // Arrange
  const state = initialGraphState()

  // Act
  const next = graphReducer(state, {
    type: 'delete',
    target: { kind: 'node', id: 'mix-1' },
  })

  // Assert
  expect(next.nodes.map((node) => node.name)).toEqual([
    'Tone 1',
    'Tone 2',
    'Speaker 1',
  ])
  expect(next.lines).toEqual([])
  expect(next.message).toBe('Deleted Mix 1 and its 2 lines.')
  expect(next.selection).toBeNull()
})

test('deleting a line removes only that line and frees its input, so that the input takes a new line', () => {
  // Arrange
  const state = initialGraphState()

  // Act
  const next = graphReducer(state, {
    type: 'delete',
    target: { kind: 'line', id: 'line-1' },
  })
  const started = graphReducer(next, { type: 'port', port: TONE_2_OUT })
  const joined = graphReducer(started, { type: 'port', port: MIX_A })

  // Assert
  expect(next.lines.map((line) => line.id)).toEqual(['line-2'])
  expect(next.message).toBe(
    'Deleted the line from Tone 1 output to Mix 1 input A.',
  )
  expect(joined.message).toBe('Joined Tone 2 output to Mix 1 input A.')
})

test('deleting every node leaves an empty graph that names itself empty', () => {
  // Arrange
  const state = initialGraphState()
  const deletions = ['tone-1', 'tone-2', 'mix-1', 'speaker-1'].map(
    (id): GraphAction => ({ type: 'delete', target: { kind: 'node', id } }),
  )

  // Act
  const empty = deletions.reduce(graphReducer, state)

  // Assert
  expect(empty.nodes).toEqual([])
  expect(phaseOf(empty)).toBe('empty')
  expect(empty.message).toBe('Deleted Speaker 1.')
})

test('the focus goes to the next node after a node is deleted, to the one before for the last, to the line’s source for a line, and to the Add buttons for the only node', () => {
  // Arrange
  const state = initialGraphState()
  const lone = graphReducer(
    graphReducer(
      graphReducer(state, {
        type: 'delete',
        target: { kind: 'node', id: 'tone-2' },
      }),
      { type: 'delete', target: { kind: 'node', id: 'mix-1' } },
    ),
    { type: 'delete', target: { kind: 'node', id: 'speaker-1' } },
  )

  // Act
  const afterMiddle = focusAfterDelete(state, { kind: 'node', id: 'tone-2' })
  const afterLast = focusAfterDelete(state, { kind: 'node', id: 'speaker-1' })
  const afterLine = focusAfterDelete(state, { kind: 'line', id: 'line-2' })
  const afterOnly = focusAfterDelete(lone, { kind: 'node', id: 'tone-1' })
  const afterMissing = focusAfterDelete(state, { kind: 'node', id: 'nobody' })

  // Assert
  expect(afterMiddle).toEqual({ type: 'node', nodeId: 'mix-1' })
  expect(afterLast).toEqual({ type: 'node', nodeId: 'mix-1' })
  expect(afterLine).toEqual({ type: 'node', nodeId: 'mix-1' })
  expect(afterOnly).toEqual({ type: 'add' })
  expect(afterMissing).toEqual({ type: 'add' })
})

test('renaming a node keeps the new name when it is free, and the graph says so', () => {
  // Arrange
  const begun = graphReducer(initialGraphState(), {
    type: 'rename-begin',
    nodeId: 'mix-1',
  })

  // Act
  const committed = graphReducer(begun, {
    type: 'rename-commit',
    name: '  Blend  ',
  })

  // Assert
  expect(phaseOf(begun)).toBe('renaming')
  expect(begun.message).toBe(
    'Renaming Mix 1. Type a name and press Enter, or Escape to cancel.',
  )
  expect(committed.nodes[2]?.name).toBe('Blend')
  expect(committed.message).toBe('Renamed Mix 1 to Blend.')
  expect(committed.gesture).toEqual({ mode: 'none' })
})

test('a name that is empty, longer than 16 letters or already another node’s is refused with its reason, and the field stays open', () => {
  // Arrange
  const begun = graphReducer(initialGraphState(), {
    type: 'rename-begin',
    nodeId: 'mix-1',
  })

  // Act
  const empty = graphReducer(begun, { type: 'rename-commit', name: '   ' })
  const long = graphReducer(begun, {
    type: 'rename-commit',
    name: 'A name that is far too long',
  })
  const taken = graphReducer(begun, {
    type: 'rename-commit',
    name: 'tone 1',
  })

  // Assert
  expect(empty.message).toBe('Refused. A node needs a name.')
  expect(long.message).toBe('Refused. A name holds at most 16 letters.')
  expect(taken.message).toBe('Refused. Another node is already called tone 1.')
  expect([empty, long, taken].map((state) => state.gesture.mode)).toEqual([
    'renaming',
    'renaming',
    'renaming',
  ])
  expect(taken.nodes[2]?.name).toBe('Mix 1')
})

test('cancelling a rename keeps the old name, and committing the same name changes nothing', () => {
  // Arrange
  const begun = graphReducer(initialGraphState(), {
    type: 'rename-begin',
    nodeId: 'mix-1',
  })

  // Act
  const cancelled = graphReducer(begun, { type: 'rename-cancel' })
  const same = graphReducer(begun, { type: 'rename-commit', name: 'Mix 1' })

  // Assert
  expect(cancelled.message).toBe('Cancelled. Mix 1 keeps its name.')
  expect(cancelled.gesture).toEqual({ mode: 'none' })
  expect(same.message).toBe('Mix 1 keeps its name.')
})

test('the keys of a node are the arrows for moving, Enter for renaming and Delete or Backspace for removing, and the keys of a line are Delete and Backspace', () => {
  // Arrange
  const keys = ['ArrowLeft', 'ArrowUp', 'Enter', 'Delete', 'Backspace', 'x']

  // Act
  const nodeActions = keys.map((key) => nodeKeyAction(key, false, 'n'))
  const lineActions = ['Delete', 'Backspace', 'Enter'].map((key) =>
    lineKeyAction(key, 'l'),
  )

  // Assert
  expect(nodeActions).toEqual([
    { type: 'nudge', nodeId: 'n', dx: -16, dy: 0 },
    { type: 'nudge', nodeId: 'n', dx: 0, dy: -16 },
    { type: 'rename-begin', nodeId: 'n' },
    { type: 'delete', target: { kind: 'node', id: 'n' } },
    { type: 'delete', target: { kind: 'node', id: 'n' } },
    null,
  ])
  expect(lineActions).toEqual([
    { type: 'delete', target: { kind: 'line', id: 'l' } },
    { type: 'delete', target: { kind: 'line', id: 'l' } },
    null,
  ])
})
