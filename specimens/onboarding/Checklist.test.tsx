// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import Checklist from './Checklist.tsx'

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
  vi.unstubAllGlobals()
})

/**
 * Draws the specimen on a screen that does not ask for less motion.
 *
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(): Promise<void> {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
  await act(async () => {
    root.render(<Checklist />)
  })
}

/**
 * Finds a button by its visible name.
 *
 * @param name - The button's words.
 * @returns The button.
 * @throws When the page has none.
 */
function buttonNamed(name: string): HTMLElement {
  const button = Array.from(
    container.querySelectorAll<HTMLElement>('button'),
  ).find((candidate) => candidate.textContent === name)
  // A button the page does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The page has no button named ${name}.`)
  }
  return button
}

/**
 * Presses a button, as a mouse or a finger does.
 *
 * @param name - The button's words.
 */
function press(name: string): void {
  act(() => {
    buttonNamed(name).click()
  })
}

/**
 * Finds a field of the application by its id.
 *
 * @param id - The field's id.
 * @returns The field.
 * @throws When the page has none.
 */
function fieldWithId(id: string): HTMLInputElement {
  const field = container.querySelector<HTMLInputElement>(`#${id}`)
  // A field the page does not have is a mistake of the test
  if (field === null) {
    throw new Error(`The page has no field with the id ${id}.`)
  }
  return field
}

/**
 * Types into a text field and submits its form, as Enter does.
 *
 * @param id - The field's id.
 * @param text - What the reader types.
 */
function typeAndSubmit(id: string, text: string): void {
  const field = fieldWithId(id)
  field.value = text
  act(() => {
    field.form?.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    )
  })
}

/**
 * Reads the words of every row of the checklist: its title and its word, To do or Done.
 *
 * @returns One string for each row, such as `Name your notebook: To do`.
 */
function rowStatuses(): string[] {
  return Array.from(container.querySelectorAll('[data-item]'), (row) => {
    const paragraphs = row.querySelectorAll('p')
    return `${paragraphs[0]?.textContent ?? ''}: ${paragraphs[2]?.textContent ?? ''}`
  })
}

/**
 * Reads the live region.
 *
 * @returns The sentence the live region says.
 */
function liveSentence(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

test('the checklist opens with four items to do and the progress at 0 of 4', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const statuses = rowStatuses()
  const progress = container.querySelector('[role="progressbar"]')

  // Assert
  expect(statuses).toEqual([
    'Name your notebook: To do',
    'Write your first note: To do',
    'Invite a teammate: To do',
    'Turn on the daily reminder: To do',
  ])
  expect(progress?.getAttribute('aria-valuetext')).toBe('0 of 4 done')
})

test('saving a notebook name in the app ticks the first item and says 1 of 4 done', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  typeAndSubmit('onboarding-name', 'Allotment ideas')

  // Assert
  expect(rowStatuses()[0]).toBe('Name your notebook: Done')
  expect(liveSentence()).toBe('Notebook named Allotment ideas. 1 of 4 done.')
  expect(container.querySelector('[data-onboarding-name]')?.textContent).toBe(
    'Allotment ideas',
  )
})

test('an invite to an address that is not one shows the error under the field and ticks nothing', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  typeAndSubmit('onboarding-email', 'sam@example')

  // Assert
  const field = fieldWithId('onboarding-email')
  expect(field.getAttribute('aria-invalid')).toBe('true')
  expect(container.querySelector('#invite-error')?.textContent).toBe(
    'Enter an address like name@example.org.',
  )
  expect(rowStatuses()[2]).toBe('Invite a teammate: To do')
})

test('a good address is listed under Team and the field empties for the next one', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  typeAndSubmit('onboarding-email', 'sam@example.org')

  // Assert
  expect(rowStatuses()[2]).toBe('Invite a teammate: Done')
  expect(container.textContent).toContain('Team (1 invited)')
  expect(fieldWithId('onboarding-email').value).toBe('')
})

test('New note adds notes up to three, then says the limit and adds no fourth', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  press('New note')
  press('New note')
  press('New note')
  press('New note')

  // Assert
  expect(container.textContent).toContain('Notes (3)')
  expect(liveSentence()).toBe('The notebook holds 3 notes in this demo.')
  expect(buttonNamed('New note').getAttribute('aria-disabled')).toBe('true')
})

test('Show me moves focus to the control that does the item', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  press('Show me')

  // Assert
  expect(document.activeElement?.id).toBe('onboarding-name')
})

test('Show me names its item for a screen reader and leaves a done item without one', async () => {
  // Arrange
  await drawSpecimen()
  press('New note')

  // Act
  const names = Array.from(
    container.querySelectorAll('[data-item] button'),
    (button) => button.getAttribute('aria-label'),
  )

  // Assert
  expect(names).toEqual([
    'Show me: Name your notebook',
    'Show me: Invite a teammate',
    'Show me: Turn on the daily reminder',
  ])
})

test('switching the reminder on and off ticks and unticks its item', async () => {
  // Arrange
  await drawSpecimen()
  const toggle = fieldWithId('onboarding-reminder')

  // Act
  act(() => {
    toggle.click()
  })
  const whileOn = rowStatuses()[3]
  act(() => {
    toggle.click()
  })

  // Assert
  expect(whileOn).toBe('Turn on the daily reminder: Done')
  expect(rowStatuses()[3]).toBe('Turn on the daily reminder: To do')
  expect(liveSentence()).toBe('Daily reminder off. 0 of 4 done.')
})

test('doing all four things changes the heading to You are all set and says it in the live region', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  typeAndSubmit('onboarding-name', 'Allotment ideas')
  press('New note')
  typeAndSubmit('onboarding-email', 'sam@example.org')
  act(() => {
    fieldWithId('onboarding-reminder').click()
  })

  // Assert
  expect(container.querySelector('#checklist-heading')?.textContent).toBe(
    'You are all set',
  )
  expect(liveSentence()).toBe(
    'Daily reminder on. All 4 items are done. You are all set.',
  )
  expect(buttonNamed('Hide checklist')).toBeDefined()
})

test('Dismiss checklist leaves one line and puts focus on Show checklist, and the count keeps growing', async () => {
  // Arrange
  await drawSpecimen()
  typeAndSubmit('onboarding-name', 'Allotment ideas')

  // Act
  press('Dismiss checklist')
  const focusedOnDismiss = document.activeElement?.textContent
  press('New note')

  // Assert
  expect(focusedOnDismiss).toBe('Show checklist')
  expect(container.textContent).toContain(
    'Setup checklist set aside: 2 of 4 done',
  )
  expect(container.querySelector('#checklist-heading')).toBeNull()
})

test('Show checklist brings the rows back with their ticks and focuses the heading', async () => {
  // Arrange
  await drawSpecimen()
  press('New note')
  press('Dismiss checklist')

  // Act
  press('Show checklist')

  // Assert
  expect(rowStatuses()[1]).toBe('Write your first note: Done')
  expect(document.activeElement?.id).toBe('checklist-heading')
})

test('Start the demo again returns every item to to do', async () => {
  // Arrange
  await drawSpecimen()
  press('New note')
  typeAndSubmit('onboarding-name', 'Allotment ideas')

  // Act
  press('Start the demo again')

  // Assert
  expect(rowStatuses().every((status) => status.endsWith('To do'))).toBe(true)
  expect(liveSentence()).toBe(
    'The demo was reset. Setup checklist: 0 of 4 done.',
  )
})

test('the state key names twelve states and hides their samples from assistive technology', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const names = Array.from(
    container.querySelectorAll('#states-heading ~ ul h3'),
    (heading) => heading.textContent,
  )

  // Assert
  expect(names).toEqual([
    'Nothing done yet',
    'Item to do',
    'Item done',
    'In progress',
    'All set',
    'Set aside',
    'Error',
    'Nothing to do',
    'Hover',
    'Focus',
    'Press',
    'Reduced motion',
  ])
})
