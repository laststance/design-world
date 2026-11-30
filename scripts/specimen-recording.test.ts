import { expect, test } from 'vitest'

import { loadCatalog } from '../lib/catalog.ts'

import { recordingJobs } from './specimen-recording.ts'

test('records every variant the review build shows, at its window size, in its forced still state', () => {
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
      variantId: 'drawer--push',
      address: '/specimens/drawer--push?state=open',
      window: { widthPx: 1024, heightPx: 576 },
      stillPath: 'variants/drawer/drawer--push.png',
      treePath: 'variants/drawer/drawer--push.aria.yml',
    },
    {
      variantId: 'drawer--inline',
      address: '/specimens/drawer--inline?state=open',
      window: { widthPx: 1024, heightPx: 576 },
      stillPath: 'variants/drawer/drawer--inline.png',
      treePath: 'variants/drawer/drawer--inline.aria.yml',
    },
    {
      variantId: 'modal--confirm',
      address: '/specimens/modal--confirm?state=open',
      window: { widthPx: 1024, heightPx: 576 },
      stillPath: 'variants/modal/modal--confirm.png',
      treePath: 'variants/modal/modal--confirm.aria.yml',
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
