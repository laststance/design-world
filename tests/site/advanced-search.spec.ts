import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { measureHitAreas } from './hit-area.ts'
import { holdThePageClock, turnThePageClock } from './page-clock.ts'
import { pressTab, pressTabToControl } from './tab-key.ts'

/** The page of the advanced search specimen, which the tests open on its own. */
const SEARCH_PAGE = '/specimens/property-filter--form-and-query-line'

/** The time between two keys of the tests that type key by key: a key every 50 ms. */
const KEY_GAP_MS = 50

/**
 * How long the form waits, once a field or the line stands still, before it searches or the line says why it cannot be
 * read: {@link SEARCH_DELAY_MS} of the specimen (`specimens/property-filter/search-state.ts`, 400 ms), and a turn of the clock
 * a little past it.
 */
const SEARCH_WAIT_MS = 450

/**
 * Opens the specimen and waits until its island has run. The specimen starts on its example.
 *
 * @param page - The page.
 */
async function openSearch(page: Page): Promise<void> {
  await page.goto(SEARCH_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Opens the specimen and empties it with Clear all, so that a test starts from a form with nothing in it.
 *
 * @param page - The page.
 * @param motion - `reduced` to ask for less motion before the form is emptied: a transition that Clear all starts keeps
 * running after the preference changes, so a test that reads colours must not let it start.
 */
async function openEmptySearch(
  page: Page,
  motion: 'allowed' | 'reduced' = 'allowed',
): Promise<void> {
  await openSearch(page)
  // The preference is asked for before the first change of the form, so that no transition is in flight when colours are read
  if (motion === 'reduced') {
    await page.emulateMedia({ reducedMotion: 'reduce' })
  }
  await page.getByRole('button', { name: 'Clear all' }).click()
  await expect(page.getByRole('textbox', { name: 'Query line' })).toHaveValue(
    '',
  )
}

/**
 * Finds the query line's field.
 *
 * @param page - The page.
 * @returns The textarea.
 */
function lineOf(page: Page): Locator {
  return page.getByRole('textbox', { name: 'Query line' })
}

/**
 * Finds a field of the form by its label.
 *
 * @param page - The page.
 * @param label - The label's words.
 * @returns The field.
 */
function fieldOf(page: Page, label: string): Locator {
  return page.getByLabel(label, { exact: true })
}

/**
 * Reads the words of each applied chip, left to right.
 *
 * @param page - The page.
 * @returns The chips' words.
 */
async function chipWords(page: Page): Promise<string[]> {
  return page
    .locator('[data-chip]')
    .evaluateAll((chips) =>
      chips.map((chip) => chip.firstElementChild?.textContent ?? ''),
    )
}

/**
 * Reads the id of each listed result, top to bottom.
 *
 * @param page - The page.
 * @returns The ids.
 */
async function postIds(page: Page): Promise<string[]> {
  return page
    .locator('[data-post-id]')
    .evaluateAll((items) =>
      items.map((item) => item.getAttribute('data-post-id') ?? ''),
    )
}

/**
 * Reads what every field of the form holds, by its label.
 *
 * @param page - The page.
 * @returns The labels and values, in the order of the form.
 */
async function formValues(page: Page): Promise<Record<string, string>> {
  const labels = [
    'All of these words',
    'This exact phrase',
    'Any of these words',
    'None of these words',
    'These tags',
    'Language',
    'From this account',
    'To this account',
    'Mentioning this account',
    'Minimum replies',
    'Minimum likes',
    'Minimum shares',
    'From date',
    'To date',
  ]
  const values: Record<string, string> = {}
  // Each field in turn
  for (const label of labels) {
    values[label] = await fieldOf(page, label).inputValue()
  }
  return values
}

/**
 * Fills in every field of the form, with a search that one invented post satisfies.
 *
 * @param page - The page, wide enough for every group of the form to be open.
 */
async function fillEveryField(page: Page): Promise<void> {
  await fieldOf(page, 'All of these words').fill('link button')
  await fieldOf(page, 'This exact phrase').fill('focus ring')
  await fieldOf(page, 'Any of these words').fill('looks still')
  await fieldOf(page, 'None of these words').fill('modal')
  await fieldOf(page, 'These tags').fill('#a11y')
  await fieldOf(page, 'Language').selectOption('en')
  await fieldOf(page, 'From this account').fill('@bo')
  await fieldOf(page, 'To this account').fill('@ana')
  await fieldOf(page, 'Mentioning this account').fill('@cy')
  await fieldOf(page, 'Minimum replies').fill('3')
  await fieldOf(page, 'Minimum likes').fill('19')
  await fieldOf(page, 'Minimum shares').fill('2')
  await fieldOf(page, 'From date').fill('2026-01-01')
  await fieldOf(page, 'To date').fill('2026-06-30')
}

/** The query line that {@link fillEveryField} makes, in the order of the form's fields. */
const EVERY_FIELD_LINE =
  'link button "focus ring" (looks OR still) -modal #a11y lang:en from:@bo to:@ana @cy min-replies:3 min-likes:19 min-shares:2 since:2026-01-01 until:2026-06-30'

/**
 * Reads the paint of an element: the computed look the state key and the real thing must share.
 *
 * @param locator - The element.
 * @returns The computed colours, border, outline and shadow.
 */
async function paintOf(locator: Locator): Promise<Record<string, string>> {
  return locator.evaluate((element) => {
    const style = getComputedStyle(element)
    return {
      background: style.backgroundColor,
      borderColor: style.borderTopColor,
      borderStyle: style.borderTopStyle,
      color: style.color,
      filter: style.filter,
      outlineStyle: style.outlineStyle,
      outlineWidth: style.outlineStyle === 'none' ? '0px' : style.outlineWidth,
      outlineColor: style.outlineColor,
      shadow: style.boxShadow,
    }
  })
}

test('the specimen opens on an example: its query line, seven chips, three results with the found words marked, and the sentence that says so', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })

  // Act
  await openSearch(page)

  // Assert
  await expect(lineOf(page)).toHaveValue(
    'design system "focus ring" (button OR link) -modal from:@ana since:2026-01-01',
  )
  expect(await chipWords(page)).toEqual([
    'design',
    'system',
    '"focus ring"',
    'button OR link',
    'not modal',
    'from @ana',
    'since 2026-01-01',
  ])
  expect(await postIds(page)).toEqual(['p03', 'p13', 'p24'])
  await expect(page.getByRole('status')).toHaveText('3 results.')
  await expect(page.locator('[data-search-phase]')).toHaveText('Results')
  await expect(page.locator('[data-post-id="p03"] mark')).toHaveText([
    'Design',
    'system',
    'focus ring',
    'link',
    'button',
  ])
  await expect(page.locator('[data-post-id="p03"]')).toContainText(
    '@ana · 2026-10-19 · English',
  )
  await expect(page.locator('[data-post-id="p03"]')).toContainText(
    '5 replies · 27 likes · 4 shares · 5 words marked',
  )
})

test('filling the words, phrase, OR words, minus word, account and day writes the query line and lists the first results', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openEmptySearch(page)

  // Act
  await fieldOf(page, 'All of these words').fill('design system')
  await fieldOf(page, 'This exact phrase').fill('focus ring')
  await fieldOf(page, 'Any of these words').fill('button link')
  await fieldOf(page, 'None of these words').fill('modal')
  await fieldOf(page, 'From this account').fill('@ana')
  await fieldOf(page, 'From date').fill('2026-01-01')

  // Assert
  await expect(lineOf(page)).toHaveValue(
    'design system "focus ring" (button OR link) -modal from:@ana since:2026-01-01',
  )
  await expect(page.getByRole('status')).toHaveText('3 results.')
  expect(await postIds(page)).toEqual(['p03', 'p13', 'p24'])
  expect(await chipWords(page)).toEqual([
    'design',
    'system',
    '"focus ring"',
    'button OR link',
    'not modal',
    'from @ana',
    'since 2026-01-01',
  ])
})

test('filling every field writes every kind of piece into the query line, in the order of the form, and finds the one post that satisfies them all', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openEmptySearch(page)

  // Act
  await fillEveryField(page)

  // Assert
  await expect(lineOf(page)).toHaveValue(EVERY_FIELD_LINE)
  await expect(page.getByRole('status')).toHaveText('1 result.')
  expect(await postIds(page)).toEqual(['p23'])
  expect(await chipWords(page)).toEqual([
    'link',
    'button',
    '"focus ring"',
    'looks OR still',
    'not modal',
    '#a11y',
    'in English',
    'from @bo',
    'to @ana',
    'mentions @cy',
    '3+ replies',
    '19+ likes',
    '2+ shares',
    'since 2026-01-01',
    'until 2026-06-30',
  ])
  await expect(page.locator('[data-post-id="p23"]')).toContainText(
    '@bo · 2026-01-26 · English · replying to @ana · mentions @cy',
  )
  await expect(page.locator('[data-post-id="p23"] mark')).toHaveText([
    'link',
    'looks',
    'button',
    'still',
    'focus ring',
    'link',
    '#a11y',
  ])
})

test('each kind of filter narrows the results by its own rule: a language, a minimum count, a range of days and a tag', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openEmptySearch(page)

  // Act
  await fieldOf(page, 'Language').selectOption('ja')
  await expect(page.getByRole('status')).toHaveText('5 results.')
  const japanese = await postIds(page)
  await fieldOf(page, 'Language').selectOption('')
  await fieldOf(page, 'Minimum replies').fill('15')
  await expect(page.getByRole('status')).toHaveText('5 results.')
  const popular = await postIds(page)
  await fieldOf(page, 'Minimum replies').fill('')
  await fieldOf(page, 'From date').fill('2026-10-01')
  await fieldOf(page, 'To date').fill('2026-11-30')
  await expect(page.getByRole('status')).toHaveText('4 results.')
  const autumn = await postIds(page)
  await fieldOf(page, 'From date').fill('')
  await fieldOf(page, 'To date').fill('')
  await fieldOf(page, 'These tags').fill('#a11y #motion')
  await expect(page.getByRole('status')).toHaveText('2 results.')

  // Assert
  expect(japanese).toEqual(['p07', 'p18', 'p29', 'p34', 'p40'])
  expect(popular).toEqual(['p10', 'p11', 'p21', 'p30', 'p31'])
  expect(autumn).toEqual(['p01', 'p02', 'p03', 'p04'])
  expect(await postIds(page)).toEqual(['p01', 'p30'])
})

test('editing the query line fills the form in: a phrase, a tag, a language, a count and a day, and the chips and the results follow', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSearch(page)

  // Act
  await lineOf(page).fill(
    '"dark mode" #dark lang:en min-likes:5 since:2026-02-01',
  )

  // Assert
  await expect(fieldOf(page, 'This exact phrase')).toHaveValue('dark mode')
  await expect(fieldOf(page, 'These tags')).toHaveValue('#dark')
  await expect(fieldOf(page, 'Language')).toHaveValue('en')
  await expect(fieldOf(page, 'Minimum likes')).toHaveValue('5')
  await expect(fieldOf(page, 'From date')).toHaveValue('2026-02-01')
  await expect(fieldOf(page, 'All of these words')).toHaveValue('')
  await expect(fieldOf(page, 'From this account')).toHaveValue('')
  expect(await chipWords(page)).toEqual([
    '"dark mode"',
    '#dark',
    'in English',
    '5+ likes',
    'since 2026-02-01',
  ])
  await expect(page.getByRole('status')).toHaveText('1 result.')
  expect(await postIds(page)).toEqual(['p06'])
})

test('a form written as a line and read back gives the same fields: form, then line, then form again', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openEmptySearch(page)
  await fillEveryField(page)
  await expect(lineOf(page)).toHaveValue(EVERY_FIELD_LINE)
  const before = await formValues(page)
  const chipsBefore = await chipWords(page)

  // Act
  const line = await lineOf(page).inputValue()
  await page.getByRole('button', { name: 'Clear all' }).click()
  await expect(fieldOf(page, 'All of these words')).toHaveValue('')
  await lineOf(page).fill(line)
  await lineOf(page).press('Enter')

  // Assert
  expect(await formValues(page)).toEqual(before)
  expect(await chipWords(page)).toEqual(chipsBefore)
  await expect(lineOf(page)).toHaveValue(EVERY_FIELD_LINE)
  expect(before).toEqual({
    'All of these words': 'link button',
    'This exact phrase': 'focus ring',
    'Any of these words': 'looks still',
    'None of these words': 'modal',
    'These tags': '#a11y',
    Language: 'en',
    'From this account': '@bo',
    'To this account': '@ana',
    'Mentioning this account': '@cy',
    'Minimum replies': '3',
    'Minimum likes': '19',
    'Minimum shares': '2',
    'From date': '2026-01-01',
    'To date': '2026-06-30',
  })
})

test('a line that cannot be read says why under the line, marks it invalid, and leaves the form as it was; a line that is fixed takes the message away', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSearch(page)

  // Act
  await lineOf(page).fill('design "focus ring')

  // Assert
  await expect(lineOf(page)).toHaveAttribute('aria-invalid', 'true')
  await expect(
    page.getByText(
      'A quote is never closed. Close it, or take it out. The form keeps the last line that could be read.',
    ),
  ).toBeVisible()
  await expect(fieldOf(page, 'All of these words')).toHaveValue('design system')
  expect(await chipWords(page)).toHaveLength(7)

  // Act
  await lineOf(page).fill('design "focus ring"')

  // Assert
  await expect(lineOf(page)).toHaveAttribute('aria-invalid', 'false')
  await expect(
    page.getByText('A quote is never closed.', { exact: false }),
  ).toHaveCount(0)
  await expect(fieldOf(page, 'This exact phrase')).toHaveValue('focus ring')
})

test('typing button OR link key by key asks for any of the two words, with no chip of a half-typed OR and no message on the way', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openEmptySearch(page)
  await page.evaluate(() => {
    const chipsSeen: string[][] = []
    const messagesSeen: string[] = []
    Reflect.set(window, 'chipsSeen', chipsSeen)
    Reflect.set(window, 'messagesSeen', messagesSeen)
    // Each change of the page: the chips it shows and the line's message, if it has one
    new MutationObserver(() => {
      chipsSeen.push(
        [...document.querySelectorAll('[data-chip]')].map(
          (chip) => chip.firstElementChild?.textContent ?? '',
        ),
      )
      const message =
        document.querySelector('#query-line-error')?.textContent ?? ''
      // A line that reads has no message to note
      if (message !== '') {
        messagesSeen.push(message)
      }
    }).observe(document.body, {
      childList: true,
      characterData: true,
      subtree: true,
    })
  })

  // Act
  await lineOf(page).pressSequentially('button OR link', { delay: 50 })

  // Assert
  await expect(page.getByRole('status')).toHaveText('6 results.')
  expect(await chipWords(page)).toEqual(['button OR link'])
  await expect(fieldOf(page, 'Any of these words')).toHaveValue('button link')
  await expect(fieldOf(page, 'All of these words')).toHaveValue('')
  await expect(lineOf(page)).toHaveAttribute('aria-invalid', 'false')
  const chipsSeen: unknown = await page.evaluate(() =>
    Reflect.get(window, 'chipsSeen'),
  )
  expect(chipsSeen).toContainEqual(['button'])
  expect(chipsSeen).toContainEqual(['button OR l'])
  expect(chipsSeen).not.toContainEqual(['button', 'O'])
  expect(
    await page.evaluate(() => Reflect.get(window, 'messagesSeen')),
  ).toEqual([])
})

test("typing a bracket and a quote key by key, 50 ms a key, puts no sentence into the line's live region, and a line left open says why there", async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  // The line says why it cannot be read once it has stood still for a while, a timer of the page: the keys come 50 ms
  // apart on the page's held clock, so that no pause of a loaded machine between two keys reads as a still line (#1113)
  await page.clock.install()
  await openEmptySearch(page)
  await holdThePageClock(page)
  await page.evaluate(() => {
    const sentencesSaid: string[] = []
    Reflect.set(window, 'sentencesSaid', sentencesSaid)
    const hint = document.querySelector('#query-line-hint')
    // Each change of the live region: the reason it gives, if it gives one
    new MutationObserver(() => {
      const sentence =
        document.querySelector('#query-line-error')?.textContent ?? ''
      // A line that reads has no reason to note
      if (sentence !== '') {
        sentencesSaid.push(sentence)
      }
    }).observe(hint ?? document.body, {
      childList: true,
      characterData: true,
      subtree: true,
    })
  })

  // Act
  await lineOf(page).focus()
  // A key every 50 ms of the page's clock
  for (const character of '(button OR link) "focus ring"') {
    await page.keyboard.type(character)
    await turnThePageClock(page, KEY_GAP_MS)
  }
  const saidWhileTyping: unknown = await page.evaluate(() =>
    Reflect.get(window, 'sentencesSaid'),
  )
  await lineOf(page).fill('design (button')
  await lineOf(page).press('Enter')
  // The line left open stands still past the search's wait
  await turnThePageClock(page, SEARCH_WAIT_MS)

  // Assert
  // "A bracket is never closed" stood in the region from the first key until the bracket closed (#543)
  expect(saidWhileTyping).toEqual([])
  await expect(page.locator('#query-line-hint #query-line-error')).toHaveText(
    'A bracket is never closed. Close it, or take it out. The form keeps the last line that could be read.',
  )
  await expect(lineOf(page)).toHaveAttribute('aria-invalid', 'true')
})

test('filling button OR link into the line in one step asks for any of the two words, and the form, the chips and the results follow', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSearch(page)

  // Act
  await lineOf(page).fill('button OR link')

  // Assert
  await expect(fieldOf(page, 'Any of these words')).toHaveValue('button link')
  await expect(fieldOf(page, 'All of these words')).toHaveValue('')
  await expect(fieldOf(page, 'This exact phrase')).toHaveValue('')
  await expect(lineOf(page)).toHaveAttribute('aria-invalid', 'false')
  await expect(page.getByRole('status')).toHaveText('6 results.')
  expect(await chipWords(page)).toEqual(['button OR link'])
  expect(await postIds(page)).toHaveLength(6)
})

test('the fields the query line empties look empty: each shows a hint after "e.g." with no word of the example the form held, and so does the line once Clear all empties it', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSearch(page)

  // Act
  await lineOf(page).fill('button OR link')
  await expect(fieldOf(page, 'All of these words')).toHaveValue('')
  const hintsOfTheEmptiedFields = await page.evaluate(() =>
    Array.from(
      document.querySelectorAll<HTMLInputElement>('[data-field] input'),
    )
      .filter((field) => field.value === '' && field.placeholder !== '')
      .map((field) => field.placeholder),
  )
  await page.getByRole('button', { name: 'Clear all' }).click()
  await expect(lineOf(page)).toHaveValue('')
  const hintOfTheEmptyLine = await lineOf(page).getAttribute('placeholder')

  // Assert
  expect(hintsOfTheEmptiedFields).toEqual([
    'e.g. empty state',
    'e.g. tab order',
    'e.g. draft',
    'e.g. #motion',
    'e.g. @dee',
    'e.g. @eli',
    'e.g. @fay',
    'e.g. 5',
    'e.g. 20',
    'e.g. 3',
  ])
  expect(hintOfTheEmptyLine).toBe(
    'e.g. empty state "tab order" (menu OR tooltip) -draft from:@dee',
  )
})

test('leaving the line on an OR with no word after it says why in a polite live region, and the form keeps the word before it', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openEmptySearch(page)
  const hint = page.locator('#query-line-hint')
  await expect(hint).toHaveAttribute('aria-live', 'polite')
  await lineOf(page).pressSequentially('button OR', { delay: 50 })
  await expect(page.locator('#query-line-error')).toHaveCount(0)

  // Act
  await lineOf(page).press('Enter')

  // Assert
  await expect(hint.locator('#query-line-error')).toHaveText(
    'Write OR between two words, like button OR link. The form keeps the last line that could be read.',
  )
  await expect(hint.locator('#query-line-error')).toBeVisible()
  await expect(lineOf(page)).toHaveAttribute('aria-invalid', 'true')
  await expect(lineOf(page)).toHaveValue('button OR')
  await expect(fieldOf(page, 'All of these words')).toHaveValue('button')
  expect(await chipWords(page)).toEqual(['button'])
})

test('an O typed at the end of the line waits while the caret stands after it, and is read as a word once the caret moves back over it', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openEmptySearch(page)
  await lineOf(page).pressSequentially('button O', { delay: 50 })
  await expect(fieldOf(page, 'All of these words')).toHaveValue('button')

  // Act
  await lineOf(page).press('ArrowLeft')

  // Assert
  await expect(fieldOf(page, 'All of these words')).toHaveValue('button O')
  expect(await chipWords(page)).toEqual(['button', 'O'])
  await expect(lineOf(page)).toHaveValue('button O')
  await expect(lineOf(page)).toBeFocused()
})

test('removing a chip takes its filter out of the form and the line, and focus goes to the chip that took its place', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSearch(page)

  // Act
  await page.getByRole('button', { name: 'Remove not modal' }).click()

  // Assert
  await expect(lineOf(page)).toHaveValue(
    'design system "focus ring" (button OR link) from:@ana since:2026-01-01',
  )
  await expect(fieldOf(page, 'None of these words')).toHaveValue('')
  expect(await chipWords(page)).toEqual([
    'design',
    'system',
    '"focus ring"',
    'button OR link',
    'from @ana',
    'since 2026-01-01',
  ])
  await expect(
    page.getByRole('button', { name: 'Remove from @ana' }),
  ).toBeFocused()
})

test('removing the chip of the first day makes the search wider, and the results show the post that the day had left out', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSearch(page)

  // Act
  await page.getByRole('button', { name: 'Remove since 2026-01-01' }).click()

  // Assert
  await expect(page.getByRole('status')).toHaveText('4 results.')
  expect(await postIds(page)).toEqual(['p03', 'p13', 'p24', 'p26'])
  await expect(fieldOf(page, 'From date')).toHaveValue('')
  await expect(
    page.getByRole('button', { name: 'Remove from @ana' }),
  ).toBeFocused()
})

test('removing a word takes out that word only, and removing the OR chip takes out every word of its bracket', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSearch(page)

  // Act
  await page.getByRole('button', { name: 'Remove system' }).click()
  const afterWord = await fieldOf(page, 'All of these words').inputValue()
  await page.getByRole('button', { name: 'Remove button OR link' }).click()

  // Assert
  expect(afterWord).toBe('design')
  await expect(fieldOf(page, 'Any of these words')).toHaveValue('')
  await expect(lineOf(page)).toHaveValue(
    'design "focus ring" -modal from:@ana since:2026-01-01',
  )
})

test('Clear all empties the form and the line, puts focus in the line, is then disabled, and the results rest', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSearch(page)
  const clear = page.getByRole('button', { name: 'Clear all' })

  // Act
  await clear.click()

  // Assert
  await expect(lineOf(page)).toBeFocused()
  await expect(lineOf(page)).toHaveValue('')
  await expect(clear).toBeDisabled()
  expect(await chipWords(page)).toEqual([])
  await expect(page.getByText('No filter is applied yet.')).toBeVisible()
  await expect(page.locator('[data-search-phase]')).toHaveText('Rest')
  await expect(page.getByRole('status')).toHaveText(
    'No filters are applied. Fill a field to search 40 posts.',
  )
  expect(await postIds(page)).toEqual([])
  expect(await formValues(page)).toEqual({
    'All of these words': '',
    'This exact phrase': '',
    'Any of these words': '',
    'None of these words': '',
    'These tags': '',
    Language: '',
    'From this account': '',
    'To this account': '',
    'Mentioning this account': '',
    'Minimum replies': '',
    'Minimum likes': '',
    'Minimum shares': '',
    'From date': '',
    'To date': '',
  })
})

test('Try an example fills the form with the example again after Clear all', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openEmptySearch(page)

  // Act
  await page.getByRole('button', { name: 'Try an example' }).click()

  // Assert
  await expect(fieldOf(page, 'From this account')).toHaveValue('@ana')
  await expect(page.getByRole('status')).toHaveText('3 results.')
  await expect(page.getByRole('button', { name: 'Clear all' })).toBeEnabled()
})

test('a negative count is said in words next to its field, marks the field invalid, and is left out of the chips, the line and the search', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSearch(page)

  // Act
  await fieldOf(page, 'Minimum likes').fill('-4')

  // Assert
  const group = page.locator('[data-field="minLikes"]')
  await expect(
    group.getByText('A count cannot be negative. Use 0 or more.'),
  ).toBeVisible()
  await expect(fieldOf(page, 'Minimum likes')).toHaveAttribute(
    'aria-invalid',
    'true',
  )
  const described = await fieldOf(page, 'Minimum likes').evaluate((input) =>
    (input.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .map((id) => document.getElementById(id)?.textContent),
  )
  expect(described).toEqual([
    'A whole number, 0 or more.',
    'A count cannot be negative. Use 0 or more.',
  ])
  expect(await chipWords(page)).not.toContain('-4+ likes')
  await expect(lineOf(page)).not.toHaveValue(/min-likes/u)
  await expect(page.getByRole('status')).toHaveText(
    '3 results. 1 field was not applied because of a problem.',
  )

  // Act
  await fieldOf(page, 'Minimum likes').fill('4')

  // Assert
  await expect(group.getByText('A count cannot be negative.')).toHaveCount(0)
  await expect(fieldOf(page, 'Minimum likes')).not.toHaveAttribute(
    'aria-invalid',
    'true',
  )
  expect(await chipWords(page)).toContain('4+ likes')
})

test('a To date before the From date is refused next to the To date, and the same day is accepted', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSearch(page)
  const group = page.locator('[data-field="until"]')

  // Act
  await fieldOf(page, 'To date').fill('2025-12-01')

  // Assert
  await expect(
    group.getByText(
      'The To date is before the From date. Choose 2026-01-01 or a later day.',
    ),
  ).toBeVisible()
  await expect(fieldOf(page, 'To date')).toHaveAttribute('aria-invalid', 'true')
  await expect(fieldOf(page, 'From date')).not.toHaveAttribute(
    'aria-invalid',
    'true',
  )
  expect(await chipWords(page)).not.toContain('until 2025-12-01')
  expect(await chipWords(page)).toContain('since 2026-01-01')

  // Act
  await fieldOf(page, 'To date').fill('2026-01-01')

  // Assert
  await expect(group.getByText('The To date is before')).toHaveCount(0)
  expect(await chipWords(page)).toContain('until 2026-01-01')
  await expect(page.getByRole('status')).toHaveText(
    'No results. Remove a filter to widen the search.',
  )
})

test('a count in the query line that is negative is refused next to its field, as it is when it is typed there', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openEmptySearch(page)

  // Act
  await lineOf(page).fill('min-replies:-3 min-likes:5')

  // Assert
  await expect(fieldOf(page, 'Minimum replies')).toHaveValue('-3')
  await expect(
    page
      .locator('[data-field="minReplies"]')
      .getByText('A count cannot be negative. Use 0 or more.'),
  ).toBeVisible()
  expect(await chipWords(page)).toEqual(['5+ likes'])
})

test('a burst of typing inside the wait is one search: the live region stays quiet, then says the count once', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  // The search waits for the form to settle, 400 ms of a timer of the page: the keys come 50 ms apart on the page's held
  // clock, so that no pause of a loaded machine between two keys reads as a settled form and asks a search of its own,
  // and the wait is read to a millisecond either side of its end (#1113, #1081)
  await page.clock.install()
  await openEmptySearch(page)
  await holdThePageClock(page)
  await expect(page.getByRole('status')).toHaveText(
    'No filters are applied. Fill a field to search 40 posts.',
  )
  await page.evaluate(() => {
    const status = document.querySelector('[role="status"]')
    const said: string[] = []
    Reflect.set(window, 'saidByLiveRegion', said)
    // Each sentence the live region gets, once it is not empty
    new MutationObserver(() => {
      const text = status?.textContent ?? ''
      // An emptied region says nothing
      if (text !== '') {
        said.push(text)
      }
    }).observe(status ?? document.body, {
      childList: true,
      characterData: true,
      subtree: true,
    })
  })

  // Act
  await fieldOf(page, 'All of these words').focus()
  const keys = [...'form']
  // A key every 50 ms of the page's clock, all of them inside the search's wait
  for (const [index, character] of keys.entries()) {
    await page.keyboard.type(character)
    // No turn after the last key: the search's wait of 400 ms is counted from it
    if (index < keys.length - 1) {
      await turnThePageClock(page, KEY_GAP_MS)
    }
  }
  await turnThePageClock(page, 399)
  const saidAMillisecondBeforeTheWaitEnds: unknown = await page.evaluate(() =>
    Reflect.get(window, 'saidByLiveRegion'),
  )
  await turnThePageClock(page, 1)
  await expect(page.getByRole('status')).toHaveText('1 result.')
  // Longer than a wait again, and nothing more is said
  await turnThePageClock(page, 600)

  // Assert
  expect(saidAMillisecondBeforeTheWaitEnds).toEqual([])
  expect(
    await page.evaluate(() => Reflect.get(window, 'saidByLiveRegion')),
  ).toEqual(['1 result.'])
})

test('after a change the results area shows the wait and stays busy, the live region is quiet, and the results come once the search settles', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.clock.install()
  await openSearch(page)
  // The page's timers stand still from here, so that the wait of the search does not end while a slower browser, or a
  // loaded machine, fills the two fields: the wait is then judged where it stands, and ended by the test
  await holdThePageClock(page)

  // Act
  await fieldOf(page, 'From this account').fill('@ana ')
  await fieldOf(page, 'None of these words').fill('modal glare')

  // Assert
  await expect(page.locator('[data-search-phase]')).toHaveText('Loading')
  await expect(page.getByRole('status')).toHaveText('')
  await expect(page.getByText('Searching 40 posts…').first()).toBeVisible()
  await expect(page.getByRole('region', { name: 'Results' })).toHaveAttribute(
    'aria-busy',
    'true',
  )

  // Act
  await turnThePageClock(page, 1_000)

  // Assert
  await expect(page.locator('[data-search-phase]')).toHaveText('Results')
  await expect(page.getByRole('status')).toHaveText('3 results.')
  await expect(page.getByRole('region', { name: 'Results' })).toHaveAttribute(
    'aria-busy',
    'false',
  )
})

test('a search that finds nothing says so in the results and in the live region', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openEmptySearch(page)

  // Act
  await fieldOf(page, 'All of these words').fill('unicorn')

  // Assert
  await expect(page.locator('[data-search-phase]')).toHaveText('No results')
  await expect(page.getByRole('status')).toHaveText(
    'No results. Remove a filter to widen the search.',
  )
  await expect(
    page
      .getByRole('region', { name: 'Results' })
      .getByText(
        'No post matches these filters. Remove a filter above, or press Clear all.',
      ),
  ).toBeVisible()
})

test('a keyboard alone reaches the query line, clears the form, builds a search in the fields, a choice and a day, and removes a chip', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSearch(page)

  // Act
  await pressTabToControl(page)
  const firstStop = await page.evaluate(
    () => document.activeElement?.textContent,
  )
  await pressTab(page)
  await expect(lineOf(page)).toBeFocused()
  await pressTab(page)
  await expect(page.getByRole('button', { name: 'Clear all' })).toBeFocused()
  await page.keyboard.press('Enter')

  // Assert
  expect(firstStop).toBe('Try an example')
  await expect(lineOf(page)).toBeFocused()
  await expect(lineOf(page)).toHaveValue('')

  // Act
  await page.keyboard.type('lang:es')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('status')).toHaveText('5 results.')
  await pressTab(page)
  await pressTab(page)
  await expect(
    page.getByRole('button', { name: 'Remove in Spanish' }),
  ).toBeFocused()
  await page.keyboard.press('Enter')

  // Assert
  expect(await chipWords(page)).toEqual([])
  await expect(lineOf(page)).toBeFocused()

  // Act
  await pressTab(page)
  await expect(fieldOf(page, 'All of these words')).toBeFocused()
  await page.keyboard.type('design system')
  await pressTab(page)
  await pressTab(page)
  await pressTab(page)
  await pressTab(page)
  await pressTab(page)
  await expect(fieldOf(page, 'Language')).toBeFocused()
  await page.keyboard.press('E')
  await pressTab(page)
  await pressTab(page)
  await pressTab(page)
  await pressTab(page)
  await expect(fieldOf(page, 'Minimum replies')).toBeFocused()
  await page.keyboard.type('4')

  // Assert
  await expect(lineOf(page)).toHaveValue('design system lang:en min-replies:4')
  await expect(page.getByRole('status')).toHaveText('8 results.')
  expect(await postIds(page)).toEqual([
    'p03',
    'p08',
    'p13',
    'p19',
    'p22',
    'p24',
    'p26',
    'p32',
  ])
})

test('a keyboard alone reaches the date field after the counts, and a negative count typed there is refused next to it', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openEmptySearch(page)

  // Act
  await fieldOf(page, 'Minimum shares').focus()
  await page.keyboard.type('-2')
  // Tab goes from the last count into the From date. The order of a date field's parts is the browser's own, and follows
  // the language of the computer, so the day is entered whole
  await pressTab(page)
  await expect(fieldOf(page, 'From date')).toBeFocused()
  await fieldOf(page, 'From date').fill('2026-01-02')

  // Assert
  await expect(fieldOf(page, 'From date')).toHaveValue('2026-01-02')
  await expect(lineOf(page)).toHaveValue('since:2026-01-02')
  await expect(
    page
      .locator('[data-field="minShares"]')
      .getByText('A count cannot be negative. Use 0 or more.'),
  ).toBeVisible()
})

test('Enter in the query line adds no break, and writes the line in its canonical form', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openEmptySearch(page)
  await lineOf(page).fill('  design    "focus   ring"  ')

  // Act
  await lineOf(page).press('Enter')

  // Assert
  await expect(lineOf(page)).toHaveValue('design "focus ring"')
  await expect(fieldOf(page, 'This exact phrase')).toHaveValue('focus ring')
})

test('the focused field shows a white outline, and the pinned sample of focus shows the same', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openEmptySearch(page, 'reduced')
  const field = fieldOf(page, 'All of these words')

  // Act
  await pressTab(page)
  await pressTab(page)
  await field.focus()
  await pressTab(page, 'back')
  await pressTab(page)
  await expect(field).toBeFocused()
  const focused = await paintOf(field)

  // Assert
  expect(focused.outlineStyle).toBe('solid')
  expect(focused.outlineWidth).toBe('2px')
  expect(focused.outlineColor).toBe('rgb(255, 255, 255)')
  expect(await paintOf(page.locator('[data-sample="focus"]'))).toEqual(focused)
})

test('the page names all ten states under the results, each as a heading', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSearch(page)

  // Act
  const names = page
    .getByRole('region', { name: 'States' })
    .getByRole('heading', { level: 3 })

  // Assert
  await expect(names).toHaveText([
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
  await expect(
    page.getByRole('heading', { name: 'Empty results' }),
  ).toBeVisible()
})

test(
  'the pinned sample of hover looks like the real field under the mouse pointer',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    await openEmptySearch(page, 'reduced')
    const field = fieldOf(page, 'All of these words')

    // Act
    await page.mouse.move(0, 0)
    await field.hover()
    const hover = await paintOf(field)

    // Assert
    expect(await paintOf(page.locator('[data-sample="hover"]'))).toEqual(hover)
  },
)

test('the pinned samples of rest, filled and invalid look like the real field in the same state, and the five samples of the field look different from each other', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openEmptySearch(page, 'reduced')
  const field = fieldOf(page, 'All of these words')
  const sample = (id: string): Locator => page.locator(`[data-sample="${id}"]`)

  // Act
  await page.mouse.move(0, 0)
  const rest = await paintOf(field)
  await field.fill('design system')
  // A field that is filled is read without the keyboard in it, as the state key shows it
  await field.blur()
  await page.mouse.move(0, 0)
  const filled = await paintOf(field)
  await fieldOf(page, 'Minimum likes').fill('-4')
  await fieldOf(page, 'Minimum likes').blur()
  await page.mouse.move(0, 0)
  const invalid = await paintOf(fieldOf(page, 'Minimum likes'))

  // Assert
  expect(await paintOf(sample('rest'))).toEqual(rest)
  expect(await paintOf(sample('filled'))).toEqual(filled)
  expect(await paintOf(sample('invalid'))).toEqual(invalid)
  const looks = await Promise.all(
    ['rest', 'hover', 'focus', 'filled', 'invalid'].map(async (id) =>
      JSON.stringify(await paintOf(sample(id))),
    ),
  )
  expect(new Set(looks).size).toBe(5)
})

test(
  'Clear all looks different under the mouse pointer than at rest',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    await openSearch(page)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const clear = page.getByRole('button', { name: 'Clear all' })

    // Act
    await page.mouse.move(0, 0)
    const rest = await paintOf(clear)
    await clear.hover()
    const hover = await paintOf(clear)

    // Assert
    expect(rest.background).not.toBe(hover.background)
  },
)

test('the pinned samples of press and disabled look like the real Clear all button in the same state', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSearch(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const clear = page.getByRole('button', { name: 'Clear all' })
  const sample = (id: string): Locator => page.locator(`[data-sample="${id}"]`)
  const box = await clear.boundingBox()

  // Act
  await page.mouse.move(
    (box?.x ?? 0) + (box?.width ?? 0) / 2,
    (box?.y ?? 0) + (box?.height ?? 0) / 2,
  )
  await page.mouse.down()
  const press = await paintOf(clear)
  // The button is let go away from Clear all, so that no click follows and nothing is cleared
  await page.mouse.move(0, 0)
  await page.mouse.up()
  await clear.click()
  await expect(clear).toBeDisabled()
  await page.mouse.move(0, 0)
  const disabled = await paintOf(clear)

  // Assert
  expect(await paintOf(sample('press'))).toEqual(press)
  expect(await paintOf(sample('disabled'))).toEqual(disabled)
  expect(press.filter).toBe('brightness(0.82)')
})

test('the page loads the script of its own specimen and of no other specimen', async ({
  page,
}) => {
  // Arrange
  const scripts: string[] = []
  page.on('request', (request) => {
    // Only the page's scripts say which specimens it loads
    if (request.resourceType() === 'script') {
      scripts.push(new URL(request.url()).pathname)
    }
  })

  // Act
  await openSearch(page)
  const otherSpecimens = scripts.filter((path) =>
    /\/(?:Overlay|Push|Inline|Confirmation|StaticSpecimen|Columns|DropAndPaste)\.[\w-]+\.js$/u.test(
      path,
    ),
  )

  // Assert
  expect(
    scripts.some((path) => /\/FormAndQueryLine\.[\w-]+\.js$/u.test(path)),
  ).toBe(true)
  expect(otherSpecimens).toEqual([])
})

test('the form, the chips, the disclosure arrow and the loading bars change with a transition and a pulse for a reader who allows motion, and at once for one who asked for less', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.clock.install()
  await openSearch(page)
  // The page's timers stand still from here, so that the wait of the search, and with it the loading bars, lasts until
  // the test has read them in both settings, however slowly the browser answers
  await holdThePageClock(page)
  const read = async (locator: Locator, property: string): Promise<string> =>
    locator.evaluate(
      (element, name) => getComputedStyle(element).getPropertyValue(name),
      property,
    )
  const field = fieldOf(page, 'All of these words')
  const remove = page.getByRole('button', { name: 'Remove system' })
  const clear = page.getByRole('button', { name: 'Clear all' })
  await fieldOf(page, 'From this account').fill('@bo')
  const bar = page.locator('[aria-busy="true"] [aria-hidden="true"]').first()

  // Act
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const withMotion = [
    await read(field, 'transition-duration'),
    await read(remove, 'transition-duration'),
    await read(clear, 'transition-duration'),
    await read(bar, 'animation-name'),
  ]
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const withReducedMotion = [
    await read(field, 'transition-duration'),
    await read(remove, 'transition-duration'),
    await read(clear, 'transition-duration'),
    await read(bar, 'animation-name'),
  ]

  // Assert
  expect(withMotion).toEqual(['0.15s', '0.15s', '0.15s', 'pulse'])
  expect(withReducedMotion).toEqual(['0s', '0s', '0s', 'none'])
})

test('beside the form the results keep their place while the form scrolls and take the keyboard, and below that width they do neither', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSearch(page)
  const results = page.getByRole('region', { name: 'Results' })

  // Act
  const wide = await results.evaluate((element) => ({
    position: getComputedStyle(element).position,
    tabIndex: element.getAttribute('tabindex'),
  }))
  await page.setViewportSize({ width: 768, height: 1024 })
  // The specimen draws again once the window has crossed the width
  await expect(results).not.toHaveAttribute('tabindex')
  const medium = await results.evaluate((element) => ({
    position: getComputedStyle(element).position,
    tabIndex: element.getAttribute('tabindex'),
  }))

  // Assert
  expect(wide).toEqual({ position: 'sticky', tabIndex: '0' })
  expect(medium).toEqual({ position: 'static', tabIndex: null })
})

test('at 1280 px a change low in the form leaves the results in view', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSearch(page)

  // Act
  await fieldOf(page, 'To date').scrollIntoViewIfNeeded()
  await fieldOf(page, 'To date').fill('2026-06-30')

  // Assert
  await expect(
    page.getByRole('heading', { name: 'Results', exact: true }),
  ).toBeInViewport()
  await expect(page.getByRole('status')).toHaveText('2 results.')
  await expect(page.locator('[data-post-id]').first()).toBeInViewport()
})

// One test for each width the specimen has to hold at
for (const { width, height } of [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
]) {
  test(`at ${String(width)} px the page does not scroll sideways and the line, the chips, the fields, the results and the states all stay inside the screen, with a long word breaking inside its chip`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height })
    await openSearch(page)
    // A phone shows a group's fields behind its button, so each one is opened
    if (width < 768) {
      // Each closed group in turn
      for (const name of [/^Accounts/u, /^Minimum counts/u, /^Dates/u]) {
        await page.getByRole('button', { name }).click()
      }
    }
    await fieldOf(page, 'All of these words').fill(
      `${'a'.repeat(70)} design system`,
    )
    await fieldOf(page, 'Minimum likes').fill('-4')

    // Act
    const layout = await page.evaluate(() => {
      const inside = (selector: string): boolean[] =>
        Array.from(document.querySelectorAll(selector), (element) => {
          const box = element.getBoundingClientRect()
          return box.left >= 0 && box.right <= innerWidth
        })
      const main = document.querySelector('main')
      return {
        pageOverflow: document.documentElement.scrollWidth - innerWidth,
        mainOverflow: (main?.scrollWidth ?? 0) - (main?.clientWidth ?? 0),
        line: inside('textarea'),
        chips: inside('[data-chip]'),
        fields: inside('[data-field]'),
        samples: inside('[data-sample]'),
        longChip: inside('[data-chip="all:0"]'),
        fieldCount: document.querySelectorAll('[data-field]').length,
      }
    })

    // Assert
    expect(layout.pageOverflow).toBeLessThanOrEqual(0)
    expect(layout.mainOverflow).toBeLessThanOrEqual(0)
    expect(layout.line).toEqual([true])
    expect(layout.chips.every(Boolean)).toBe(true)
    expect(layout.longChip).toEqual([true])
    expect(layout.fields.every(Boolean)).toBe(true)
    expect(layout.samples.every(Boolean)).toBe(true)
    expect(layout.fieldCount).toBe(14)
  })
}

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('each group is a disclosure whose button says whether it is expanded: only the words group starts open, and a press or Enter or Space opens and closes the rest', async ({
    page,
  }) => {
    // Arrange
    await openSearch(page)
    const words = page.getByRole('button', { name: /^Words and tags/u })
    const accounts = page.getByRole('button', { name: /^Accounts/u })
    const numbers = page.getByRole('button', { name: /^Minimum counts/u })
    const dates = page.getByRole('button', { name: /^Dates/u })

    // Act
    const before = [
      await words.getAttribute('aria-expanded'),
      await accounts.getAttribute('aria-expanded'),
      await numbers.getAttribute('aria-expanded'),
      await dates.getAttribute('aria-expanded'),
    ]
    await accounts.click()
    await numbers.focus()
    await page.keyboard.press('Enter')
    await dates.focus()
    await page.keyboard.press('Space')

    // Assert
    expect(before).toEqual(['true', 'false', 'false', 'false'])
    await expect(accounts).toHaveAttribute('aria-expanded', 'true')
    await expect(numbers).toHaveAttribute('aria-expanded', 'true')
    await expect(dates).toHaveAttribute('aria-expanded', 'true')
    await expect(fieldOf(page, 'From this account')).toBeVisible()
    await expect(fieldOf(page, 'Minimum likes')).toBeVisible()
    await expect(fieldOf(page, 'To date')).toBeVisible()

    // Act
    await accounts.click()

    // Assert
    await expect(accounts).toHaveAttribute('aria-expanded', 'false')
    await expect(fieldOf(page, 'From this account')).toHaveCount(0)
    await expect(accounts).toContainText('1 applied')
  })

  test('a collapsed group holds nothing that Tab can reach, and an open one does', async ({
    page,
  }) => {
    // Arrange
    await openSearch(page)

    // Act
    const reachable = await page.evaluate(() => {
      const labelled = (name: string): boolean =>
        Array.from(document.querySelectorAll('input, select')).some(
          (field) =>
            field instanceof HTMLElement &&
            [...((field as HTMLInputElement).labels ?? [])].some(
              (label) => label.textContent === name,
            ),
        )
      return [labelled('All of these words'), labelled('From this account')]
    })

    // Assert
    expect(reachable).toEqual([true, false])
  })

  test('a problem in a group that is closed opens the group, so that the sentence stands next to the field', async ({
    page,
  }) => {
    // Arrange
    await openSearch(page)
    const numbers = page.getByRole('button', { name: /^Minimum counts/u })
    await expect(numbers).toHaveAttribute('aria-expanded', 'false')

    // Act
    await lineOf(page).fill('min-likes:-2')

    // Assert
    await expect(numbers).toHaveAttribute('aria-expanded', 'true')
    await expect(
      page
        .locator('[data-field="minLikes"]')
        .getByText('A count cannot be negative. Use 0 or more.'),
    ).toBeVisible()
  })

  test('the disclosure arrow turns with a transition for a reader who allows motion, and at once for one who asked for less', async ({
    page,
  }) => {
    // Arrange
    await openSearch(page)
    const arrow = page
      .getByRole('button', { name: /^Words and tags/u })
      .locator('svg')

    // Act
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const withMotion = await arrow.evaluate(
      (element) => getComputedStyle(element).transitionDuration,
    )
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const withReducedMotion = await arrow.evaluate(
      (element) => getComputedStyle(element).transitionDuration,
    )

    // Assert
    expect(withMotion).toBe('0.15s')
    expect(withReducedMotion).toBe('0s')
  })
})

test('no sample of the state key moves, so that the page settles for the rule that waits for every animation to finish', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSearch(page)
  await page.emulateMedia({ reducedMotion: 'no-preference' })

  // Act
  const movingSamples = await page.evaluate(() =>
    document
      .getAnimations()
      .filter(
        (animation) =>
          animation.effect instanceof KeyframeEffect &&
          animation.effect.target?.closest('[data-sample]') !== null,
      )
      .map(() => 'a sample is animated'),
  )

  // Assert
  expect(movingSamples).toEqual([])
})

test.describe('with a touch screen', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

  test('a tap opens a group, fills a field, removes a chip and clears all', async ({
    page,
  }) => {
    // Arrange
    await openSearch(page)

    // Act
    await page.getByRole('button', { name: /^Accounts/u }).tap()
    await fieldOf(page, 'To this account').tap()
    await fieldOf(page, 'To this account').fill('@bo')
    await page.getByRole('button', { name: 'Remove not modal' }).tap()

    // Assert
    await expect(lineOf(page)).toHaveValue(
      'design system "focus ring" (button OR link) from:@ana to:@bo since:2026-01-01',
    )
    expect(await chipWords(page)).toEqual([
      'design',
      'system',
      '"focus ring"',
      'button OR link',
      'from @ana',
      'to @bo',
      'since 2026-01-01',
    ])

    // Act
    await page.getByRole('button', { name: 'Clear all' }).tap()

    // Assert
    await expect(lineOf(page)).toHaveValue('')
    await expect(page.getByRole('button', { name: 'Clear all' })).toBeDisabled()
  })

  test('a tap on Try an example fills the form again, and a tap on a chip’s Remove takes its filter out', async ({
    page,
  }) => {
    // Arrange
    await openEmptySearch(page)

    // Act
    await page.getByRole('button', { name: 'Try an example' }).tap()
    await page.getByRole('button', { name: 'Remove since 2026-01-01' }).tap()

    // Assert
    await expect(lineOf(page)).toHaveValue(
      'design system "focus ring" (button OR link) -modal from:@ana',
    )
  })
})

// One test for each screen the touch rule walks: a phone, a tablet and a small laptop
for (const { width, height, isPhone } of [
  { width: 390, height: 844, isPhone: true },
  { width: 768, height: 1024, isPhone: false },
  { width: 1024, height: 768, isPhone: false },
]) {
  test.describe(`at ${String(width)} px with a touch screen`, () => {
    test.use({ hasTouch: true, isMobile: isPhone, viewport: { width, height } })

    test('every button, disclosure, chip Remove and field has a hit area of 44 by 44 px or more, with every group open, chips applied and a field refused', async ({
      page,
    }) => {
      // Arrange
      await openSearch(page)
      // A phone shows a group's fields behind its button, so each one is opened
      if (isPhone) {
        // Each closed group in turn
        for (const name of [/^Accounts/u, /^Minimum counts/u, /^Dates/u]) {
          await page.getByRole('button', { name }).tap()
        }
      }
      await fieldOf(page, 'Minimum likes').fill('-4')
      await expect(
        page
          .locator('[data-field="minLikes"]')
          .getByText('A count cannot be negative.'),
      ).toBeVisible()

      // Act
      const areas = await measureHitAreas(page.locator('html'))

      // Assert
      const targets = areas.map((area) => area.target)
      expect(
        targets.filter((target) => target.includes('Remove')),
      ).toHaveLength(7)
      expect(targets.some((target) => target.includes('Clear all'))).toBe(true)
      expect(targets.some((target) => target.includes('Try an example'))).toBe(
        true,
      )
      // A phone shows four disclosures and the fields of the open groups; a wider screen shows every field; and the
      // page ends with the link to its entry (#492)
      expect(areas).toHaveLength(isPhone ? 29 : 25)
      expect(areas.filter((area) => !area.isEnough)).toEqual([])
    })
  })
}

/**
 * Scrolls the specimen's own scroll area (the main area of its screen, which holds the results stuck beside the form)
 * to a place, and says where it stands.
 *
 * @param page - The page, with the specimen on it.
 * @param top - Where to scroll the area to, in px; nothing moves when it is `null`.
 * @returns The area's scroll, in px.
 */
async function resultsScrollerAt(
  page: Page,
  top: number | null,
): Promise<number> {
  return page
    .locator('section[aria-labelledby="results-heading"]')
    .evaluate((results, scrollTo) => {
      const scroller = results.closest('main')
      // A scroll to make, or only a read
      if (scroller !== null && scrollTo !== null) {
        scroller.scrollTop = scrollTo
      }
      return scroller?.scrollTop ?? -1
    }, top)
}

// protects=a reader who comes to the results stuck beside the form, by Shift+Tab or a press, finds the scrolled form
// where it was (#959, `property-filter--form-and-query-line`: the area went from 600 to 556 on the focus, since the
// document's scroll padding of 64px stood under the results' top inset of 20px); fails_when=Chromium or WebKit scroll the
// area to bring the stuck results out of the scroll padding; no_claim=a phone, where the results do not stick
test.describe('in a laptop window with a mouse and the keyboard', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test('a Shift+Tab and a press into the results stuck beside the scrolled form leave the form where it was', async ({
    page,
  }) => {
    // Arrange
    await openSearch(page)
    const results = page.locator('section[aria-labelledby="results-heading"]')
    const entryLink = page.locator('a.specimen-entry-link')
    await resultsScrollerAt(page, 600)
    await entryLink.evaluate((link) => {
      link.focus({ preventScroll: true })
    })
    const beforeKey = await resultsScrollerAt(page, null)

    // Act
    await page.keyboard.press('Shift+Tab')
    await expect(results).toBeFocused()
    const afterKey = await resultsScrollerAt(page, null)
    await entryLink.evaluate((link) => {
      link.focus({ preventScroll: true })
    })
    await resultsScrollerAt(page, 600)
    await results.getByRole('heading', { name: 'Results' }).click()
    await expect(results).toBeFocused()
    const afterPress = await resultsScrollerAt(page, null)

    // Assert
    expect(beforeKey).toBe(600)
    expect(afterKey).toBe(600)
    expect(afterPress).toBe(600)
  })
})
