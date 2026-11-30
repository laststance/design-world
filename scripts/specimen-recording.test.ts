import { expect, test } from 'vitest'

import { loadCatalog } from '../lib/catalog.ts'

import {
  assertNothingAnswers,
  recordingJobs,
  stopServerOnSignal,
} from './specimen-recording.ts'

test("records every variant the review build shows, at its window size and at a phone's stage, in its forced still state", () => {
  // Arrange
  const reviewCatalog = loadCatalog({
    environment: { DESIGN_WORLD_SHOW_DRAFTS: '1' },
  })

  // Act
  const jobs = recordingJobs(reviewCatalog)

  // Assert
  expect(jobs).toEqual([
    {
      variantId: 'drawer--overlay',
      address: '/specimens/drawer--overlay?state=open',
      window: { widthPx: 1024, heightPx: 576 },
      stillPath: 'variants/drawer/drawer--overlay.png',
      treePath: 'variants/drawer/drawer--overlay.aria.yml',
    },
    {
      variantId: 'drawer--overlay',
      address: '/specimens/drawer--overlay?state=open',
      window: { widthPx: 342, heightPx: 576 },
      stillPath: 'variants/drawer/drawer--overlay.narrow.png',
      treePath: null,
    },
    {
      variantId: 'drawer--push',
      address: '/specimens/drawer--push?state=open',
      window: { widthPx: 1024, heightPx: 576 },
      stillPath: 'variants/drawer/drawer--push.png',
      treePath: 'variants/drawer/drawer--push.aria.yml',
    },
    {
      variantId: 'drawer--push',
      address: '/specimens/drawer--push?state=open',
      window: { widthPx: 342, heightPx: 576 },
      stillPath: 'variants/drawer/drawer--push.narrow.png',
      treePath: null,
    },
    {
      variantId: 'drawer--inline',
      address: '/specimens/drawer--inline?state=open',
      window: { widthPx: 1024, heightPx: 576 },
      stillPath: 'variants/drawer/drawer--inline.png',
      treePath: 'variants/drawer/drawer--inline.aria.yml',
    },
    {
      variantId: 'drawer--inline',
      address: '/specimens/drawer--inline?state=open',
      window: { widthPx: 342, heightPx: 576 },
      stillPath: 'variants/drawer/drawer--inline.narrow.png',
      treePath: null,
    },
    {
      variantId: 'modal--confirm',
      address: '/specimens/modal--confirm?state=open',
      window: { widthPx: 1024, heightPx: 576 },
      stillPath: 'variants/modal/modal--confirm.png',
      treePath: 'variants/modal/modal--confirm.aria.yml',
    },
    {
      variantId: 'modal--confirm',
      address: '/specimens/modal--confirm?state=open',
      window: { widthPx: 342, heightPx: 576 },
      stillPath: 'variants/modal/modal--confirm.narrow.png',
      treePath: null,
    },
  ])
})

test('records nothing of the production build while every variant is a draft', () => {
  // Arrange
  const productionCatalog = loadCatalog({ environment: {} })

  // Act
  const jobs = recordingJobs(productionCatalog)

  // Assert
  expect(jobs).toEqual([])
})

test('refuses to record while something already answers on its port: only its own server may be recorded', async () => {
  // Arrange
  const leftOverServer = async (): Promise<string> => 'another build'

  // Act
  const check = assertNothingAnswers('http://127.0.0.1:8823', leftOverServer)

  // Assert
  await expect(check).rejects.toThrow(
    'Something already answers at http://127.0.0.1:8823. Stop it first: the script records only the server it starts itself.',
  )
})

test('goes on to start its server when nothing answers on its port', async () => {
  // Arrange
  const nothingListens = async (): Promise<never> => {
    throw new TypeError('fetch failed')
  }

  // Act
  const check = assertNothingAnswers('http://127.0.0.1:8823', nothingListens)

  // Assert
  await expect(check).resolves.toBeUndefined()
})

test('stops its server and leaves as failed when the script is interrupted or told to stop', () => {
  // Arrange
  const handlers = new Map<string, () => void>()
  const happened: string[] = []
  stopServerOnSignal({
    runner: {
      once: (signal, handler) => handlers.set(signal, handler),
    },
    stop: () => happened.push('server stopped'),
    exit: (code) => happened.push(`left with ${code}`),
  })

  // Act
  handlers.get('SIGINT')?.()
  handlers.get('SIGTERM')?.()

  // Assert
  expect([[...handlers.keys()], happened]).toEqual([
    ['SIGINT', 'SIGTERM'],
    ['server stopped', 'left with 1', 'server stopped', 'left with 1'],
  ])
})
