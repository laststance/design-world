import { expect, test } from 'vitest'

import {
  clampPosition,
  freePlaceFor,
  lineMiddle,
  linePath,
  nodeHeightOf,
  portAt,
  portCenterOf,
  rowCountOf,
} from './graph-geometry.ts'
import type { GraphNode } from './graph-types.ts'

/** A mixer at a known place: its two inputs stand on the left edge and its output on the right. */
const MIXER: GraphNode = {
  id: 'mix',
  kind: 'mix',
  name: 'Mix',
  x: 252,
  y: 84,
}

/** A speaker to the right of the mixer. */
const SPEAKER: GraphNode = {
  id: 'speaker',
  kind: 'speaker',
  name: 'Speaker',
  x: 482,
  y: 172,
}

test('a mixer has a row for each of its three ports, a tone and a speaker have one, and each node is as tall as its title plus its rows', () => {
  // Arrange
  const kinds = ['tone', 'mix', 'speaker'] as const

  // Act
  const rows = kinds.map((kind) => rowCountOf(kind))
  const heights = kinds.map((kind) => nodeHeightOf({ kind }))

  // Assert
  expect(rows).toEqual([1, 3, 1])
  expect(heights).toEqual([88, 176, 88])
})

test('an input port stands on the left edge of its node and an output port on the right edge, each at the height of its own row', () => {
  // Arrange
  const ports = ['a', 'b', 'out']

  // Act
  const centers = ports.map((portId) => portCenterOf(MIXER, portId))

  // Assert
  expect(centers).toEqual([
    { x: 252, y: 150 },
    { x: 252, y: 194 },
    { x: 388, y: 238 },
  ])
})

test('a port the node does not have has no centre', () => {
  // Arrange
  const speaker = SPEAKER

  // Act
  const center = portCenterOf(speaker, 'out')

  // Assert
  expect(center).toBeNull()
})

test('a node dragged past an edge of the canvas stops with its ports on the canvas: 22 px from the left, and as low as its height allows', () => {
  // Arrange
  const far = { x: -300, y: 900 }
  const farRight = { x: 900, y: -40 }

  // Act
  const lowerLeft = clampPosition('mix', far)
  const upperRight = clampPosition('speaker', farRight)

  // Assert
  expect(lowerLeft).toEqual({ x: 22, y: 224 })
  expect(upperRight).toEqual({ x: 482, y: 0 })
})

test('a line leaves its first end sideways and arrives sideways, with a lean of at least 40 px, and its handle stands midway between the ends', () => {
  // Arrange
  const start = { x: 388, y: 150 }
  const nearEnd = { x: 482, y: 150 }
  const farEnd = { x: 600, y: 250 }

  // Act
  const nearPath = linePath(start, nearEnd)
  const farPath = linePath(start, farEnd)
  const middle = lineMiddle(start, nearEnd)

  // Assert
  expect(nearPath).toBe('M 388 150 C 435 150, 435 150, 482 150')
  expect(farPath).toBe('M 388 150 C 494 150, 494 250, 600 250')
  expect(middle).toEqual({ x: 435, y: 150 })
})

test('a point inside the 44 px square of a port finds that port, and a point outside every square finds none', () => {
  // Arrange
  const nodes = [MIXER, SPEAKER]

  // Act
  const onInputB = portAt(nodes, { x: 240, y: 205 })
  const onSpeakerInput = portAt(nodes, { x: 470, y: 228 })
  const onEmptyCanvas = portAt(nodes, { x: 100, y: 300 })
  const justBelowInputB = portAt(nodes, { x: 252, y: 217 })

  // Assert
  expect(onInputB).toEqual({ nodeId: 'mix', portId: 'b' })
  expect(onSpeakerInput).toEqual({ nodeId: 'speaker', portId: 'in' })
  expect(onEmptyCanvas).toBeNull()
  expect(justBelowInputB).toBeNull()
})

test('where two port squares meet, the nearer port takes the point', () => {
  // Arrange
  const nodes = [MIXER]

  // Act
  const nearerA = portAt(nodes, { x: 252, y: 171 })
  const nearerB = portAt(nodes, { x: 252, y: 173 })

  // Assert
  expect(nearerA).toEqual({ nodeId: 'mix', portId: 'a' })
  expect(nearerB).toEqual({ nodeId: 'mix', portId: 'b' })
})

test('a new node goes to the first free place, top left first, and a new node beside the sample graph lands under the second tone', () => {
  // Arrange
  const sample: GraphNode[] = [
    { id: 'tone-1', kind: 'tone', name: 'Tone 1', x: 22, y: 24 },
    { id: 'tone-2', kind: 'tone', name: 'Tone 2', x: 22, y: 168 },
    { id: 'mix-1', kind: 'mix', name: 'Mix 1', x: 252, y: 84 },
    { id: 'speaker-1', kind: 'speaker', name: 'Speaker 1', x: 482, y: 172 },
  ]

  // Act
  const onEmpty = freePlaceFor('tone', [])
  const besideSample = freePlaceFor('tone', sample)

  // Assert
  expect(onEmpty).toEqual({ x: 22, y: 0 })
  expect(besideSample).toEqual({ x: 22, y: 272 })
})

test('a canvas with no room left for a node of a kind has no free place for it', () => {
  // Arrange
  const crowded: GraphNode[] = [22, 252, 482].flatMap((x, column) =>
    [0, 100, 200, 300].map((y, row) => ({
      id: `n-${String(column)}-${String(row)}`,
      kind: 'tone' as const,
      name: `Tone ${String(column)}${String(row)}`,
      x,
      y,
    })),
  )

  // Act
  const place = freePlaceFor('tone', crowded)

  // Assert
  expect(place).toBeNull()
})
