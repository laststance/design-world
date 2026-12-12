// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import FormAndQueryLine from './FormAndQueryLine.tsx'
import { SEARCH_DELAY_MS } from './search-state.ts'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

beforeEach(() => {
  vi.useFakeTimers()
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

/**
 * Draws the specimen and waits until it is on the page.
 *
 * @param widthClass - `wide` for a screen of a tablet's width and more (the form's groups open), `narrow` for a
 * phone's (the groups are disclosures).
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(
  widthClass: 'wide' | 'narrow' = 'wide',
): Promise<void> {
  // The screen's width class is what the media queries say
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: widthClass === 'wide',
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
  await act(async () => {
    root.render(<FormAndQueryLine />)
  })
}

/**
 * Finds a field by its label.
 *
 * @param label - The label's words.
 * @returns The input, textarea or select.
 * @throws When the page has none.
 */
function field(
  label: string,
): HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement {
  const labelled = [
    ...container.querySelectorAll<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >('input, textarea, select'),
  ].find(
    (element) =>
      [...(element.labels ?? [])].some((own) => own.textContent === label) ||
      (element.getAttribute('aria-labelledby') !== null &&
        container.querySelector(
          `#${element.getAttribute('aria-labelledby') ?? ''}`,
        )?.textContent === label),
  )
  // A page without the field is a mistake the test must show
  if (labelled === undefined) {
    throw new Error(`The page has no field labelled "${label}".`)
  }
  return labelled
}

/**
 * Types a text into a field the way a person does: the field holds it and fires an input event.
 *
 * @param element - The field.
 * @param text - What it holds afterwards.
 */
function typeInto(
  element: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement,
  text: string,
): void {
  const prototype =
    element instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : element instanceof HTMLSelectElement
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype
  // React tracks the value it set, so the browser's own setter is the one that makes a change it will see
  Object.getOwnPropertyDescriptor(prototype, 'value')?.set?.call(element, text)
  act(() => {
    element.dispatchEvent(
      new Event(element instanceof HTMLSelectElement ? 'change' : 'input', {
        bubbles: true,
      }),
    )
  })
}

/**
 * Finds a button by its name.
 *
 * @param name - The button's accessible name.
 * @returns The button.
 * @throws When the page has none.
 */
function button(name: string | RegExp): HTMLButtonElement {
  const found = [...container.querySelectorAll('button')].find((candidate) => {
    const words =
      candidate.getAttribute('aria-label') ?? candidate.textContent ?? ''
    return typeof name === 'string' ? words === name : name.test(words)
  })
  // A page without the button is a mistake the test must show
  if (found === undefined) {
    throw new Error(`The page has no button named ${String(name)}.`)
  }
  return found
}

/**
 * Presses a button.
 *
 * @param element - The button.
 */
function press(element: HTMLElement): void {
  act(() => {
    element.click()
  })
}

/**
 * Lets the time go by, as the clock of the specimen's wait counts it.
 *
 * @param ms - How long.
 */
function wait(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms)
  })
}

/**
 * Reads the live region's sentence.
 *
 * @returns The sentence; empty while a search is on its way.
 */
function status(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

/**
 * Reads the names of the results' posts.
 *
 * @returns The ids of the listed posts, top to bottom.
 */
function listedPosts(): string[] {
  return [...container.querySelectorAll('[data-post-id]')].map(
    (item) => item.getAttribute('data-post-id') ?? '',
  )
}

/**
 * Reads the words of the chips.
 *
 * @returns The chips' words, left to right.
 */
function chipWords(): string[] {
  return [...container.querySelectorAll('[data-chip]')].map(
    (chip) => chip.firstElementChild?.textContent ?? '',
  )
}

test('the specimen opens on the example: its query line, its chips, its three results and their sentence', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const line = field('Query line')

  // Assert
  expect(line.value).toBe(
    'design system "focus ring" (button OR link) -modal from:@ana since:2026-01-01',
  )
  expect(chipWords()).toEqual([
    'design',
    'system',
    '"focus ring"',
    'button OR link',
    'not modal',
    'from @ana',
    'since 2026-01-01',
  ])
  expect(listedPosts()).toEqual(['p03', 'p13', 'p24'])
  expect(status()).toBe('3 results.')
  expect(container.querySelector('[data-search-phase]')?.textContent).toBe(
    'Results',
  )
  expect(container.querySelectorAll('mark').length).toBeGreaterThan(0)
})

test('typing in a field writes the query line at once, shows the wait, and says the count only once the form has held still', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  typeInto(field('From this account'), '@bo')
  const lineAtOnce = (field('Query line') as HTMLTextAreaElement).value
  const sentenceAtOnce = status()
  const phaseAtOnce = container.querySelector(
    '[data-search-phase]',
  )?.textContent
  const isBusyAtOnce = container.querySelector('[aria-busy="true"]') !== null
  wait(SEARCH_DELAY_MS - 1)
  const sentenceJustBefore = status()
  wait(1)

  // Assert
  expect(lineAtOnce).toBe(
    'design system "focus ring" (button OR link) -modal from:@bo since:2026-01-01',
  )
  expect(sentenceAtOnce).toBe('')
  expect(phaseAtOnce).toBe('Loading')
  expect(isBusyAtOnce).toBe(true)
  expect(sentenceJustBefore).toBe('')
  expect(status()).toBe('No results. Remove a filter to widen the search.')
  expect(container.querySelector('[data-search-phase]')?.textContent).toBe(
    'No results',
  )
})

test('a burst of changes inside the wait is one search: the sentence says the count of the last one', async () => {
  // Arrange
  await drawSpecimen()
  press(button('Clear all'))
  wait(SEARCH_DELAY_MS)

  // Act
  typeInto(field('All of these words'), 'f')
  wait(SEARCH_DELAY_MS - 50)
  typeInto(field('All of these words'), 'fo')
  wait(SEARCH_DELAY_MS - 50)
  typeInto(field('All of these words'), 'form')
  const sentenceBeforeTheEnd = status()
  wait(SEARCH_DELAY_MS)

  // Assert
  expect(sentenceBeforeTheEnd).toBe('')
  expect(status()).toBe('1 result.')
  expect(listedPosts()).toEqual(['p31'])
})

test('editing the query line fills the form in, and Enter writes the line in its canonical form without a break', async () => {
  // Arrange
  await drawSpecimen()
  const line = field('Query line') as HTMLTextAreaElement

  // Act
  typeInto(line, '  "dark mode"   #dark  lang:en  min-likes:5 ')
  const enter = new KeyboardEvent('keydown', {
    key: 'Enter',
    bubbles: true,
    cancelable: true,
  })
  act(() => {
    line.dispatchEvent(enter)
  })

  // Assert
  expect((field('This exact phrase') as HTMLInputElement).value).toBe(
    'dark mode',
  )
  expect((field('These tags') as HTMLInputElement).value).toBe('#dark')
  expect((field('Language') as HTMLSelectElement).value).toBe('en')
  expect((field('Minimum likes') as HTMLInputElement).value).toBe('5')
  expect((field('All of these words') as HTMLInputElement).value).toBe('')
  expect(enter.defaultPrevented).toBe(true)
  expect(line.value).toBe('"dark mode" #dark lang:en min-likes:5')
  expect(chipWords()).toEqual([
    '"dark mode"',
    '#dark',
    'in English',
    '5+ likes',
  ])
})

test('a query line that cannot be read says why under the line in a polite live region once it holds still, marks it invalid and leaves the form as it was', async () => {
  // Arrange
  await drawSpecimen()
  const line = field('Query line') as HTMLTextAreaElement
  const liveBefore = container.querySelector('[aria-live="polite"]')
  typeInto(line, 'design "focus')
  const errorWhileTyping = container.querySelector('#query-line-error')
  const invalidWhileTyping = line.getAttribute('aria-invalid')

  // Act
  wait(SEARCH_DELAY_MS)

  // Assert
  // The quote may still be being typed: the region says nothing until the line rests (#543)
  expect(errorWhileTyping).toBeNull()
  expect(invalidWhileTyping).toBe('false')
  expect(line.getAttribute('aria-invalid')).toBe('true')
  const error = container.querySelector('#query-line-error')
  expect(error?.textContent).toBe(
    'A quote is never closed. Close it, or take it out. The form keeps the last line that could be read.',
  )
  expect(error?.closest('[aria-live="polite"]')).toBe(liveBefore)
  expect(liveBefore?.id).toBe('query-line-hint')
  expect(line.getAttribute('aria-describedby')).toBe('query-line-hint')
  expect((field('All of these words') as HTMLInputElement).value).toBe(
    'design system',
  )
  expect(chipWords()).toHaveLength(7)
})

test('typing button OR link into the line key by key shows no chip of a half-typed OR and no message, and ends on one OR chip and its results', async () => {
  // Arrange
  await drawSpecimen()
  press(button('Clear all'))
  const line = field('Query line') as HTMLTextAreaElement
  const typed = 'button OR link'
  const chipsSeen: string[][] = []
  const errorsSeen: string[] = []

  // Act
  // Each key adds one letter, and the caret stands after it
  for (let length = 1; length <= typed.length; length += 1) {
    typeInto(line, typed.slice(0, length))
    chipsSeen.push(chipWords())
    errorsSeen.push(
      container.querySelector('#query-line-error')?.textContent ?? '',
    )
  }
  wait(SEARCH_DELAY_MS)

  // Assert
  expect(chipsSeen).toEqual([
    ['b'],
    ['bu'],
    ['but'],
    ['butt'],
    ['butto'],
    ['button'],
    ['button'],
    ['button'],
    ['button'],
    ['button'],
    ['button OR l'],
    ['button OR li'],
    ['button OR lin'],
    ['button OR link'],
  ])
  expect(errorsSeen.filter((error) => error !== '')).toEqual([])
  expect((field('Any of these words') as HTMLInputElement).value).toBe(
    'button link',
  )
  expect((field('All of these words') as HTMLInputElement).value).toBe('')
  expect(status()).toBe('6 results.')
})

test('fixing the line takes its error away', async () => {
  // Arrange
  await drawSpecimen()
  const line = field('Query line') as HTMLTextAreaElement
  typeInto(line, 'design "focus')
  wait(SEARCH_DELAY_MS)
  expect(container.querySelector('#query-line-error')).not.toBeNull()

  // Act
  typeInto(line, 'design "focus ring"')

  // Assert
  expect(container.querySelector('#query-line-error')).toBeNull()
  expect(line.getAttribute('aria-invalid')).toBe('false')
  expect((field('This exact phrase') as HTMLInputElement).value).toBe(
    'focus ring',
  )
})

test('removing a chip takes its filter out of the form and the line, and puts focus on the chip that took its place', async () => {
  // Arrange
  await drawSpecimen()
  const remove = button('Remove not modal')
  act(() => {
    remove.focus()
  })

  // Act
  press(remove)
  wait(SEARCH_DELAY_MS)

  // Assert
  expect(chipWords()).not.toContain('not modal')
  expect((field('None of these words') as HTMLInputElement).value).toBe('')
  expect((field('Query line') as HTMLTextAreaElement).value).toBe(
    'design system "focus ring" (button OR link) from:@ana since:2026-01-01',
  )
  expect(document.activeElement?.getAttribute('aria-label')).toBe(
    'Remove from @ana',
  )
})

test("a finger's removal of the first word leaves the word's room, so that the next word's chip stays where it stood", async () => {
  // Arrange
  await drawSpecimen()
  const remove = button('Remove design')

  // Act
  act(() => {
    remove.dispatchEvent(
      new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }),
    )
    remove.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
  })

  // Assert
  const items = [...container.querySelectorAll('ul > li')].slice(0, 2)
  expect(items.map((item) => item.hasAttribute('data-room'))).toEqual([
    true,
    false,
  ])
  expect(items[1]?.textContent).toBe('system')
})

test('removing the chip of a day makes the search wider, and the results show the post that the day had left out', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  press(button('Remove since 2026-01-01'))
  wait(SEARCH_DELAY_MS)

  // Assert
  expect(listedPosts()).toEqual(['p03', 'p13', 'p24', 'p26'])
  expect(status()).toBe('4 results.')
})

test('removing the last chip puts focus on the one before it, and removing every chip puts focus on the query line', async () => {
  // Arrange
  await drawSpecimen()
  typeInto(field('Query line'), '#a11y min-likes:1')
  press(button('Remove 1+ likes'))

  // Act
  const afterLast = document.activeElement?.getAttribute('aria-label')
  press(button('Remove #a11y'))

  // Assert
  expect(afterLast).toBe('Remove #a11y')
  expect(document.activeElement).toBe(field('Query line'))
  expect(chipWords()).toEqual([])
  expect(container.textContent).toContain('No filter is applied yet.')
})

test('Clear all empties the form and the line, puts focus in the line, is then disabled and the results rest', async () => {
  // Arrange
  await drawSpecimen()
  const clear = button('Clear all')

  // Act
  press(clear)
  const restAtOnce = container.querySelector('[data-search-phase]')?.textContent
  wait(SEARCH_DELAY_MS)

  // Assert
  expect(clear.disabled).toBe(true)
  expect(document.activeElement).toBe(field('Query line'))
  expect((field('Query line') as HTMLTextAreaElement).value).toBe('')
  expect((field('All of these words') as HTMLInputElement).value).toBe('')
  expect(restAtOnce).toBe('Rest')
  expect(status()).toBe(
    'No filters are applied. Fill a field to search 40 posts.',
  )
  expect(listedPosts()).toEqual([])
})

test('Try an example writes the example into the form and the line again', async () => {
  // Arrange
  await drawSpecimen()
  press(button('Clear all'))

  // Act
  press(button('Try an example'))
  wait(SEARCH_DELAY_MS)

  // Assert
  expect((field('From this account') as HTMLInputElement).value).toBe('@ana')
  expect(status()).toBe('3 results.')
  expect(button('Clear all').disabled).toBe(false)
})

test('a negative count is said in words next to its field, marks the field invalid, is left out of the chips and the line, and is counted in the sentence', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  typeInto(field('Minimum likes'), '-4')
  wait(SEARCH_DELAY_MS)

  // Assert
  const likes = field('Minimum likes')
  expect(likes.getAttribute('aria-invalid')).toBe('true')
  const described = (likes.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .map((id) => document.getElementById(id)?.textContent)
  expect(described).toContain('A count cannot be negative. Use 0 or more.')
  expect(chipWords()).not.toContain('-4+ likes')
  expect((field('Query line') as HTMLTextAreaElement).value).not.toContain(
    'min-likes',
  )
  expect(status()).toBe(
    '3 results. 1 field was not applied because of a problem.',
  )
})

test('a To date before the From date is refused next to the To date, and it is allowed once it is on or after it', async () => {
  // Arrange
  await drawSpecimen()
  typeInto(field('To date'), '2025-12-01')

  // Act
  const refused = [...container.querySelectorAll('[data-field="until"] div')]
    .map((element) => element.textContent)
    .filter((text) => text?.startsWith('The To date'))
  typeInto(field('To date'), '2026-06-30')
  wait(SEARCH_DELAY_MS)

  // Assert
  expect(refused).toEqual([
    'The To date is before the From date. Choose 2026-01-01 or a later day.',
  ])
  expect(chipWords()).toContain('until 2026-06-30')
  expect(listedPosts()).toEqual(
    ['p03', 'p13', 'p24'].filter((id) => id !== 'p03'),
  )
})

test('the results list who wrote each post, its day and language, its counts, and mark the words found and the tags asked for', async () => {
  // Arrange
  await drawSpecimen()
  typeInto(field('Query line'), 'focus #focus lang:en from:@ana')
  wait(SEARCH_DELAY_MS)

  // Act
  const first = container.querySelector('[data-post-id="p13"]')

  // Assert
  expect(listedPosts()).toEqual(['p13', 'p24', 'p26'])
  expect(first?.textContent).toContain('@ana · 2026-05-28 · English')
  expect(first?.textContent).toContain(
    '13 replies · 58 likes · 17 shares · 1 word marked',
  )
  expect(
    [...(first?.querySelectorAll('mark') ?? [])].map(
      (mark) => mark.textContent,
    ),
  ).toEqual(['Focus', '#focus'])
})

test('the state key names ten states, each with a heading', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const names = [...container.querySelectorAll('li h3')].map(
    (heading) => heading.textContent,
  )

  // Assert
  expect(names).toEqual([
    'Rest',
    'Hover',
    'Focus',
    'Press',
    'Disabled',
    'Filled',
    'Invalid',
    'Empty results',
    'Loading',
    'Applied chips',
  ])
})

test('on a screen as wide as a tablet every group of the form is an open section with a heading and no disclosure', async () => {
  // Arrange
  await drawSpecimen('wide')

  // Act
  const headings = [
    ...container.querySelectorAll('section[aria-labelledby^="group-"] h3'),
  ].map((heading) => heading.textContent)

  // Assert
  expect(headings).toEqual([
    'Words and tags',
    'Accounts',
    'Minimum counts',
    'Dates',
  ])
  expect(container.querySelector('[aria-expanded]')).toBeNull()
  expect(field('From date')).toBeDefined()
})

test('on a phone each group is a disclosure whose button says whether it is expanded, only the words group starts open, and pressing a button opens its fields', async () => {
  // Arrange
  await drawSpecimen('narrow')
  const accounts = button(/^Accounts/)

  // Act
  const before = [
    /^Words and tags/,
    /^Accounts/,
    /^Minimum counts/,
    /^Dates/,
  ].map((name) => button(name).getAttribute('aria-expanded'))
  press(accounts)

  // Assert
  expect(before).toEqual(['true', 'false', 'false', 'false'])
  expect(accounts.getAttribute('aria-expanded')).toBe('true')
  expect(accounts.textContent).toContain('1 applied')
  expect((field('From this account') as HTMLInputElement).value).toBe('@ana')
  expect(() => field('Minimum likes')).toThrow('no field labelled')
})

test('on a phone a problem opens the group that holds its field, so that the sentence is next to the field', async () => {
  // Arrange
  await drawSpecimen('narrow')
  typeInto(field('Query line'), 'min-likes:-2')

  // Act
  const numbers = button(/^Minimum counts/)

  // Assert
  expect(numbers.getAttribute('aria-expanded')).toBe('true')
  expect(field('Minimum likes').getAttribute('aria-invalid')).toBe('true')
})

test('typing a bracket and a quote into the line key by key, 50 ms a key, puts no sentence into its live region', async () => {
  // Arrange
  await drawSpecimen()
  press(button('Clear all'))
  const line = field('Query line') as HTMLTextAreaElement
  const typed = '(button OR link) "focus ring"'
  const sentencesSaid: string[] = []

  // Act
  // Each key adds one letter, 50 ms after the one before
  for (let length = 1; length <= typed.length; length += 1) {
    typeInto(line, typed.slice(0, length))
    wait(50)
    sentencesSaid.push(
      container.querySelector('#query-line-error')?.textContent ?? '',
    )
  }
  wait(SEARCH_DELAY_MS)

  // Assert
  // "A bracket is never closed" stood in the region from the first key until the bracket closed
  expect(sentencesSaid.filter((sentence) => sentence !== '')).toEqual([])
  expect(container.querySelector('#query-line-error')).toBeNull()
  expect(chipWords()).toEqual(['"focus ring"', 'button OR link'])
})

test('a line left while it cannot be read says why at once, in its live region', async () => {
  // Arrange
  await drawSpecimen()
  const line = field('Query line') as HTMLTextAreaElement
  typeInto(line, 'design (button')

  // Act
  act(() => {
    line.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
  })

  // Assert
  expect(
    container.querySelector('#query-line-hint #query-line-error')?.textContent,
  ).toBe(
    'A bracket is never closed. Close it, or take it out. The form keeps the last line that could be read.',
  )
  expect(line.getAttribute('aria-invalid')).toBe('true')
})
