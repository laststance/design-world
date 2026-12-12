// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, expect, onTestFinished, test } from 'vitest'

import { SpecimenEntryLink } from './SpecimenEntryLink.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

/** The root of the test that runs, unmounted after it. */
let root: Root | null = null

afterEach(() => {
  act(() => {
    root?.unmount()
  })
  root = null
  document.body.replaceChildren()
})

// protects=a person who lands on a specimen page reads the thing's name and reaches its entry on the same variant
// (#492); fails_when=the pill says another name, opens another page or stands outside a named band;
// no_claim=where the band stands and how it looks, which tests/site/specimen-entry-link.spec.ts reads in a browser
test("names the entry after an arrow, and opens the entry on the specimen's variant, in a band named for the site", () => {
  // Arrange
  const place = document.createElement('div')
  document.body.append(place)
  // happy-dom lays nothing out: no layer stands at any point of the window
  Reflect.set(document, 'elementsFromPoint', () => [document.body])
  onTestFinished(() => {
    Reflect.deleteProperty(document, 'elementsFromPoint')
  })

  // Act
  act(() => {
    root = createRoot(place)
    root.render(
      <SpecimenEntryLink
        entryLink={{
          title: 'Drawer',
          address: '/atlas/components/drawer?variant=drawer--push',
        }}
      />,
    )
  })
  const link = document.querySelector('a')

  // Assert
  expect(link?.textContent).toBe('← Drawer')
  expect(link?.getAttribute('href')).toBe(
    '/atlas/components/drawer?variant=drawer--push',
  )
  expect(link?.closest('nav')?.getAttribute('aria-label')).toBe('Design World')
})
