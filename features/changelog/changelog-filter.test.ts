// @vitest-environment happy-dom
import { afterEach, expect, test } from 'vitest'

import { installChangelogFilter, matchesFilter } from './changelog-filter.ts'

/**
 * The changelog page as `Changelog.astro` writes it, with two versions: v1 added Card grid to Layout and Toast to
 * Components, the Baseline added Drawer and Modal to Components. The filter's controls stand hidden, as in the build.
 */
const PAGE = `
<div data-changelog>
  <div data-changelog-filters hidden>
    <button type="button" aria-pressed="true" data-changelog-area="">All areas</button>
    <button type="button" aria-pressed="false" data-changelog-area="components">Components</button>
    <button type="button" aria-pressed="false" data-changelog-area="layout">Layout</button>
    <input type="search" data-changelog-query />
    <button type="button" data-changelog-clear hidden>Clear filters</button>
    <p role="status" data-changelog-status></p>
  </div>
  <ol>
    <li data-changelog-version data-version="v1">
      <details>
        <summary>Entries and names added</summary>
        <section data-changelog-area-group>
          <ul>
            <li data-changelog-name data-area="components" data-name="toast">Toast</li>
          </ul>
        </section>
        <section data-changelog-area-group>
          <ul>
            <li data-changelog-name data-area="layout" data-name="card grid">Card grid</li>
          </ul>
        </section>
      </details>
    </li>
    <li data-changelog-version data-version="baseline">
      <details>
        <summary>Entries and names added</summary>
        <section data-changelog-area-group>
          <ul>
            <li data-changelog-name data-area="components" data-name="drawer">Drawer</li>
            <li data-changelog-name data-area="components" data-name="modal">Modal</li>
          </ul>
        </section>
      </details>
    </li>
  </ol>
  <p data-changelog-none hidden>No version added a name that matches.</p>
</div>`

/** Removes what a test installed, so that the next test starts on a page with no listener of an earlier one. */
let uninstall: () => void = () => undefined

afterEach(() => {
  uninstall()
  document.body.innerHTML = ''
})

/**
 * Types words into the filter's field the way a reader does: the value changes, then an input event bubbles.
 *
 * @param words - What the reader types.
 */
function type(words: string): void {
  const field = document.querySelector<HTMLInputElement>(
    '[data-changelog-query]',
  )
  // A page without the field would make every test of typing meaningless
  if (field === null) {
    throw new Error('The page has no field.')
  }
  field.value = words
  field.dispatchEvent(new Event('input', { bubbles: true }))
}

/**
 * Presses a control of the page.
 *
 * @param selector - The control's selector.
 */
function press(selector: string): void {
  const control = document.querySelector<HTMLElement>(selector)
  // A page without the control would make a press meaningless
  if (control === null) {
    throw new Error(`The page has no ${selector}.`)
  }
  control.click()
}

/**
 * Reads the versions the page shows, by their `data-version`.
 *
 * @returns The versions that are not hidden, in the page's order.
 */
function shownVersions(): (string | undefined)[] {
  return [...document.querySelectorAll<HTMLElement>('[data-changelog-version]')]
    .filter((version) => !version.hidden)
    .map((version) => version.dataset.version)
}

/**
 * Reads the names the page shows.
 *
 * @returns The names that are not hidden, in the page's order.
 */
function shownNames(): (string | null)[] {
  return [...document.querySelectorAll<HTMLElement>('[data-changelog-name]')]
    .filter((name) => !name.hidden)
    .map((name) => name.textContent)
}

test('matches a name that is in the area asked for and holds the words typed, in any letter case and with spaces round them, and every name for an empty filter', () => {
  // Arrange
  const drawer = { area: 'components', text: 'drawer' }

  // Act
  const results = [
    matchesFilter(drawer, { area: '', query: '' }),
    matchesFilter(drawer, { area: 'components', query: 'DRA' }),
    matchesFilter(drawer, { area: 'layout', query: '' }),
    matchesFilter(drawer, { area: '', query: 'modal' }),
    matchesFilter(drawer, { area: '', query: '  dra ' }),
  ]

  // Assert
  expect(results).toEqual([true, true, false, false, true])
})

test('shows the filter’s controls once the script runs, so that a page without the script has no control that does nothing', () => {
  // Arrange
  document.body.innerHTML = PAGE
  const controls = document.querySelector<HTMLElement>(
    '[data-changelog-filters]',
  )
  const hiddenBefore = controls?.hidden

  // Act
  uninstall = installChangelogFilter(window)

  // Assert
  expect(hiddenBefore).toBe(true)
  expect(controls?.hidden).toBe(false)
})

test('shows the controls of a page that arrives by a swap of the client router, on its page load', () => {
  // Arrange
  uninstall = installChangelogFilter(window)
  document.body.innerHTML = PAGE

  // Act
  document.dispatchEvent(new Event('astro:page-load'))

  // Assert
  expect(
    document.querySelector<HTMLElement>('[data-changelog-filters]')?.hidden,
  ).toBe(false)
})

test('pressing an area shows only the versions that added a name to it, only those names, and presses that area’s button alone', () => {
  // Arrange
  document.body.innerHTML = PAGE
  uninstall = installChangelogFilter(window)

  // Act
  press('[data-changelog-area="layout"]')

  // Assert
  expect(shownVersions()).toEqual(['v1'])
  expect(shownNames()).toEqual(['Card grid'])
  expect(
    [...document.querySelectorAll('[data-changelog-area]')].map((button) =>
      button.getAttribute('aria-pressed'),
    ),
  ).toEqual(['false', 'false', 'true'])
  expect(document.querySelector('[data-changelog-status]')?.textContent).toBe(
    'Showing 1 name in 1 version.',
  )
  expect(
    document.querySelector<HTMLElement>('[data-changelog-clear]')?.hidden,
  ).toBe(false)
})

test('opens the names of the versions a filter shows, and hides the area groups left with no name', () => {
  // Arrange
  document.body.innerHTML = PAGE
  uninstall = installChangelogFilter(window)

  // Act
  press('[data-changelog-area="components"]')

  // Assert
  const opened = [...document.querySelectorAll('details')].map(
    (details) => details.open,
  )
  const groupsHidden = [
    ...document.querySelectorAll<HTMLElement>('[data-changelog-area-group]'),
  ].map((group) => group.hidden)
  expect(opened).toEqual([true, true])
  expect(groupsHidden).toEqual([false, true, false])
})

test('typing the words of a name shows the names that hold them in any letter case and the versions that have one', () => {
  // Arrange
  document.body.innerHTML = PAGE
  uninstall = installChangelogFilter(window)

  // Act
  type('MOD')

  // Assert
  expect(shownVersions()).toEqual(['baseline'])
  expect(shownNames()).toEqual(['Modal'])
  expect(document.querySelector('[data-changelog-status]')?.textContent).toBe(
    'Showing 1 name in 1 version.',
  )
})

test('says that no version matches, and shows no version, when no name holds the words typed', () => {
  // Arrange
  document.body.innerHTML = PAGE
  uninstall = installChangelogFilter(window)

  // Act
  type('zzz')

  // Assert
  expect(shownVersions()).toEqual([])
  expect(
    document.querySelector<HTMLElement>('[data-changelog-none]')?.hidden,
  ).toBe(false)
  expect(document.querySelector('[data-changelog-status]')?.textContent).toBe(
    'Showing 0 names in 0 versions.',
  )
})

test('combines an area with typed words: both must hold for a name to show', () => {
  // Arrange
  document.body.innerHTML = PAGE
  uninstall = installChangelogFilter(window)

  // Act
  press('[data-changelog-area="components"]')
  type('toast')

  // Assert
  expect(shownNames()).toEqual(['Toast'])
  expect(shownVersions()).toEqual(['v1'])
})

test('"Clear filters" shows every version and name again, presses "All areas", empties the field and closes the names the filter opened', () => {
  // Arrange
  document.body.innerHTML = PAGE
  uninstall = installChangelogFilter(window)
  press('[data-changelog-area="layout"]')
  type('card')

  // Act
  press('[data-changelog-clear]')

  // Assert
  expect(shownVersions()).toEqual(['v1', 'baseline'])
  expect(shownNames()).toEqual(['Toast', 'Card grid', 'Drawer', 'Modal'])
  expect(
    document
      .querySelector('[data-changelog-area=""]')
      ?.getAttribute('aria-pressed'),
  ).toBe('true')
  expect(
    document.querySelector<HTMLInputElement>('[data-changelog-query]')?.value,
  ).toBe('')
  expect([...document.querySelectorAll('details')].map((d) => d.open)).toEqual([
    false,
    false,
  ])
  expect(document.querySelector('[data-changelog-status]')?.textContent).toBe(
    '',
  )
  expect(
    document.querySelector<HTMLElement>('[data-changelog-clear]')?.hidden,
  ).toBe(true)
})

test('leaves a version the reader opened by hand open when the filter is cleared', () => {
  // Arrange
  document.body.innerHTML = PAGE
  uninstall = installChangelogFilter(window)
  const baselineNames = document.querySelectorAll('details')[1]
  // The fixture has two versions, each with its names
  if (baselineNames === undefined) {
    throw new Error('The page has no second version.')
  }
  baselineNames.open = true
  press('[data-changelog-area="components"]')

  // Act
  press('[data-changelog-clear]')

  // Assert
  expect([...document.querySelectorAll('details')].map((d) => d.open)).toEqual([
    false,
    true,
  ])
})

test('answers nothing once the listeners are removed', () => {
  // Arrange
  document.body.innerHTML = PAGE
  const remove = installChangelogFilter(window)
  remove()

  // Act
  press('[data-changelog-area="layout"]')

  // Assert
  expect(shownVersions()).toEqual(['v1', 'baseline'])
})

test('ignores a press and a typing outside the changelog page’s list and filter', () => {
  // Arrange
  document.body.innerHTML = `${PAGE}<button type="button" id="elsewhere">Elsewhere</button><input id="field" />`
  uninstall = installChangelogFilter(window)

  // Act
  press('#elsewhere')
  document
    .querySelector('#field')
    ?.dispatchEvent(new Event('input', { bubbles: true }))

  // Assert
  expect(shownVersions()).toEqual(['v1', 'baseline'])
  expect(document.querySelector('[data-changelog-status]')?.textContent).toBe(
    '',
  )
})
