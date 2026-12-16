// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import Columns from './Columns.tsx'
import Phone from './Phone.tsx'
import { StateKey } from './StateKey.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

beforeEach(() => {
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  vi.useRealTimers()
})

/**
 * Draws the key of one layout of the cascader's panel.
 *
 * @param layout - The layout whose key is drawn.
 */
async function drawKey(layout: 'columns' | 'drill'): Promise<void> {
  await act(async () => {
    root.render(<StateKey layout={layout} />)
  })
}

/**
 * Reads the names of the key's states, in their order.
 *
 * @returns Each state's heading.
 */
function stateNames(): string[] {
  return Array.from(container.querySelectorAll('h3')).map(
    (heading) => heading.textContent,
  )
}

/**
 * Reads one state of the key: the words its held sample draws, in their order, and the sentence under its name.
 *
 * @param name - The state's heading.
 * @returns The sample's words, run together as the page holds them, and the sentence.
 */
function stateWords(name: string): { sample: string; sentence: string } {
  const heading = Array.from(container.querySelectorAll('h3')).find(
    (title) => title.textContent === name,
  )
  const sample = heading?.closest('li')?.querySelector('[aria-hidden="true"]')
  return {
    sample: sample?.textContent ?? '',
    sentence: heading?.nextElementSibling?.textContent ?? '',
  }
}

test('the columns key names the states of a panel whose levels stand side by side: an open option that stays lighter, and a column that loads or is empty', async () => {
  // Arrange
  await drawKey('columns')

  // Act
  const names = stateNames()

  // Assert
  expect(names).toEqual([
    'Empty field',
    'Chosen path',
    'Option at rest',
    'Hover',
    'Focus',
    'Press',
    'Open option',
    'On the chosen path',
    'Disabled option',
    'Loading column',
    'Empty column',
  ])
})

test('the one-list key names the states of a panel that shows one list at a time: an opened level under Back, and a list that loads or is empty, with no column and no option that stays lighter (#1078)', async () => {
  // Arrange
  await drawKey('drill')

  // Act
  const names = stateNames()
  const keyWords = container.textContent

  // Assert
  expect(names).toEqual([
    'Empty field',
    'Chosen path',
    'Option at rest',
    'Hover',
    'Focus',
    'Press',
    'Opened level',
    'On the chosen path',
    'Disabled option',
    'Loading list',
    'Empty list',
  ])
  expect(keyWords).not.toMatch(/column|stays lighter/iu)
})

test("the one-list key's opened level draws the panel a reader meets after a tap on Marlowe Coast: Back to Places, the level's name and its options (#1078)", async () => {
  // Arrange
  await drawKey('drill')

  // Act
  const opened = stateWords('Opened level')
  const loading = stateWords('Loading list')
  const empty = stateWords('Empty list')

  // Assert
  expect(opened).toEqual({
    sample: 'Back to PlacesMarlowe CoastAshby ReachTern Point',
    sentence:
      "An option with a next level opens it in the list's place: the level's name stands over its options, under a Back button that names the list before.",
  })
  expect(loading).toEqual({
    sample: 'Back to HighmoorEastfoldLoading places…',
    sentence:
      'A level that has to be fetched shows Loading places under its name while its list is on its way.',
  })
  expect(empty).toEqual({
    sample: 'Back to PlacesQuietfenNothing here yet.',
    sentence:
      'A level with nothing in it says so under its name, and Back returns to the list before.',
  })
})

/**
 * Draws a whole variant of the cascader, its field, its panel and its key.
 *
 * @param variant - The Columns specimen or the Phone one.
 */
async function drawVariant(
  variant: typeof Columns | typeof Phone,
): Promise<void> {
  const Variant = variant
  await act(async () => {
    root.render(<Variant />)
  })
}

/**
 * Presses an element with the mouse or a finger.
 *
 * @param target - The element to press.
 */
async function click(target: HTMLElement): Promise<void> {
  await act(async () => {
    target.click()
  })
}

/**
 * Finds the field that opens the panel.
 *
 * @returns The field's button.
 * @throws When the page has no field.
 */
function field(): HTMLElement {
  const button = container.querySelector<HTMLElement>('button[aria-labelledby]')
  // A page without the field is a mistake of the test
  if (button === null) {
    throw new Error('The page has no field.')
  }
  return button
}

/**
 * Finds an option of the open panel by its words.
 *
 * @param label - The option's words.
 * @returns The option.
 * @throws When the open panel has no such option.
 */
function option(label: string): HTMLElement {
  const found = Array.from(
    document.querySelectorAll<HTMLElement>('[role="option"]'),
  ).find((candidate) => candidate.textContent.startsWith(label))
  // An option the panel lacks is a mistake of the test
  if (found === undefined) {
    throw new Error(`The panel has no option ${label}.`)
  }
  return found
}

/**
 * Reads the words a reader sees in an element: its text, less the words kept for assistive technology alone
 * (`sr-only`).
 *
 * @param element - The element.
 * @returns The words, run together as the page holds them.
 */
function seenWords(element: Element): string {
  const copy = element.cloneNode(true)
  // A copy that is no element holds no words to leave out
  if (!(copy instanceof Element)) {
    return ''
  }
  // Each word kept for assistive technology alone goes from the copy
  for (const hidden of copy.querySelectorAll('.sr-only')) {
    hidden.remove()
  }
  return copy.textContent
}

/**
 * Lists the parts of a panel, or of the key's picture of one, as a reader sees them: each element under it in the
 * page's order, with its class list and its words, and no drawing (`svg`) and no word kept for assistive technology.
 *
 * @param panel - The live panel's content, or the key's picture of the panel.
 * @returns One line for each part: its classes, then its words.
 */
function partsOf(panel: Element): string[] {
  return Array.from(panel.querySelectorAll('*'))
    .filter((part) => part.closest('svg, .sr-only') === null)
    .map((part) => `${part.getAttribute('class') ?? ''} | ${seenWords(part)}`)
}

/**
 * Finds the content of the live one-list panel on a level: what stands round its Back button.
 *
 * @returns The panel's content.
 * @throws When no Back button shows: the panel is on its first list, or closed.
 */
function livePanel(): Element {
  const content = Array.from(document.querySelectorAll('button')).find(
    (button) => button.textContent.startsWith('Back to'),
  )?.parentElement
  // A panel with no Back button is not on the level the test opened
  if (content === undefined || content === null) {
    throw new Error('The panel shows no Back button.')
  }
  return content
}

/**
 * Finds the key's held picture of one state.
 *
 * @param name - The state's heading.
 * @returns The picture.
 * @throws When the key has no such state.
 */
function keyPicture(name: string): Element {
  const picture = Array.from(container.querySelectorAll('h3'))
    .find((heading) => heading.textContent === name)
    ?.closest('li')
    ?.querySelector('[aria-hidden="true"]')?.firstElementChild
  // A state the key lacks is a mistake of the test
  if (picture === undefined || picture === null) {
    throw new Error(`The key has no picture of ${name}.`)
  }
  return picture
}

/**
 * Lists the parts of a picture that another test of the live field could take for a live one: a button, an element
 * with a role, a Tab stop, a list's status or an option's id. The popup stands after the key on the page, so a test
 * that asks the whole page for one of them would find the picture's first.
 *
 * @param name - The state's heading.
 * @returns The tags of such parts.
 */
function liveMarkersOf(name: string): string[] {
  return Array.from(
    keyPicture(name).querySelectorAll(
      'button, [role], [tabindex], [data-column-status], [data-option-id]',
    ),
  ).map((part) => part.tagName.toLowerCase())
}

test("the one-list key's opened level draws the live panel's parts after a press on Marlowe Coast: the same classes and words, and no button, role or data attribute (#1078)", async () => {
  // Arrange
  await drawVariant(Phone)
  await click(field())

  // Act
  await click(option('Marlowe Coast'))
  const live = partsOf(livePanel())
  const picture = partsOf(keyPicture('Opened level'))

  // Assert
  expect(live).toHaveLength(9)
  expect(picture).toEqual(live)
  expect(liveMarkersOf('Opened level')).toEqual([])
})

test("the one-list key's loading list draws the live panel's parts while Eastfold's places are on their way: the same classes and words, and no button, role or data attribute (#1078)", async () => {
  // Arrange
  vi.useFakeTimers()
  await drawVariant(Phone)
  await click(field())
  await click(option('Highmoor'))

  // Act
  await click(option('Eastfold'))
  const live = partsOf(livePanel())
  const picture = partsOf(keyPicture('Loading list'))

  // Assert
  expect(live).toHaveLength(4)
  expect(picture).toEqual(live)
  expect(liveMarkersOf('Loading list')).toEqual([])
})

test("the one-list key's empty list draws the live panel's parts after a press on Quietfen: the same classes and words, and no button, role or data attribute (#1078)", async () => {
  // Arrange
  await drawVariant(Phone)
  await click(field())

  // Act
  await click(option('Quietfen'))
  const live = partsOf(livePanel())
  const picture = partsOf(keyPicture('Empty list'))

  // Assert
  expect(live).toHaveLength(4)
  expect(picture).toEqual(live)
  expect(liveMarkersOf('Empty list')).toEqual([])
})

// Each layout's key says what a press on a disabled option does, and its field does it
for (const { layout, variant } of [
  { layout: 'columns', variant: Columns },
  { layout: 'one-list', variant: Phone },
] as const) {
  test(`the ${layout} key's disabled option says a press on it opens nothing and chooses nothing, and a press on Saltmere leaves the panel open on the places, the field empty (#1078)`, async () => {
    // Arrange
    await drawVariant(variant)
    await click(field())

    // Act
    await click(option('Saltmere'))
    const lists = Array.from(document.querySelectorAll('[role="listbox"]')).map(
      (list) => list.getAttribute('aria-label'),
    )

    // Assert
    expect(stateWords('Disabled option')).toEqual({
      sample: 'SaltmereUnavailable',
      sentence:
        'An option that cannot be chosen says Unavailable in words. A press on it opens nothing and chooses nothing, and the panel stays open.',
    })
    expect(lists).toEqual(['Places'])
    expect(field().textContent).toBe('Choose a place')
    expect(option('Saltmere').getAttribute('aria-disabled')).toBe('true')
  })
}
