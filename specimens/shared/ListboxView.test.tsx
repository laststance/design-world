// @vitest-environment happy-dom
import { act, useState } from 'react'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import { initialListboxState } from './listbox-model.ts'
import type { ListboxMode, ListboxOption } from './listbox-model.ts'
import { ListboxView } from './ListboxView.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

/** Four options in two groups; Dune is off. */
const OPTIONS: readonly ListboxOption[] = [
  { id: 'ash', label: 'Ash', group: 'Trees' },
  { id: 'birch', label: 'Birch', group: 'Trees' },
  { id: 'cedar', label: 'Cedar', group: 'Trees' },
  { id: 'dune', label: 'Dune', group: 'Ground', isDisabled: true },
]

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

/** What {@link Harness} draws. */
interface HarnessProps {
  /** How the list takes a choice. */
  readonly mode: ListboxMode
}

/**
 * A listbox with the state a parent would keep, so that a test sees what a reader sees.
 *
 * @param props - The mode.
 * @returns The listbox.
 */
function Harness({ mode }: HarnessProps): ReactElement {
  const [state, setState] = useState(initialListboxState('ash', ['ash']))
  return (
    <ListboxView
      groupClassName=""
      groupLabelClassName=""
      label="Pick"
      listClassName=""
      mode={mode}
      onStateChange={setState}
      optionClassName=""
      options={OPTIONS}
      renderOption={(option) => option.label}
      state={state}
    />
  )
}

/**
 * Draws the harness and waits until it is on the page.
 *
 * @param mode - How the list takes a choice.
 */
async function draw(mode: ListboxMode): Promise<void> {
  await act(async () => {
    root.render(<Harness mode={mode} />)
  })
}

/**
 * Finds the option with some words.
 *
 * @param label - The option's words.
 * @returns The option's element.
 * @throws When the list has no such option.
 */
function option(label: string): HTMLElement {
  const found = Array.from(container.querySelectorAll('[role="option"]')).find(
    (candidate) => candidate.textContent === label,
  )
  // A test only asks for an option that the list has
  if (!(found instanceof HTMLElement)) {
    throw new Error(`The list has no option "${label}".`)
  }
  return found
}

/**
 * Presses a key on an option the way a keyboard does.
 *
 * @param target - The option that has the focus.
 * @param key - The key's name.
 * @param modifiers - The modifiers that are held.
 */
async function press(
  target: HTMLElement,
  key: string,
  modifiers: { shiftKey?: boolean; ctrlKey?: boolean } = {},
): Promise<void> {
  await act(async () => {
    target.dispatchEvent(
      new KeyboardEvent('keydown', {
        key,
        bubbles: true,
        cancelable: true,
        ...modifiers,
      }),
    )
  })
}

/**
 * Lists the words of the options that say aria-selected true.
 *
 * @returns The chosen options' words, in order.
 */
function chosen(): string[] {
  return Array.from(
    container.querySelectorAll('[role="option"][aria-selected="true"]'),
  ).map((element) => element.textContent)
}

test('the listbox has a name, one Tab stop on the focused option, and says aria-selected on every option', async () => {
  // Arrange
  await draw('single')

  // Act
  const list = container.querySelector('[role="listbox"]')
  const tabStops = Array.from(
    container.querySelectorAll('[role="option"]'),
  ).filter((element) => element.getAttribute('tabindex') === '0')

  // Assert
  expect(list?.getAttribute('aria-label')).toBe('Pick')
  expect(list?.hasAttribute('aria-multiselectable')).toBe(false)
  expect(tabStops.map((element) => element.textContent)).toEqual(['Ash'])
  expect(
    Array.from(container.querySelectorAll('[role="option"]')).map((element) =>
      element.getAttribute('aria-selected'),
    ),
  ).toEqual(['true', 'false', 'false', 'false'])
})

test('options are drawn inside groups that are named by their headings', async () => {
  // Arrange
  await draw('single')

  // Act
  const groups = Array.from(container.querySelectorAll('[role="group"]')).map(
    (group) => {
      const headingId = group.getAttribute('aria-labelledby') ?? ''
      return container.querySelector(`[id="${headingId}"]`)?.textContent
    },
  )

  // Assert
  expect(groups).toEqual(['Trees', 'Ground'])
})

test('a disabled option says aria-disabled', async () => {
  // Arrange
  await draw('single')

  // Act
  const dune = option('Dune')

  // Assert
  expect(dune.getAttribute('aria-disabled')).toBe('true')
})

test('the Down arrow moves the focus and the Tab stop to the next option without choosing it, where Space chooses', async () => {
  // Arrange
  await draw('single')

  // Act
  await press(option('Ash'), 'ArrowDown')

  // Assert
  expect(option('Birch').getAttribute('tabindex')).toBe('0')
  expect(option('Ash').getAttribute('tabindex')).toBe('-1')
  expect(chosen()).toEqual(['Ash'])
})

test('the Down arrow in a list where the focus chooses chooses the option it lands on', async () => {
  // Arrange
  await draw('follows-focus')

  // Act
  await press(option('Ash'), 'ArrowDown')

  // Assert
  expect(chosen()).toEqual(['Birch'])
})

test('Space on the focused option flips it in a list of several choices and keeps the others', async () => {
  // Arrange
  await draw('multiple')
  await press(option('Ash'), 'ArrowDown')

  // Act
  await press(option('Birch'), ' ')

  // Assert
  expect(
    container
      .querySelector('[role="listbox"]')
      ?.getAttribute('aria-multiselectable'),
  ).toBe('true')
  expect(chosen()).toEqual(['Ash', 'Birch'])
})

test('a press on an option chooses it in a list of one choice', async () => {
  // Arrange
  await draw('single')

  // Act
  await act(async () => {
    option('Cedar').click()
  })

  // Assert
  expect(chosen()).toEqual(['Cedar'])
})

test('a press with Shift held chooses the range from the last choice in a list of several', async () => {
  // Arrange
  await draw('multiple')

  // Act
  await act(async () => {
    option('Cedar').dispatchEvent(
      new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        shiftKey: true,
      }),
    )
  })

  // Assert
  expect(chosen()).toEqual(['Ash', 'Birch', 'Cedar'])
})

test('a typed letter moves the focus to the option that starts with it', async () => {
  // Arrange
  await draw('single')

  // Act
  await press(option('Ash'), 'c')

  // Assert
  expect(option('Cedar').getAttribute('tabindex')).toBe('0')
})

test('a typed letter that no option starts with leaves the focus where it was', async () => {
  // Arrange
  await draw('single')

  // Act
  await press(option('Ash'), 'z')

  // Assert
  expect(option('Ash').getAttribute('tabindex')).toBe('0')
})

test('Tab is left to the browser so that it leaves the list', async () => {
  // Arrange
  await draw('single')
  const tab = new KeyboardEvent('keydown', {
    key: 'Tab',
    bubbles: true,
    cancelable: true,
  })

  // Act
  await act(async () => {
    option('Ash').dispatchEvent(tab)
  })

  // Assert
  expect(tab.defaultPrevented).toBe(false)
})
