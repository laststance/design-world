// @vitest-environment happy-dom
import { runInNewContext } from 'node:vm'

import { expect, onTestFinished, test, vi } from 'vitest'

import {
  examplesJson,
  RANDOM_EXAMPLE_LINE,
  showRandomExample,
} from './random-example.ts'

/** The worked example as `HomePage.astro` draws it on the server: the drawer. */
const DRAWN_BY_THE_SERVER = `
  <div data-home-example>
    <p class="home-example-label">For example</p>
    <p class="home-example-description">"panel from the edge"</p>
    <a href="/drawer"><span class="home-example-name">Drawer</span></a>
    <span><img alt="" loading="lazy" src="/stills/drawer.png"></span>
  </div>`

/** Two examples to pick from. */
const EXAMPLES = [
  {
    description: 'panel from the edge',
    name: 'Drawer',
    address: '/drawer',
    still: '/stills/drawer.png',
    stillWidth: 1024,
    stillHeight: 576,
  },
  {
    description: 'popup that blocks the page',
    name: 'Modal',
    address: '/modal',
    still: '/stills/modal.png',
    stillWidth: 1024,
    stillHeight: 576,
  },
]

/**
 * Puts the example in the page as the server sends it: the list to pick from, then the drawer.
 *
 * @param list - The list, as JSON.
 */
function openPageWith(list: string): void {
  document.body.innerHTML = DRAWN_BY_THE_SERVER
  const script = document.createElement('script')
  script.type = 'application/json'
  script.dataset.homeExamples = ''
  script.textContent = list
  document.body.prepend(script)
}

/**
 * Holds the page's random number for one test.
 *
 * @param value - The number each call of `Math.random` gives.
 */
function holdRandomAt(value: number): void {
  const held = vi.spyOn(Math, 'random').mockReturnValue(value)
  onTestFinished(() => {
    held.mockRestore()
  })
}

/**
 * Reads what a visitor meets in the example.
 *
 * @returns Its phrase, its name, where it leads, its picture and how the picture loads.
 */
function exampleOnThePage(): (string | null | undefined)[] {
  const still = document.querySelector('img')
  return [
    document.querySelector('.home-example-description')?.textContent,
    document.querySelector('.home-example-name')?.textContent,
    document.querySelector('a')?.getAttribute('href'),
    still?.getAttribute('src'),
    still?.getAttribute('loading'),
  ]
}

test.each([
  [
    0,
    [
      '"panel from the edge"',
      'Drawer',
      '/drawer',
      '/stills/drawer.png',
      'eager',
    ],
  ],
  [
    0.999,
    [
      '"popup that blocks the page"',
      'Modal',
      '/modal',
      '/stills/modal.png',
      'eager',
    ],
  ],
])(
  'a visit whose random number is %d meets one example whole: phrase, name, link and picture of the same entry',
  (random, expected) => {
    // Arrange
    openPageWith(examplesJson(EXAMPLES))
    holdRandomAt(random)

    // Act
    showRandomExample(document)

    // Assert
    expect(exampleOnThePage()).toEqual(expected)
  },
)

test('a page with nothing to pick from keeps the example the server drew', () => {
  // Arrange
  openPageWith('[]')

  // Act
  showRandomExample(document)

  // Assert
  expect(exampleOnThePage()).toEqual([
    '"panel from the edge"',
    'Drawer',
    '/drawer',
    '/stills/drawer.png',
    'lazy',
  ])
})

test('a page that lacks the list keeps the example the server drew', () => {
  // Arrange
  document.body.innerHTML = DRAWN_BY_THE_SERVER

  // Act
  showRandomExample(document)

  // Assert
  expect(exampleOnThePage()[1]).toBe('Drawer')
})

test('the inline script runs on its own, and a phrase that holds a closing script tag neither ends the list early nor loses a letter', () => {
  // Arrange
  const examples = EXAMPLES.map((example) => ({
    ...example,
    description: 'a </script> in the words',
  }))
  const list = examplesJson(examples)
  openPageWith(list)

  // Act
  runInNewContext(RANDOM_EXAMPLE_LINE, { document, window })

  // Assert
  expect(list).not.toContain('</script>')
  expect(exampleOnThePage()[0]).toBe('"a </script> in the words"')
})
