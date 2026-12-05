// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import RuleEditor from './RuleEditor.tsx'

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
})

/**
 * Draws the editor and waits until it is on the page.
 *
 * @returns Nothing: the editor is in `container`.
 */
async function drawEditor(): Promise<void> {
  await act(async () => {
    root.render(<RuleEditor />)
  })
}

/**
 * Finds a control by its accessible name.
 *
 * @param name - The control's `aria-label`.
 * @returns The control.
 * @throws When no control has the name.
 */
function controlNamed(name: string): HTMLElement {
  const control = container.querySelector<HTMLElement>(`[aria-label="${name}"]`)
  // A name the editor does not have is a mistake of the test
  if (control === null) {
    throw new Error(`The editor has no control named ${name}.`)
  }
  return control
}

/**
 * Finds a button of the editor by the words on it.
 *
 * @param text - The words.
 * @returns The button.
 * @throws When no button has the words.
 */
function buttonWithText(text: string): HTMLElement {
  const button = Array.from(
    container.querySelectorAll<HTMLElement>('button'),
  ).find((candidate) => candidate.textContent.trim() === text)
  // Words the editor does not show are a mistake of the test
  if (button === undefined) {
    throw new Error(`The editor has no button that says ${text}.`)
  }
  return button
}

/**
 * Presses a button the way a click does.
 *
 * @param button - The button.
 */
async function press(button: HTMLElement): Promise<void> {
  await act(async () => {
    button.click()
  })
}

/**
 * Opens a pop-up with the keyboard and chooses an item of its list by its words.
 *
 * @param popUpName - The accessible name of the pop-up button.
 * @param itemText - The words of the item to choose.
 * @throws When the list has no item with the words.
 */
async function choose(popUpName: string, itemText: string): Promise<void> {
  const trigger = controlNamed(popUpName)
  trigger.focus()
  await act(async () => {
    trigger.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'ArrowDown',
        bubbles: true,
        cancelable: true,
      }),
    )
  })
  const item = Array.from(
    document.querySelectorAll<HTMLElement>('[role="option"]'),
  ).find((candidate) => candidate.textContent.trim() === itemText)
  // An item the list does not hold is a mistake of the test
  if (item === undefined) {
    throw new Error(`The list of ${popUpName} has no item ${itemText}.`)
  }
  await act(async () => {
    item.click()
  })
}

/**
 * Types into a field the way a keyboard does, through the browser's own setter so that React sees the change.
 *
 * @param field - The input.
 * @param text - What the field holds after the typing.
 */
async function typeInto(field: HTMLElement, text: string): Promise<void> {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set
  await act(async () => {
    setter?.call(field, text)
    field.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

/**
 * Reads the ids of the rows on the page, top to bottom.
 *
 * @returns The ids.
 */
function rowIds(): (string | undefined)[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>('[data-condition-id]'),
    (row) => row.dataset.conditionId,
  )
}

/**
 * Reads the sentence the live region says.
 *
 * @returns The text of the status.
 */
function statusText(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

/**
 * Reads how many files the results say match.
 *
 * @returns The count text, such as "7 of 14".
 */
function resultCount(): string {
  return container.querySelector('[data-result-count]')?.textContent ?? ''
}

/**
 * Reads the sentence the rules are written as.
 *
 * @returns The sentence.
 */
function sentenceText(): string {
  return container.querySelector('[data-rule-sentence]')?.textContent ?? ''
}

test('the editor opens on the nested example: four rows, two groups and seven matching files', async () => {
  // Arrange
  await drawEditor()

  // Act

  // Assert
  expect(rowIds()).toEqual(['r1', 'r2', 'r3', 'r4'])
  expect(container.querySelectorAll('[data-group-id]')).toHaveLength(2)
  expect(resultCount()).toBe('7 of 14')
  expect(container.querySelector('[data-rule-phase]')?.textContent).toBe(
    'Nested group',
  )
})

test('the stage finds where the reader’s work starts: the criterion of the first rule, or the Add button of an empty list', async () => {
  // Arrange
  await drawEditor()

  // Act
  const withRules = Array.from(
    container.querySelectorAll('[data-specimen-start]'),
    (element) => element.getAttribute('aria-label') ?? element.textContent,
  )
  await press(buttonWithText('No rules'))
  const empty = Array.from(
    container.querySelectorAll('[data-specimen-start]'),
    (element) => element.getAttribute('aria-label') ?? element.textContent,
  )

  // Assert
  expect(withRules).toEqual(['Criterion of rule 1'])
  expect(empty).toEqual(['Add a rule'])
})

test('every control of a row is named after the row, and the groups name their own', async () => {
  // Arrange
  await drawEditor()

  // Act
  const names = Array.from(
    container.querySelectorAll('[data-condition-id="r3"] [aria-label]'),
    (control) => control.getAttribute('aria-label'),
  )

  // Assert
  expect(names).toEqual([
    'Criterion of rule 3',
    'Operator of rule 3',
    'Value of rule 3',
    'Remove rule 3',
    'Add a rule below rule 3',
    'Add a group below rule 3',
  ])
  expect(controlNamed('Match of the rule').textContent).toContain('all')
  expect(controlNamed('Match of group 1').textContent).toContain('any')
})

test('the plus of a row adds a Name row under it, focuses its criterion and says which rule was added', async () => {
  // Arrange
  await drawEditor()

  // Act
  await press(controlNamed('Add a rule below rule 1'))

  // Assert
  expect(rowIds()).toEqual(['r1', 'r100', 'r2', 'r3', 'r4'])
  expect(document.activeElement).toBe(controlNamed('Criterion of rule 2'))
  expect(statusText()).toBe('Rule 2 added. 7 of 14 files match.')
  expect(
    container.querySelector('[data-condition-id="r100"]')?.textContent,
  ).toContain('No value yet, so this rule filters nothing.')
})

test('the plus of a group adds a row at the end of that group', async () => {
  // Arrange
  await drawEditor()

  // Act
  await press(controlNamed('Add a rule to group 1'))

  // Assert
  expect(rowIds()).toEqual(['r1', 'r2', 'r3', 'r4', 'r100'])
  expect(document.activeElement).toBe(controlNamed('Criterion of rule 5'))
  expect(statusText()).toBe('Rule 5 added. 7 of 14 files match.')
})

test('the group button of a row adds a group of one row under it and focuses that row', async () => {
  // Arrange
  await drawEditor()

  // Act
  await press(controlNamed('Add a group below rule 1'))

  // Assert
  expect(rowIds()).toEqual(['r1', 'r101', 'r2', 'r3', 'r4'])
  expect(container.querySelectorAll('[data-group-id]')).toHaveLength(3)
  expect(document.activeElement).toBe(controlNamed('Criterion of rule 2'))
  expect(statusText()).toBe('Group 1 added with rule 2. 7 of 14 files match.')
})

test('removing a row takes it out, puts focus on the remove button of the row that took its place and says which rule went', async () => {
  // Arrange
  await drawEditor()

  // Act
  await press(controlNamed('Remove rule 1'))

  // Assert
  expect(rowIds()).toEqual(['r2', 'r3', 'r4'])
  expect(document.activeElement).toBe(controlNamed('Remove rule 1'))
  expect(statusText()).toBe('Rule 1 removed. 7 of 14 files match.')
})

test('removing the row above a group puts focus on the remove button of the group that took its place', async () => {
  // Arrange
  await drawEditor()

  // Act
  await press(controlNamed('Remove rule 2'))

  // Assert
  expect(rowIds()).toEqual(['r1', 'r3', 'r4'])
  expect(document.activeElement).toBe(controlNamed('Remove group 1'))
  expect(statusText()).toBe('Rule 2 removed. 7 of 14 files match.')
})

test('removing a group takes its rows with it', async () => {
  // Arrange
  await drawEditor()

  // Act
  await press(controlNamed('Remove group 1'))

  // Assert
  expect(rowIds()).toEqual(['r1', 'r2'])
  expect(statusText()).toBe('Group 1 removed. 8 of 14 files match.')
})

test('removing the only row shows the empty list with an Add button that has the focus, and the button adds a row again', async () => {
  // Arrange
  await drawEditor()
  await press(buttonWithText('One rule'))

  // Act
  await press(controlNamed('Remove rule 1'))
  const emptyText = container.querySelector('[data-empty-rules]')?.textContent
  const addButton = buttonWithText('Add a rule')
  const focusedOnAdd = document.activeElement === addButton
  await press(addButton)

  // Assert
  expect(emptyText).toContain('No rules yet, so every file is shown.')
  expect(focusedOnAdd).toBe(true)
  expect(rowIds()).toEqual(['r100'])
  expect(document.activeElement).toBe(controlNamed('Criterion of rule 1'))
  expect(container.querySelector('[data-rule-phase]')?.textContent).toBe(
    'One rule',
  )
})

test('choosing all, any or none in the Match pop-up of a group changes the results at once', async () => {
  // Arrange
  await drawEditor()

  // Act
  await choose('Match of the rule', 'any')

  // Assert
  expect(controlNamed('Match of the rule').textContent).toContain('any')
  expect(resultCount()).toBe('13 of 14')
  expect(statusText()).toBe('The rule now matches any. 13 of 14 files match.')
  expect(sentenceText()).toContain('match any of the following')
})

test('choosing an operator changes the sentence and the files that match', async () => {
  // Arrange
  await drawEditor()
  await press(buttonWithText('One rule'))

  // Act
  await choose('Operator of rule 1', 'begins with')

  // Assert
  expect(sentenceText()).toBe(
    'Show files that match all of the following: Name begins with “report”.',
  )
  expect(resultCount()).toBe('1 of 14')
})

test('choosing another criterion gives the row its own operators and a pop-up of options as its value', async () => {
  // Arrange
  await drawEditor()
  await press(buttonWithText('One rule'))

  // Act
  await choose('Criterion of rule 1', 'Status')

  // Assert
  expect(controlNamed('Criterion of rule 1').textContent).toContain('Status')
  expect(controlNamed('Operator of rule 1').textContent).toContain('is')
  expect(controlNamed('Value of rule 1').textContent).toContain('Draft')
  expect(resultCount()).toBe('5 of 14')
})

test('choosing a size criterion gives the row a number field with its unit', async () => {
  // Arrange
  await drawEditor()
  await press(buttonWithText('One rule'))
  await choose('Criterion of rule 1', 'Size')

  // Act
  await typeInto(controlNamed('Value of rule 1 in KB'), '100')

  // Assert
  expect(resultCount()).toBe('9 of 14')
  expect(sentenceText()).toContain('Size is greater than 100 KB')
  expect(
    container.querySelector('[data-condition-id="r1"]')?.textContent,
  ).toContain('KB')
})

test('typing words into a Name row filters the files and rewrites the sentence', async () => {
  // Arrange
  await drawEditor()
  await press(buttonWithText('No rules'))
  await press(buttonWithText('Add a rule'))

  // Act
  await typeInto(controlNamed('Value of rule 1'), 'sheet')

  // Assert
  expect(resultCount()).toBe('2 of 14')
  expect(statusText()).toBe('2 of 14 files match.')
  expect(sentenceText()).toBe(
    'Show files that match all of the following: Name contains “sheet”.',
  )
})

test('a negative size says why in words, marks the field invalid, points the field to the sentence and leaves the row out', async () => {
  // Arrange
  await drawEditor()
  await press(buttonWithText('One rule'))
  await choose('Criterion of rule 1', 'Size')

  // Act
  await typeInto(controlNamed('Value of rule 1 in KB'), '-5')
  const field = controlNamed('Value of rule 1 in KB')
  const noteId = field.getAttribute('aria-describedby') ?? ''

  // Assert
  expect(field.getAttribute('aria-invalid')).toBe('true')
  expect(document.getElementById(noteId)?.textContent).toBe(
    'Size must be a whole number from 0 to 1,000,000 KB.',
  )
  expect(container.querySelector('[data-rule-phase]')?.textContent).toBe(
    'Invalid value',
  )
  expect(resultCount()).toBe('14 of 14')
  expect(sentenceText()).toContain(
    '1 row is left out until its value is usable.',
  )
})

test('an empty value says the row filters nothing yet, and a usable one takes the sentence away', async () => {
  // Arrange
  await drawEditor()
  await press(buttonWithText('One rule'))
  await typeInto(controlNamed('Value of rule 1'), '')

  // Act
  const hint = container.querySelector(
    '[data-condition-id="r1"] p',
  )?.textContent
  await typeInto(controlNamed('Value of rule 1'), 'outline')

  // Assert
  expect(hint).toBe('No value yet, so this rule filters nothing.')
  expect(container.querySelector('[data-condition-id="r1"] p')).toBeNull()
})

test('the Start from buttons load each example and say its name', async () => {
  // Arrange
  await drawEditor()

  // Act
  const phases: string[] = []
  const messages: string[] = []
  // Each button of the Start from row is pressed in turn
  for (const label of [
    'No rules',
    'One rule',
    'Several rules',
    'Nested group',
    'Value that fails',
    'No file matches',
    'Locked rule',
  ]) {
    await press(buttonWithText(label))
    phases.push(container.querySelector('[data-rule-phase]')?.textContent ?? '')
    messages.push(statusText())
  }

  // Assert
  expect(phases).toEqual([
    'No rules',
    'One rule',
    'Several rules',
    'Nested group',
    'Invalid value',
    'No match',
    'Several rules',
  ])
  expect(messages).toEqual([
    'No rules loaded. 14 of 14 files match.',
    'One rule loaded. 3 of 14 files match.',
    'Several rules loaded. 3 of 14 files match.',
    'Nested group loaded. 7 of 14 files match.',
    'Value that fails loaded. 2 of 14 files match.',
    'No file matches loaded. 0 of 14 files match.',
    'Locked rule loaded. 2 of 14 files match.',
  ])
})

test('a rule no file passes says so in words in the results', async () => {
  // Arrange
  await drawEditor()

  // Act
  await press(buttonWithText('No file matches'))

  // Assert
  expect(resultCount()).toBe('0 of 14')
  expect(container.querySelector('[data-no-results]')?.textContent).toBe(
    'No file matches these rules. Remove a rule or change a value to see files again.',
  )
  expect(container.querySelector('[data-file-id]')).toBeNull()
})

test('a locked row has every control disabled except the two add buttons, and says Locked in words', async () => {
  // Arrange
  await drawEditor()

  // Act
  await press(buttonWithText('Locked rule'))
  const row = container.querySelector('[data-condition-id="r1"]')

  // Assert
  expect(row?.getAttribute('data-locked')).toBe('')
  expect(
    controlNamed('Criterion of rule 1').hasAttribute('data-disabled'),
  ).toBe(true)
  expect(controlNamed('Operator of rule 1').hasAttribute('data-disabled')).toBe(
    true,
  )
  expect(controlNamed('Value of rule 1').hasAttribute('data-disabled')).toBe(
    true,
  )
  expect(controlNamed('Remove rule 1').hasAttribute('disabled')).toBe(true)
  expect(controlNamed('Add a rule below rule 1').hasAttribute('disabled')).toBe(
    false,
  )
  expect(row?.textContent).toContain(
    'Locked: the folder sets this rule, so it cannot be changed or removed.',
  )
})

test('pressing a locked row’s remove button changes nothing', async () => {
  // Arrange
  await drawEditor()
  await press(buttonWithText('Locked rule'))

  // Act
  await press(controlNamed('Remove rule 1'))

  // Assert
  expect(rowIds()).toEqual(['r1', 'r2'])
})

test('at ten rows every add button is dimmed but still focusable, and pressing one says the rule is full', async () => {
  // Arrange
  await drawEditor()
  await press(buttonWithText('Several rules'))
  // Seven more rows bring the three of the example to ten
  for (let added = 0; added < 7; added += 1) {
    await press(controlNamed('Add a rule to the rule'))
  }

  // Act
  const addButton = controlNamed('Add a rule to the rule')
  await press(addButton)

  // Assert
  expect(rowIds()).toHaveLength(10)
  expect(addButton.getAttribute('aria-disabled')).toBe('true')
  expect(addButton.hasAttribute('disabled')).toBe(false)
  expect(
    controlNamed('Add a rule below rule 1').getAttribute('aria-disabled'),
  ).toBe('true')
  expect(
    controlNamed('Add a group below rule 1').getAttribute('aria-disabled'),
  ).toBe('true')
  expect(container.textContent).toContain('10 of 10 rules used.')
  expect(statusText()).toBe(
    'The rule is full: it holds at most 10 rows. Remove one to add another.',
  )
})

test('pressing the dimmed group button of a row in a full rule leaves the rows as they were and says why', async () => {
  // Arrange
  await drawEditor()
  await press(buttonWithText('Several rules'))
  // Seven more rows bring the three of the example to ten
  for (let added = 0; added < 7; added += 1) {
    await press(controlNamed('Add a rule to the rule'))
  }

  // Act
  await press(controlNamed('Add a group below rule 1'))

  // Assert
  expect(rowIds()).toHaveLength(10)
  expect(container.querySelectorAll('[data-group-id]')).toHaveLength(1)
  expect(statusText()).toBe(
    'The rule is full: it holds at most 10 rows. Remove one to add another.',
  )
})

test('a group cannot stand deeper than two levels: the group button of a row in a group inside a group is dimmed', async () => {
  // Arrange
  await drawEditor()

  // Act
  await press(controlNamed('Add a group below rule 3'))

  // Assert
  expect(
    controlNamed('Add a group below rule 3').getAttribute('aria-disabled'),
  ).toBe('false')
  expect(
    controlNamed('Add a group below rule 4').getAttribute('aria-disabled'),
  ).toBe('true')
  expect(
    controlNamed('Add a rule below rule 4').getAttribute('aria-disabled'),
  ).toBe('false')
})

test('the key under the editor names its thirteen states as headings', async () => {
  // Arrange
  await drawEditor()

  // Act
  const names = Array.from(
    container.querySelectorAll('h3'),
    (heading) => heading.textContent,
  )

  // Assert
  expect(names).toEqual([
    'No rules',
    'One rule',
    'Several rules',
    'Nested group',
    'Empty value',
    'Invalid value',
    'No match',
    'Locked row',
    'Rule full',
    'Pop-up open',
    'Hover',
    'Focus',
    'Press',
  ])
})

test('the samples of the key are pictures: hidden from assistive technology and with nothing that takes focus', async () => {
  // Arrange
  await drawEditor()

  // Act
  const samples = Array.from(
    container.querySelectorAll('section[aria-labelledby="states-heading"] li'),
    (item) => item.firstElementChild,
  )

  // Assert
  expect(samples).toHaveLength(13)
  expect(
    samples.every((sample) => sample?.getAttribute('aria-hidden') === 'true'),
  ).toBe(true)
  expect(
    samples.every(
      (sample) =>
        sample?.querySelector('button, a, input, select, [tabindex]') === null,
    ),
  ).toBe(true)
})
