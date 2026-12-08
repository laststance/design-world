import { expect, test } from 'vitest'

import {
  activeStatesOf,
  ariaSortOf,
  filesPhrase,
  formatDay,
  formatSize,
  initialTableState,
  matchingRecords,
  nextSort,
  orderedRecords,
  pageCountOf,
  pageRangeOf,
  pageRecordsOf,
  pageSelectionOf,
  rangeSentenceOf,
  selectionSentence,
  sortSentenceOf,
  summarySentenceOf,
  tableReducer,
} from './table-model.ts'
import type { TableAction, TableState } from './table-model.ts'

/**
 * Runs a list of actions through the reducer, one after the other.
 *
 * @param actions - What happens to the table, in order.
 * @param start - The table to start from; the first state by default.
 * @returns The table after the last action.
 */
function run(
  actions: readonly TableAction[],
  start: TableState = initialTableState(),
): TableState {
  return actions.reduce(tableReducer, start)
}

/**
 * Lists the names of the rows on the page.
 *
 * @param state - The table.
 * @returns The names, top to bottom.
 */
function namesOnPage(state: TableState): string[] {
  return pageRecordsOf(state).map((record) => record.name)
}

test('the table opens on the first page of ten files in their first order, with nothing sorted, filtered or selected', () => {
  // Arrange
  const state = initialTableState()

  // Act
  const names = namesOnPage(state)

  // Assert
  expect(names).toEqual([
    'Sales forecast',
    'Launch checklist',
    'Pricing table',
    'Onboarding guide',
    'Support playbook',
    'Monthly report',
    'Weekly update',
    'Hiring plan',
    'Brand guidelines',
    'Annual budget',
  ])
  expect(pageCountOf(state)).toBe(3)
  expect(pageRangeOf(state)).toEqual({ first: 1, last: 10, total: 30 })
  expect(activeStatesOf(state)).toEqual(['Rest'])
})

test('one press on a column header sorts it ascending, the next descending, and the third takes the sort off', () => {
  // Arrange
  const start = initialTableState()

  // Act
  const ascending = run([{ type: 'sort', column: 'size' }], start)
  const descending = run([{ type: 'sort', column: 'size' }], ascending)
  const none = run([{ type: 'sort', column: 'size' }], descending)

  // Assert
  expect(ariaSortOf(ascending, 'size')).toBe('ascending')
  expect(ariaSortOf(descending, 'size')).toBe('descending')
  expect(ariaSortOf(none, 'size')).toBe('none')
  expect(ascending.message).toBe('Sorted by Size, ascending.')
  expect(descending.message).toBe('Sorted by Size, descending.')
  expect(none.message).toBe('Sort removed. Files are in their first order.')
  expect(namesOnPage(none)).toEqual(namesOnPage(start))
})

test('sorting by size compares the numbers, so that 640 KB comes before 2400 KB, and the largest file leads the descending order', () => {
  // Arrange
  const ascending = run([{ type: 'sort', column: 'size' }])
  const descending = run([
    { type: 'sort', column: 'size' },
    { type: 'sort', column: 'size' },
  ])

  // Act
  const smallest = namesOnPage(ascending)
  const largest = namesOnPage(descending).slice(0, 5)

  // Assert
  expect(smallest.slice(0, 5)).toEqual([
    'Meeting agenda',
    'Event checklist',
    'Safety checklist',
    'Launch checklist',
    'Workshop plan',
  ])
  expect(largest).toEqual([
    'Training deck',
    'Design review',
    'User interviews',
    'Product roadmap',
    'Team handbook',
  ])
})

test('sorting by name runs over every file, not over the page on the screen: the last page of the descending order starts at the end of the alphabet', () => {
  // Arrange
  const state = run([
    { type: 'sort', column: 'name' },
    { type: 'sort', column: 'name' },
  ])

  // Act
  const firstPage = namesOnPage(state).slice(0, 5)
  const lastPage = namesOnPage(run([{ type: 'go-to-page', page: 3 }], state))

  // Assert
  expect(firstPage).toEqual([
    'Workshop plan',
    'Weekly update',
    'Vendor list',
    'User interviews',
    'Travel policy',
  ])
  expect(lastPage.slice(-2)).toEqual(['Brand guidelines', 'Annual budget'])
})

test('sorting by day orders the days in time, oldest first when ascending', () => {
  // Arrange
  const state = run([{ type: 'sort', column: 'modified' }])

  // Act
  const names = namesOnPage(state).slice(0, 5)

  // Assert
  expect(names).toEqual([
    'Team handbook',
    'Safety checklist',
    'Brand guidelines',
    'Travel policy',
    'Research summary',
  ])
})

test('files with the same status keep their first order in both directions of a sort by status', () => {
  // Arrange
  const ascending = run([{ type: 'sort', column: 'status' }])
  const descending = run([
    { type: 'sort', column: 'status' },
    { type: 'sort', column: 'status' },
  ])

  // Act
  const drafts = namesOnPage(ascending).slice(0, 5)
  const published = namesOnPage(descending).slice(0, 5)

  // Assert
  expect(drafts).toEqual([
    'Pricing table',
    'Hiring plan',
    'Interview notes',
    'Campaign brief',
    'Security audit',
  ])
  expect(published).toEqual([
    'Launch checklist',
    'Support playbook',
    'Monthly report',
    'Weekly update',
    'Brand guidelines',
  ])
})

test('pressing another column moves the sort to it, so that one header at a time is sorted', () => {
  // Arrange
  const sortedByName = run([{ type: 'sort', column: 'name' }])

  // Act
  const sortedByKind = run([{ type: 'sort', column: 'kind' }], sortedByName)

  // Assert
  expect(ariaSortOf(sortedByKind, 'name')).toBe('none')
  expect(ariaSortOf(sortedByKind, 'kind')).toBe('ascending')
  expect(sortSentenceOf(sortedByKind)).toBe('Sorted by Kind, ascending')
  expect(sortSentenceOf(initialTableState())).toBe('Not sorted')
})

test('the cycle of a header goes ascending, descending, none, and a new column starts at ascending', () => {
  // Arrange
  const ascending = { column: 'name', direction: 'ascending' } as const

  // Act
  const second = nextSort(ascending, 'name')
  const third = nextSort(second, 'name')
  const otherColumn = nextSort(second, 'size')

  // Assert
  expect(second).toEqual({ column: 'name', direction: 'descending' })
  expect(third).toBeNull()
  expect(otherColumn).toEqual({ column: 'size', direction: 'ascending' })
})

test('a sort from page 2 goes back to page 1 and says so', () => {
  // Arrange
  const onPageTwo = run([{ type: 'go-to-page', page: 2 }])

  // Act
  const sorted = run([{ type: 'sort', column: 'name' }], onPageTwo)

  // Assert
  expect(sorted.page).toBe(1)
  expect(sorted.message).toBe('Sorted by Name, ascending. Back on page 1.')
})

test('the search box keeps the files whose name or kind holds the words, whatever their case', () => {
  // Arrange
  const byName = run([{ type: 'query', query: 'PLAN' }])
  const byKind = run([{ type: 'query', query: 'slides' }])

  // Act
  const planNames = matchingRecords(byName).map((record) => record.name)
  const slideNames = matchingRecords(byKind).map((record) => record.name)

  // Assert
  expect(planNames).toEqual(['Hiring plan', 'Quarterly plan', 'Workshop plan'])
  expect(slideNames).toEqual([
    'Weekly update',
    'Design review',
    'User interviews',
    'Training deck',
    'Product roadmap',
  ])
  expect(byName.message).toBe('3 files match "PLAN".')
})

test('a status chip keeps one status, and the search box and the chip work together', () => {
  // Arrange
  const drafts = run([{ type: 'status', status: 'Draft' }])

  // Act
  const draftPlans = run([{ type: 'query', query: 'plan' }], drafts)

  // Assert
  expect(drafts.message).toBe('9 files have status Draft.')
  expect(matchingRecords(draftPlans).map((record) => record.name)).toEqual([
    'Hiring plan',
    'Quarterly plan',
  ])
  expect(draftPlans.message).toBe('2 files match "plan" with status Draft.')
})

test('a filter that matches one file says so in the singular, and one that matches none says so in words', () => {
  // Arrange
  const one = run([{ type: 'query', query: 'budget' }])
  const none = run([{ type: 'query', query: 'zzz' }])

  // Act
  const emptyStates = activeStatesOf(none)

  // Assert
  expect(one.message).toBe('1 file matches "budget".')
  expect(none.message).toBe('No files match "zzz".')
  expect(emptyStates).toEqual(['Empty'])
  expect(pageRangeOf(none)).toEqual({ first: 0, last: 0, total: 0 })
  expect(pageCountOf(none)).toBe(1)
})

test('a filter takes the table back to page 1 and counts the pages of what matches', () => {
  // Arrange
  const onPageThree = run([{ type: 'go-to-page', page: 3 }])

  // Act
  const filtered = run([{ type: 'query', query: 'plan' }], onPageThree)

  // Assert
  expect(onPageThree.page).toBe(3)
  expect(filtered.page).toBe(1)
  expect(pageCountOf(filtered)).toBe(1)
})

test('clearing the filters shows every file again, and clearing with none on changes nothing', () => {
  // Arrange
  const filtered = run([
    { type: 'query', query: 'zzz' },
    { type: 'status', status: 'Draft' },
  ])

  // Act
  const cleared = run([{ type: 'clear-filters' }], filtered)
  const unchanged = run([{ type: 'clear-filters' }], cleared)

  // Assert
  expect(cleared.query).toBe('')
  expect(cleared.status).toBeNull()
  expect(cleared.message).toBe('Showing all 30 files.')
  expect(pageRangeOf(cleared).total).toBe(30)
  expect(unchanged).toBe(cleared)
})

test('a text that is only spaces filters nothing', () => {
  // Arrange
  const spaces = run([{ type: 'query', query: '   ' }])

  // Act
  const total = matchingRecords(spaces).length

  // Assert
  expect(total).toBe(30)
  expect(spaces.message).toBe('Showing all 30 files.')
})

test('ticking a row selects it and says the count, and ticking it again deselects it', () => {
  // Arrange
  const start = initialTableState()

  // Act
  const one = run([{ type: 'toggle-row', id: 'annual-budget' }], start)
  const two = run([{ type: 'toggle-row', id: 'campaign-brief' }], one)
  const back = run([{ type: 'toggle-row', id: 'annual-budget' }], two)

  // Assert
  expect(one.message).toBe('Selected Annual budget. 1 file selected.')
  expect(two.message).toBe('Selected Campaign brief. 2 files selected.')
  expect(two.selected).toEqual(['annual-budget', 'campaign-brief'])
  expect(back.message).toBe('Deselected Annual budget. 1 file selected.')
  expect(back.selected).toEqual(['campaign-brief'])
})

test('a locked row cannot be selected, by its own box or by the header box', () => {
  // Arrange
  const start = initialTableState()

  // Act
  const byRow = run([{ type: 'toggle-row', id: 'brand-guidelines' }], start)
  const byHeader = run([{ type: 'toggle-page' }], start)

  // Assert
  expect(byRow).toBe(start)
  expect(byHeader.selected).not.toContain('brand-guidelines')
  expect(byHeader.selected).toHaveLength(9)
})

test('the header box selects the selectable rows of the page, and ticks once they all are', () => {
  // Arrange
  const start = initialTableState()

  // Act
  const selected = run([{ type: 'toggle-page' }], start)
  const deselected = run([{ type: 'toggle-page' }], selected)

  // Assert
  expect(pageSelectionOf(start)).toBe('none')
  expect(pageSelectionOf(selected)).toBe('all')
  expect(selected.message).toBe(
    'Selected 9 files on this page. 9 files selected.',
  )
  expect(pageSelectionOf(deselected)).toBe('none')
  expect(deselected.message).toBe(
    'Deselected 9 files on this page. No files selected.',
  )
})

test('the header box is indeterminate while some rows of the page are selected, and a press on it then selects them all', () => {
  // Arrange
  const some = run([{ type: 'toggle-row', id: 'annual-budget' }])

  // Act
  const all = run([{ type: 'toggle-page' }], some)

  // Assert
  expect(pageSelectionOf(some)).toBe('some')
  expect(activeStatesOf(some)).toEqual(['Selected', 'Indeterminate'])
  expect(pageSelectionOf(all)).toBe('all')
  expect(activeStatesOf(all)).toEqual(['Selected'])
})

test('the selection holds across a sort and across pages, and the header box counts the page on the screen only', () => {
  // Arrange
  const selected = run([{ type: 'toggle-page' }])

  // Act
  const sorted = run([{ type: 'sort', column: 'size' }], selected)
  const nextPage = run([{ type: 'go-to-page', page: 2 }], selected)

  // Assert
  expect(sorted.selected).toEqual(selected.selected)
  expect(nextPage.selected).toEqual(selected.selected)
  expect(pageSelectionOf(nextPage)).toBe('none')
  expect(run([{ type: 'toggle-page' }], nextPage).selected).toHaveLength(18)
})

test('a filter deselects the selected rows it hides, and the sentence counts them', () => {
  // Arrange
  const selected = run([
    { type: 'toggle-row', id: 'annual-budget' },
    { type: 'toggle-row', id: 'campaign-brief' },
    { type: 'toggle-row', id: 'hiring-plan' },
  ])

  // Act
  const filtered = run([{ type: 'query', query: 'plan' }], selected)

  // Assert
  expect(filtered.selected).toEqual(['hiring-plan'])
  expect(filtered.message).toBe(
    '3 files match "plan". 2 files selected were hidden and deselected.',
  )
})

test('clearing the selection deselects every row and says so, and says nothing new when none is selected', () => {
  // Arrange
  const selected = run([{ type: 'toggle-page' }])

  // Act
  const cleared = run([{ type: 'clear-selection' }], selected)
  const again = run([{ type: 'clear-selection' }], cleared)

  // Assert
  expect(cleared.selected).toEqual([])
  expect(cleared.message).toBe('Selection cleared.')
  expect(again).toBe(cleared)
})

test('marking the selected files as Published changes their status, clears the selection, and counts the files that changed', () => {
  // Arrange
  const selected = run([
    { type: 'toggle-row', id: 'annual-budget' },
    { type: 'toggle-row', id: 'campaign-brief' },
    { type: 'toggle-row', id: 'event-checklist' },
  ])

  // Act
  const published = run([{ type: 'publish-selected' }], selected)

  // Assert
  expect(published.message).toBe(
    'Marked 2 files as Published. Selection cleared.',
  )
  expect(published.selected).toEqual([])
  expect(
    published.records
      .filter((record) =>
        ['annual-budget', 'campaign-brief', 'event-checklist'].includes(
          record.id,
        ),
      )
      .map((record) => record.status),
  ).toEqual(['Published', 'Published', 'Published'])
})

test('marking files that are all Published already says so, and with no selection the action changes nothing', () => {
  // Arrange
  const start = initialTableState()
  const selected = run([{ type: 'toggle-row', id: 'annual-budget' }], start)

  // Act
  const published = run([{ type: 'publish-selected' }], selected)
  const nothing = run([{ type: 'publish-selected' }], start)

  // Assert
  expect(published.message).toBe(
    'The selected files were already Published. Selection cleared.',
  )
  expect(nothing).toBe(start)
})

test('marking files as Published while the Draft chip is on takes them out of the list, leaves the locked draft, and keeps the page inside the pages', () => {
  // Arrange
  const drafts = run([{ type: 'status', status: 'Draft' }])
  const selected = run([{ type: 'toggle-page' }], drafts)

  // Act
  const published = run([{ type: 'publish-selected' }], selected)

  // Assert
  expect(matchingRecords(published).map((record) => record.name)).toEqual([
    'Security audit',
  ])
  expect(pageRangeOf(published)).toEqual({ first: 1, last: 1, total: 1 })
})

test('page buttons move to a page and say which rows it shows, and a page outside the pages is pulled to the nearest one', () => {
  // Arrange
  const start = initialTableState()

  // Act
  const second = run([{ type: 'go-to-page', page: 2 }], start)
  const beyond = run([{ type: 'go-to-page', page: 9 }], start)
  const before = run([{ type: 'go-to-page', page: 0 }], second)
  const same = run([{ type: 'go-to-page', page: 2 }], second)

  // Assert
  expect(second.message).toBe('Page 2 of 3. Showing files 11 to 20 of 30.')
  expect(namesOnPage(second).slice(0, 2)).toEqual([
    'Meeting agenda',
    'Interview notes',
  ])
  expect(beyond.page).toBe(3)
  expect(before.page).toBe(1)
  expect(same).toBe(second)
})

test('a page size of 5 makes six pages, and 25 makes two, and the first row on the screen stays on the next page', () => {
  // Arrange
  const onPageTwo = run([{ type: 'go-to-page', page: 2 }])

  // Act
  const five = run([{ type: 'page-size', size: 5 }])
  const twentyFive = run([{ type: 'page-size', size: 25 }])
  const fiveFromPageTwo = run([{ type: 'page-size', size: 5 }], onPageTwo)

  // Assert
  expect(pageCountOf(five)).toBe(6)
  expect(five.message).toBe('Showing 5 files per page. Page 1 of 6.')
  expect(pageCountOf(twentyFive)).toBe(2)
  expect(pageRecordsOf(twentyFive)).toHaveLength(25)
  expect(fiveFromPageTwo.page).toBe(3)
  expect(namesOnPage(fiveFromPageTwo)[0]).toBe('Meeting agenda')
})

test('a page size the table does not offer, or the one in use, changes nothing', () => {
  // Arrange
  const start = initialTableState()

  // Act
  const odd = run([{ type: 'page-size', size: 7 }], start)
  const same = run([{ type: 'page-size', size: 10 }], start)

  // Assert
  expect(odd).toBe(start)
  expect(same).toBe(start)
})

test('a reload shows the loading state, ends ready with the first files back, and says how many it loaded', () => {
  // Arrange
  const published = run([
    { type: 'toggle-row', id: 'campaign-brief' },
    { type: 'publish-selected' },
  ])

  // Act
  const loading = run([{ type: 'reload' }], published)
  const loaded = run([{ type: 'loaded' }], loading)

  // Assert
  expect(loading.load).toBe('loading')
  expect(loading.message).toBe('Loading files.')
  expect(activeStatesOf(loading)).toEqual(['Loading'])
  expect(loaded.load).toBe('ready')
  expect(loaded.message).toBe('Loaded 30 files.')
  expect(
    loaded.records.find((record) => record.id === 'campaign-brief')?.status,
  ).toBe('Draft')
})

test('a load set to fail ends in the error state, says so once, and the next load works', () => {
  // Arrange
  const armed = run([{ type: 'toggle-fail-next' }])

  // Act
  const failed = run([{ type: 'reload' }, { type: 'loaded' }], armed)
  const retried = run([{ type: 'reload' }, { type: 'loaded' }], failed)

  // Assert
  expect(armed.message).toBe('The next load will fail.')
  expect(failed.load).toBe('error')
  expect(failed.message).toBe(
    'Could not load the files. Use Try again to load them.',
  )
  expect(failed.failNext).toBe(false)
  expect(activeStatesOf(failed)).toEqual(['Error'])
  expect(retried.load).toBe('ready')
})

test('a second reload while one is under way starts nothing, and a loaded signal with nothing loading changes nothing', () => {
  // Arrange
  const loading = run([{ type: 'reload' }])
  const ready = initialTableState()

  // Act
  const again = run([{ type: 'reload' }], loading)
  const stray = run([{ type: 'loaded' }], ready)

  // Assert
  expect(again).toBe(loading)
  expect(stray).toBe(ready)
  expect(
    run([{ type: 'toggle-fail-next' }, { type: 'toggle-fail-next' }]).message,
  ).toBe('The next load will work.')
})

test('every sorted state names its direction, so that a sorted descending table says Sorted descending', () => {
  // Arrange
  const ascending = run([{ type: 'sort', column: 'name' }])
  const descending = run([{ type: 'sort', column: 'name' }], ascending)

  // Act
  const states = [activeStatesOf(ascending), activeStatesOf(descending)]

  // Assert
  expect(states).toEqual([['Sorted ascending'], ['Sorted descending']])
  expect(orderedRecords(descending)[0]?.name).toBe('Workshop plan')
})

test('sizes and days are formatted for the table: kilobytes below a megabyte, megabytes with one decimal, days as 12 Mar 2026', () => {
  // Arrange
  const sizes = [18, 1023, 1024, 5200]
  const days = ['2026-03-12', '2026-01-05']

  // Act
  const formattedSizes = sizes.map(formatSize)
  const formattedDays = days.map(formatDay)

  // Assert
  expect(formattedSizes).toEqual(['18 KB', '1023 KB', '1.0 MB', '5.1 MB'])
  expect(formattedDays).toEqual(['12 Mar 2026', '5 Jan 2026'])
})

test('the words for a count of files take the singular for one and the plural for the rest', () => {
  // Arrange
  const counts = [0, 1, 2]

  // Act
  const phrases = counts.map(filesPhrase)
  const sentences = counts.map(selectionSentence)

  // Assert
  expect(phrases).toEqual(['0 files', '1 file', '2 files'])
  expect(sentences).toEqual([
    'No files selected.',
    '1 file selected.',
    '2 files selected.',
  ])
})

test('the line above the table counts the files and names the sort, and says so while the files load or when they failed to', () => {
  // Arrange
  const sorted = run([
    { type: 'sort', column: 'size' },
    { type: 'sort', column: 'size' },
  ])
  const filtered = run([{ type: 'query', query: 'budget' }])
  const loading = run([{ type: 'reload' }])
  const failed = run([
    { type: 'toggle-fail-next' },
    { type: 'reload' },
    { type: 'loaded' },
  ])

  // Act
  const lines = [sorted, filtered, loading, failed].map(summarySentenceOf)

  // Assert
  expect(lines).toEqual([
    '30 files · Sorted by Size, descending',
    '1 of 30 files matches · Not sorted',
    'Loading files…',
    'No files loaded',
  ])
})

test('the foot of the table says which rows the page shows, and says there are none when nothing matches or the files are not loaded', () => {
  // Arrange
  const second = run([{ type: 'go-to-page', page: 2 }])
  const nothing = run([{ type: 'query', query: 'zzz' }])
  const loading = run([{ type: 'reload' }])

  // Act
  const lines = [initialTableState(), second, nothing, loading].map(
    rangeSentenceOf,
  )

  // Assert
  expect(lines).toEqual([
    'Showing 1 to 10 of 30 files',
    'Showing 11 to 20 of 30 files',
    'No files to show',
    'No files to show',
  ])
})
