import { expect, test } from 'vitest'

import {
  judgeLine,
  leadsTo,
  lineInto,
  portName,
  sideOf,
  startRefusalOf,
} from './graph-rules.ts'
import type { GraphLine, GraphNode } from './graph-types.ts'

/** Two mixers and a tone, the nodes of a chain the tests build lines on. */
const NODES: GraphNode[] = [
  { id: 'tone', kind: 'tone', name: 'Tone', x: 22, y: 24 },
  { id: 'first', kind: 'mix', name: 'First', x: 252, y: 84 },
  { id: 'second', kind: 'mix', name: 'Second', x: 482, y: 172 },
]

/** The tone feeds the first mixer's input A, and the first mixer feeds the second mixer's input A. */
const CHAIN: GraphLine[] = [
  {
    id: 'l1',
    from: { nodeId: 'tone', portId: 'out' },
    to: { nodeId: 'first', portId: 'a' },
  },
  {
    id: 'l2',
    from: { nodeId: 'first', portId: 'out' },
    to: { nodeId: 'second', portId: 'a' },
  },
]

test('an output joins a free input, whichever of the two ports the line was started from', () => {
  // Arrange
  const graph = { nodes: NODES, lines: CHAIN }
  const output = { nodeId: 'tone', portId: 'out' }
  const input = { nodeId: 'first', portId: 'b' }

  // Act
  const fromOutput = judgeLine(graph, output, input)
  const fromInput = judgeLine(graph, input, output)

  // Assert
  expect(fromOutput).toEqual({ ok: true, output, input })
  expect(fromInput).toEqual({ ok: true, output, input })
})

test('a port cannot join itself, and the refusal says so', () => {
  // Arrange
  const graph = { nodes: NODES, lines: CHAIN }
  const port = { nodeId: 'first', portId: 'out' }

  // Act
  const verdict = judgeLine(graph, port, port)

  // Assert
  expect(verdict).toEqual({
    ok: false,
    rule: 'same-port',
    reason: 'First output cannot join itself. A line runs between two ports.',
    short: 'same port',
  })
})

test('two ports of one node cannot be joined: a line runs between two different nodes', () => {
  // Arrange
  const graph = { nodes: NODES, lines: [] }

  // Act
  const verdict = judgeLine(
    graph,
    { nodeId: 'first', portId: 'out' },
    { nodeId: 'first', portId: 'b' },
  )

  // Assert
  expect(verdict).toEqual({
    ok: false,
    rule: 'same-node',
    reason:
      'Both ports belong to First. A line runs between two different nodes.',
    short: 'same node',
  })
})

test('an output cannot join an output, and an input cannot join an input', () => {
  // Arrange
  const graph = { nodes: NODES, lines: [] }

  // Act
  const outputs = judgeLine(
    graph,
    { nodeId: 'tone', portId: 'out' },
    { nodeId: 'first', portId: 'out' },
  )
  const inputs = judgeLine(
    graph,
    { nodeId: 'first', portId: 'a' },
    { nodeId: 'second', portId: 'b' },
  )

  // Assert
  expect(outputs).toEqual({
    ok: false,
    rule: 'same-side',
    reason:
      'Tone output and First output are both outputs. A line joins an output to an input.',
    short: 'same kind of port',
  })
  expect(inputs).toEqual({
    ok: false,
    rule: 'same-side',
    reason:
      'First input A and Second input B are both inputs. A line joins an output to an input.',
    short: 'same kind of port',
  })
})

test('an input that has a line takes no second line, and the refusal tells the reader to delete the old one first', () => {
  // Arrange
  const graph = { nodes: NODES, lines: CHAIN }

  // Act
  const verdict = judgeLine(
    graph,
    { nodeId: 'tone', portId: 'out' },
    { nodeId: 'first', portId: 'a' },
  )

  // Assert
  expect(verdict).toEqual({
    ok: false,
    rule: 'input-taken',
    reason:
      'First input A already has a line, and an input takes only one. Delete that line first.',
    short: 'already has a line',
  })
})

test('a line that would close a loop through the nodes between is refused, and the reason names the node that already feeds the other', () => {
  // Arrange
  const graph = { nodes: NODES, lines: CHAIN }

  // Act
  const verdict = judgeLine(
    graph,
    { nodeId: 'second', portId: 'out' },
    { nodeId: 'first', portId: 'b' },
  )

  // Assert
  expect(verdict).toEqual({
    ok: false,
    rule: 'loop',
    reason:
      'Second output to First input B would make a loop: First already feeds Second.',
    short: 'would make a loop',
  })
})

test('a path of lines is followed from node to node, and a node on no path is not reached', () => {
  // Arrange
  const lines = CHAIN

  // Act
  const reachesEnd = leadsTo(lines, 'tone', 'second')
  const reachesBack = leadsTo(lines, 'second', 'tone')

  // Assert
  expect(reachesEnd).toBe(true)
  expect(reachesBack).toBe(false)
})

test('an input that has a line cannot start another line, while a free input and any output can', () => {
  // Arrange
  const graph = { nodes: NODES, lines: CHAIN }

  // Act
  const taken = startRefusalOf(graph, { nodeId: 'first', portId: 'a' })
  const free = startRefusalOf(graph, { nodeId: 'first', portId: 'b' })
  const output = startRefusalOf(graph, { nodeId: 'first', portId: 'out' })

  // Assert
  expect(taken?.rule).toBe('input-taken')
  expect(free).toBeNull()
  expect(output).toBeNull()
})

test('a port is named by its node and its label, and a port that is gone is named as gone', () => {
  // Arrange
  const known = { nodeId: 'second', portId: 'b' }
  const gone = { nodeId: 'deleted', portId: 'a' }

  // Act
  const knownName = portName(NODES, known)
  const goneName = portName(NODES, gone)

  // Assert
  expect(knownName).toBe('Second input B')
  expect(goneName).toBe('a port that is gone')
})

test('the side of a port and the line into an input are read from the nodes and the lines', () => {
  // Arrange
  const input = { nodeId: 'second', portId: 'a' }

  // Act
  const side = sideOf(NODES, input)
  const missing = sideOf(NODES, { nodeId: 'second', portId: 'zzz' })
  const line = lineInto(CHAIN, input)

  // Assert
  expect(side).toBe('input')
  expect(missing).toBeNull()
  expect(line?.id).toBe('l2')
})
