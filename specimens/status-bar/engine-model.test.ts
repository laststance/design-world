import { expect, test } from 'vitest'

import {
  engineReducer,
  engineWords,
  figuresOf,
  formatMemory,
  initialEngineState,
  isRunning,
  visibleServices,
} from './engine-model.ts'

test('the bar adds the engine and each running service into one memory figure and one processor figure', () => {
  // Arrange
  const state = initialEngineState()

  // Act
  const figures = figuresOf(state)

  // Assert
  expect(figures.memory).toBe('970 MB of 4.0 GB')
  expect(figures.cpu).toBe('1.0%')
  expect(figures.disk).toBe('3.4 GB of 40 GB')
  expect(figures.isMemoryHigh).toBe(false)
})

test('starting a service makes the memory figure grow by that service and nothing else', () => {
  // Arrange
  const before = initialEngineState()

  // Act
  const after = engineReducer(before, {
    type: 'toggleService',
    id: 'queue-worker',
  })

  // Assert
  expect(figuresOf(after).memory).toBe('1.7 GB of 4.0 GB')
  expect(figuresOf(after).cpu).toBe('2.4%')
})

test('the memory is told as high from 85 percent of its limit, so that the heaviest service tips the bar', () => {
  // Arrange
  const withIndexer = engineReducer(initialEngineState(), {
    type: 'toggleService',
    id: 'indexer',
  })

  // Act
  const withWorkerToo = engineReducer(withIndexer, {
    type: 'toggleService',
    id: 'queue-worker',
  })

  // Assert
  expect(figuresOf(withIndexer).isMemoryHigh).toBe(false)
  expect(figuresOf(withWorkerToo).memory).toBe('4.1 GB of 4.0 GB')
  expect(figuresOf(withWorkerToo).isMemoryHigh).toBe(true)
})

test('a stopped engine reports no memory and no processor but keeps the disk figure', () => {
  // Arrange
  const running = initialEngineState()

  // Act
  const stopped = engineReducer(running, { type: 'stopEngine' })

  // Assert
  expect(figuresOf(stopped)).toEqual({
    memory: '--',
    cpu: '--',
    disk: '3.4 GB of 40 GB',
    isMemoryHigh: false,
  })
  expect(engineWords(stopped.phase)).toBe('Engine stopped')
})

test('no service runs while the engine is stopped, and the services that were on come back when it is up again', () => {
  // Arrange
  const stopped = engineReducer(initialEngineState(), { type: 'stopEngine' })
  const webFront = stopped.services.find(
    (service) => service.id === 'web-front',
  )

  // Act
  const whileStopped =
    webFront === undefined ? true : isRunning(stopped, webFront)
  const starting = engineReducer(stopped, { type: 'startEngine' })
  const running = engineReducer(starting, { type: 'engineStarted' })
  const webFrontAgain = running.services.find(
    (service) => service.id === 'web-front',
  )

  // Assert
  expect(whileStopped).toBe(false)
  expect(starting.phase).toBe('starting')
  expect(
    webFrontAgain === undefined ? false : isRunning(running, webFrontAgain),
  ).toBe(true)
})

test('a service cannot be switched while the engine is down, and a late timer cannot start an engine that was stopped', () => {
  // Arrange
  const stopped = engineReducer(initialEngineState(), { type: 'stopEngine' })

  // Act
  const toggled = engineReducer(stopped, {
    type: 'toggleService',
    id: 'queue-worker',
  })
  const lateTimer = engineReducer(stopped, { type: 'engineStarted' })

  // Assert
  expect(toggled).toBe(stopped)
  expect(lateTimer.phase).toBe('stopped')
})

test('the filter lists only the running services, and none at all while the engine is stopped', () => {
  // Arrange
  const filtered = engineReducer(initialEngineState(), {
    type: 'onlyRunning',
    value: true,
  })

  // Act
  const names = visibleServices(filtered).map((service) => service.name)
  const whileStopped = visibleServices(
    engineReducer(filtered, { type: 'stopEngine' }),
  )

  // Assert
  expect(names).toEqual(['web-front', 'cache'])
  expect(whileStopped).toEqual([])
})

test('memory is written in megabytes under a gigabyte and in gigabytes with one decimal from there', () => {
  // Arrange
  const small = 640
  const large = 1750

  // Act
  const smallWords = formatMemory(small)
  const largeWords = formatMemory(large)

  // Assert
  expect(smallWords).toBe('640 MB')
  expect(largeWords).toBe('1.7 GB')
})
