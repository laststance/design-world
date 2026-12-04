import { readdirSync, readFileSync } from 'node:fs'

import { expect, test } from '@playwright/test'

import { recordedVariants, stillRecordings } from './recorded-variants.ts'

test("a shown variant's JSON file gives an agent its Prompt, its entry's checks and its addresses", async ({
  request,
}) => {
  // Arrange
  const dataPath = '/variants/drawer--push.json'

  // Act
  const response = await request.get(dataPath)

  // Assert
  expect(response.status()).toBe(200)
  expect(await response.json()).toEqual({
    id: 'drawer--push',
    entry: 'drawer',
    title: 'Push',
    origin: 'original',
    credit: 'Made for this site, November 2026',
    keptBecause: 'The list stays readable and usable while one row is edited.',
    prompt:
      'Open the details in a drawer from the right that pushes the list narrower instead of covering it. Where the window is narrower than 768px, open it under the list instead, no taller than 60% of the window. Keep the list usable while the drawer is open, close it on Escape and on its close button, and return focus to the row that opened it.',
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

test('the Prompts of the variants that change layout in a narrow window say so', async ({
  request,
}) => {
  // Arrange
  const dataPaths = [
    '/variants/drawer--push.json',
    '/variants/drawer--inline.json',
  ]
  const narrowWindowSentence =
    /Where the window is narrower than 768px, (?:open it|put the panel) under the list instead, no taller than \d+% of the window\./u

  // Act
  const files = await Promise.all(
    dataPaths.map(async (path) => (await request.get(path)).text()),
  )

  // Assert
  expect(files.map((file) => narrowWindowSentence.test(file))).toEqual([
    true,
    true,
  ])
})

test("the review build puts none of the site's own files under /api/, the folder Blume's OpenAPI description covers", () => {
  // Arrange
  const apiFolder = new URL('../../.blume-review/dist/api/', import.meta.url)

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

  test(`the review build serves the still ${name}.png as the PNG that is committed, and no other variant's`, async ({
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
