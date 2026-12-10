import { readdirSync, readFileSync } from 'node:fs'

import { expect, test } from '@playwright/test'

import { recordedVariants, stillRecordings } from './recorded-variants.ts'

test("a shown variant's JSON file gives an agent what its entry is used for, its entry's checks and its addresses", async ({
  request,
}) => {
  // Arrange
  const dataPath = '/variants/drawer--push.json'

  // Act
  const response = await request.get(dataPath)

  // Assert
  expect(response.status()).toBe(200)
  expect(await response.json()).toEqual({
    version: 1,
    id: 'drawer--push',
    entry: 'drawer',
    title: 'Push',
    origin: 'original',
    credit: 'Made for this site, November 2026',
    keptBecause: 'The list stays readable and usable while one row is edited.',
    choice: null,
    usedFor:
      'A list of orders, a set of filters or the menu of a small screen opens a panel from the screen edge, and the page stays in sight behind it. The person reads or edits one row in context, without losing their place in the list. Because the page remains usable, a drawer fits a quick look better than a decision that must be answered first.',
    platform: 'web',
    checks: [
      'Escape closes the drawer.',
      'Focus returns to the control that opened the drawer.',
      'The drawer has a visible close button with an accessible name.',
      'Everything in the drawer can be reached and left with the keyboard alone.',
    ],
    address: '/atlas/components/drawer?variant=drawer--push',
    specimenAddress: '/specimens/drawer--push',
  })
})

test('the variants JSON index lists every shown variant with its version, entry and JSON address', async ({
  request,
}) => {
  // Arrange
  const indexPath = '/variants.json'
  const expectedIds = recordedVariants()
    .map((variant) => variant.id)
    .toSorted()

  // Act
  const response = await request.get(indexPath)
  const payload = (await response.json()) as {
    readonly version: number
    readonly variants: readonly {
      readonly id: string
      readonly entry: string
      readonly dataAddress: string
    }[]
  }
  const pushItem = payload.variants.find(
    (variant) => variant.id === 'drawer--push',
  )
  const listedIds = payload.variants.map((variant) => variant.id).toSorted()

  // Assert
  expect(response.status()).toBe(200)
  expect(payload.version).toBe(1)
  expect(listedIds).toEqual(expectedIds)
  expect(pushItem).toMatchObject({
    id: 'drawer--push',
    entry: 'drawer',
    dataAddress: '/variants/drawer--push.json',
  })
})

test("the build puts none of the site's own files under /api/, the folder Blume's OpenAPI description covers", () => {
  // Arrange
  const apiFolder = new URL('../../dist/api/', import.meta.url)

  // Act
  const folders = readdirSync(apiFolder).toSorted()

  // Assert
  expect(folders).toEqual(['docs'])
})

test('no JSON file and no specimen page exist for an id outside the list of shown variants', async ({
  request,
}) => {
  // Arrange
  const paths = ['/variants/drawer--gone.json', '/specimens/drawer--gone']

  // Act
  const statuses = await Promise.all(
    paths.map(async (path) => (await request.get(path)).status()),
  )

  // Assert
  expect(statuses).toEqual([404, 404])
})

// Every still of every variant: the one at its own window, and the one a phone's stage shows
for (const { path } of recordedVariants().flatMap(stillRecordings)) {
  const name = path.split('/').at(-1) ?? ''

  test(`the build serves the still ${name}.png as the PNG that is committed, and no other variant's`, async ({
    request,
  }) => {
    // Arrange
    const committed = readFileSync(`${path}.png`)

    // Act
    const response = await request.get(`/stills/${name}.png`)

    // Assert
    expect(response.headers()['content-type']).toBe('image/png')
    expect((await response.body()).equals(committed)).toBe(true)
  })
}

test('there are stills to serve: the list of them is not empty', () => {
  // Arrange
  const variants = recordedVariants()

  // Act
  const stills = variants.flatMap(stillRecordings)

  // Assert
  expect(stills.length).toBeGreaterThanOrEqual(8)
})
