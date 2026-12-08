import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

/**
 * Reads one of the two specimens that name window widths, as its markup is written.
 *
 * @param path - The file, from `specimens/`.
 * @returns The markup.
 */
function markupOf(path: string): string {
  return readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
}

/**
 * Reads the names the breakpoints specimen gives its ranges, and the width each starts at.
 *
 * @returns Each range's name and minimum, in the order of its ruler.
 */
function rangesOfBreakpoints(): { name: string; minimum: number }[] {
  const ruler = markupOf('breakpoints/named-widths.html')
  return Array.from(
    ruler.matchAll(
      /<li class="seg s-\w+"><b>(\w+)<\/b><span>from (\d+)<\/span>/gu,
    ),
  ).map((match) => ({ name: match[1] ?? '', minimum: Number(match[2]) }))
}

/**
 * Reads the words a responsive-layout specimen says for the window it is in: the three sentences of its live line.
 *
 * @param path - The specimen file, from `specimens/`.
 * @returns The three sentences, phone, tablet and the last one.
 */
function liveSentencesOf(path: string): string[] {
  const markup = markupOf(path)
  return Array.from(
    markup.matchAll(/<b class="f-[ptd]"\s*>([^<]+)<\/b\s*>/gu),
  ).map((match) =>
    // The markup writes a number and its unit with a no-break space, which a reader sees as a space
    (match[1] ?? '').replaceAll('&nbsp;', ' ').replace(/\s+/gu, ' ').trim(),
  )
}

test('the breakpoints specimen names its four ranges phone, tablet, laptop and desktop, from 0, 640, 1024 and 1360', () => {
  // Arrange
  // Act
  const ranges = rangesOfBreakpoints()

  // Assert
  expect(ranges).toEqual([
    { name: 'phone', minimum: 0 },
    { name: 'tablet', minimum: 640 },
    { name: 'laptop', minimum: 1024 },
    { name: 'desktop', minimum: 1360 },
  ])
})

test('the panels specimen calls a 1280px window what the breakpoints specimen calls it: laptop, and never desktop', () => {
  // Arrange
  // Act
  const sentences = liveSentencesOf('responsive-layout/panels.html')

  // Assert
  expect(sentences).toEqual([
    'phone (under 640 px): Main, then Navigation; Aside hidden',
    'tablet (640 to 1023 px): Navigation beside Main, Aside below',
    'laptop and up (1024 px and up): Navigation, Main and Aside',
  ])
  expect(sentences.join(' ')).not.toMatch(/desktop/iu)
})

test('the states specimen calls a 1280px window what the breakpoints specimen calls it: laptop, and never desktop', () => {
  // Arrange
  const states = markupOf('responsive-layout/states.html')

  // Act
  const sentences = liveSentencesOf('responsive-layout/states.html')

  // Assert
  expect(sentences).toEqual([
    'phone form (under 640 px): 1 column, a menu button',
    'tablet form (640 to 1023 px): 2 columns, a menu button',
    'laptop and up (1024 px and up): 3 columns, links in the header',
  ])
  expect(states).toContain('<span class="val">Laptop</span>')
  expect(states).not.toMatch(/desktop/iu)
})

test('every minimum the responsive-layout specimens switch at is the minimum of a range the breakpoints specimen names', () => {
  // Arrange
  const breakpointMinimums = rangesOfBreakpoints().map(({ minimum }) => minimum)
  const panels = markupOf('responsive-layout/panels.html')
  const states = markupOf('responsive-layout/states.html')

  // Act
  const panelMinimums = Array.from(
    panels.matchAll(/@media \(min-width: (\d+)px\)/gu),
  ).map((match) => Number(match[1]))
  const stateMinimums = Array.from(
    states.matchAll(/@media \(min-width: (\d+)px\)/gu),
  ).map((match) => Number(match[1]))

  // Assert
  expect(panelMinimums).toEqual([640, 1024])
  expect(stateMinimums).toEqual([640, 1024])
  expect(
    [...panelMinimums, ...stateMinimums].every((minimum) =>
      breakpointMinimums.includes(minimum),
    ),
  ).toBe(true)
})
