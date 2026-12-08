// @vitest-environment happy-dom
import { act } from 'react'
import type { ComponentType } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import IconRing from './IconRing.tsx'
import LeadingChip from './LeadingChip.tsx'
import NotchIsland from './NotchIsland.tsx'
import OverflowFold from './OverflowFold.tsx'
import StopPill from './StopPill.tsx'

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

/** The five layouts, each with the name its test reports. */
const LAYOUTS: readonly (readonly [string, ComponentType])[] = [
  ['notch island', NotchIsland],
  ['stop pill', StopPill],
  ['icon ring', IconRing],
  ['overflow', OverflowFold],
  ['leading chip', LeadingChip],
]

/**
 * Draws a layout on the page.
 *
 * @param Layout - The layout's component.
 * @returns Nothing: the layout is in `container`.
 */
function draw(Layout: ComponentType): void {
  act(() => {
    root.render(<Layout />)
  })
}

/**
 * Finds the live screen with the menu bar along its top, which the pictures of the state key (drawn from the same parts)
 * are not part of.
 *
 * @returns The screen.
 */
function liveScreen(): Element {
  const screen = container.querySelector(
    'section[aria-label="A screen with a menu bar along its top"]',
  )
  // A page with no screen is a mistake in the test
  if (screen === null) {
    throw new Error('No screen')
  }
  return screen
}

/**
 * Finds a button of the live bar by a part of its accessible name.
 *
 * @param part - Words the button's `aria-label` holds.
 * @returns The button.
 */
function buttonLabelled(part: string): HTMLButtonElement {
  const found = Array.from(liveScreen().querySelectorAll('button')).find(
    (button) => button.getAttribute('aria-label')?.includes(part),
  )
  // A name that matches no button is a mistake in the test
  if (found === undefined) {
    throw new Error(`No button labelled ${part}`)
  }
  return found
}

/**
 * Presses a button.
 *
 * @param button - The button to press.
 * @returns Nothing.
 */
function press(button: HTMLButtonElement): void {
  act(() => {
    button.click()
  })
}

/**
 * Reads the status line that says the macro's phase in words.
 *
 * @returns The line's text.
 */
function stateLine(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

// Each layout gets the same test
for (const [name, Layout] of LAYOUTS) {
  test(`says "Stopped" after the stop of the ${name} layout is pressed, and "Idle" after the stop is cleared`, () => {
    // Arrange
    draw(Layout)

    // Act
    press(buttonLabelled('Stop the macro'))
    const afterStop = stateLine()
    // The button that clears the stop is named "Clear the stop" or, where it shows words, "Clear stop" and more
    press(buttonLabelled('Clear'))

    // Assert
    expect(afterStop).toBe('Macro state: Stopped')
    expect(stateLine()).toBe('Macro state: Idle')
  })
}

test('lists the open panels when a panel button of the stop pill layout is pressed twice', () => {
  // Arrange
  draw(StopPill)

  // Act
  press(buttonLabelled('Steps panel'))
  press(buttonLabelled('Log panel'))
  const open = container.textContent
  press(buttonLabelled('Steps panel'))

  // Assert
  expect(open).toContain('Open panels: Steps, Log')
  expect(container.textContent).toContain('Open panels: Log')
})

test('opens the island panel on a press and closes it on Escape, with the focus back on the capsule button', () => {
  // Arrange
  draw(NotchIsland)
  const trigger = buttonLabelled('Open the controls')
  const panel = container.querySelector('#island-panel')

  // Act
  const wasClosedAtFirst = panel?.hasAttribute('data-closed')
  press(trigger)
  const wasOpen = panel?.hasAttribute('data-closed') === false
  act(() => {
    trigger.focus()
    trigger.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    )
  })

  // Assert
  expect(wasClosedAtFirst).toBe(true)
  expect(wasOpen).toBe(true)
  // The panel stays in the page, marked closed, so that it can fade out
  expect(container.querySelector('#island-panel')).toBe(panel)
  expect(panel?.hasAttribute('data-closed')).toBe(true)
  expect(document.activeElement).toBe(trigger)
})

test('fans the panel buttons out of the fold on a press, and says which panels are open on the fold itself', () => {
  // Arrange
  draw(OverflowFold)
  const fold = buttonLabelled('More controls')

  // Act
  press(fold)
  press(buttonLabelled('Log panel'))

  // Assert
  expect(
    container.querySelector('#fold-panels')?.hasAttribute('data-closed'),
  ).toBe(false)
  expect(buttonLabelled('More controls').getAttribute('aria-label')).toBe(
    'More controls. Open panels: log.',
  )
})

test('answers the question of a waiting macro with the Answer button of the bar, and the button leaves once it is answered', () => {
  // Arrange
  draw(LeadingChip)
  const waiting = Array.from(
    container.querySelectorAll<HTMLInputElement>('input[type="radio"]'),
  ).find((input) => input.parentElement?.textContent === 'Waiting for you')

  // Act
  act(() => {
    waiting?.click()
  })
  const answer = Array.from(liveScreen().querySelectorAll('button')).find(
    (button) => button.textContent === 'Answer',
  )
  act(() => {
    answer?.click()
  })

  // Assert
  expect(answer).toBeDefined()
  expect(stateLine()).toBe('Macro state: Playing')
  expect(
    Array.from(liveScreen().querySelectorAll('button')).some(
      (button) => button.textContent === 'Answer',
    ),
  ).toBe(false)
})

test('names the ring "Waiting for you" and lets it answer once the macro waits', () => {
  // Arrange
  draw(IconRing)
  const waiting = Array.from(
    container.querySelectorAll<HTMLInputElement>('input[type="radio"]'),
  ).find((input) => input.parentElement?.textContent === 'Waiting for you')

  // Act
  act(() => {
    waiting?.click()
  })
  press(buttonLabelled('Waiting for you'))

  // Assert
  expect(stateLine()).toBe('Macro state: Playing')
})

test('keeps one ring box from playing to waiting, so that its ground can fade, and shows only the layers of the new phase', () => {
  // Arrange
  draw(IconRing)
  const ring = liveScreen().querySelector('[data-fade-stack]')
  const waiting = Array.from(
    container.querySelectorAll<HTMLInputElement>('input[type="radio"]'),
  ).find((input) => input.parentElement?.textContent === 'Waiting for you')
  const shownLayers = (): string[] =>
    Array.from(
      liveScreen().querySelectorAll('[data-fade-stack] > [data-shown]'),
    ).map((layer) => layer.getAttribute('data-fade-layer') ?? '')

  // Act
  const beforeLayers = shownLayers()
  act(() => {
    waiting?.click()
  })

  // Assert
  expect(beforeLayers).toEqual(['arc', 'stop'])
  expect(liveScreen().querySelector('[data-fade-stack]')).toBe(ring)
  expect(shownLayers()).toEqual(['pause'])
})

test('keeps the stop pill one box through every phase, so that its ground and line fade into the next ones', () => {
  // Arrange
  draw(StopPill)
  const pill = liveScreen().querySelector('[data-fade-stack]')?.parentElement

  // Act
  press(buttonLabelled('Playing. Stop the macro'))
  const afterStop =
    liveScreen().querySelector('[data-fade-stack]')?.parentElement
  press(buttonLabelled('Clear stop'))

  // Assert
  expect(afterStop).toBe(pill)
  expect(liveScreen().querySelector('[data-fade-stack]')?.parentElement).toBe(
    pill,
  )
  expect(
    liveScreen().querySelector('[data-fade-stack] > [data-shown]')?.textContent,
  ).toBe('Idle')
})

test('keeps the island panel open when the press of a mouse follows the hover that opened it, and closes it on the next press', () => {
  // Arrange
  draw(NotchIsland)
  const trigger = buttonLabelled('Open the controls')
  const panel = container.querySelector('#island-panel')

  // Act
  act(() => {
    trigger.dispatchEvent(
      new PointerEvent('pointerover', {
        bubbles: true,
        pointerType: 'mouse',
      }),
    )
  })
  const afterHover = panel?.hasAttribute('data-closed')
  press(trigger)
  const afterFirstPress = panel?.hasAttribute('data-closed')
  press(trigger)

  // Assert
  expect(afterHover).toBe(false)
  expect(afterFirstPress).toBe(false)
  expect(panel?.hasAttribute('data-closed')).toBe(true)
})

/**
 * Finds every state of the key under the desk: the list items of the section named "States".
 *
 * @returns The key's items, in the order the page names them.
 */
function keyItems(): Element[] {
  return Array.from(
    container.querySelectorAll(
      'section[aria-labelledby="states-heading"] > ul > li',
    ),
  )
}

/**
 * Reads the name of a state of the key.
 *
 * @param item - One item of the key.
 * @returns The state's name, which stands in the item's heading.
 */
function stateNameOf(item: Element): string {
  return item.querySelector('h3')?.textContent ?? ''
}

/** What each layout's key names, in order, and the states of it that a mark holds on (a hover, a focus or an open popup). */
const KEYS: readonly (readonly [
  layout: string,
  Layout: ComponentType,
  names: readonly string[],
  heldNames: readonly string[],
])[] = [
  [
    'icon ring',
    IconRing,
    ['Playing', 'Words open', 'Waiting for you', 'Stopped', 'Idle'],
    ['Words open'],
  ],
  [
    'leading chip',
    LeadingChip,
    [
      'Playing',
      'Waiting for you',
      'Stopped',
      'Idle',
      'Hover and focus',
      'Same width',
    ],
    ['Hover and focus'],
  ],
  [
    'notch island',
    NotchIsland,
    ['Playing', 'Waiting for you', 'Stopped', 'Idle', 'Hover and focus'],
    ['Hover and focus'],
  ],
  [
    'overflow fold',
    OverflowFold,
    ['Folded', 'Fanned out', 'Playing', 'Waiting for you', 'Stopped', 'Idle'],
    ['Fanned out'],
  ],
  [
    'stop pill',
    StopPill,
    [
      'Playing',
      'Hover and focus',
      'Waiting for you',
      'Stopped',
      'Idle',
      'Same width',
    ],
    ['Hover and focus'],
  ],
]

// Each layout gets the same key tests
for (const [name, Layout, names, heldNames] of KEYS) {
  test(`names exactly the states of the ${name} layout in its key, each over a picture of the layout's own controls that Tab and a press never reach`, () => {
    // Arrange
    draw(Layout)

    // Act
    const items = keyItems()

    // Assert
    expect(items.map(stateNameOf)).toEqual(names)
    // Each state of the key has a sample that is a picture of the layout's own controls
    for (const item of items) {
      const sample = item.children[0]
      expect(sample?.getAttribute('aria-hidden')).toBe('true')
      expect(sample?.hasAttribute('inert')).toBe(true)
      expect(sample?.querySelectorAll('button').length).toBeGreaterThan(0)
    }
  })

  test(`holds on only the states of the ${name} key that a hover, the keyboard or an open popup makes, by a mark and never by the pointer`, () => {
    // Arrange
    draw(Layout)

    // Act
    const held = keyItems()
      .filter((item) => item.querySelector('[data-held]') !== null)
      .map(stateNameOf)

    // Assert
    expect(held).toEqual(heldNames)
  })

  test(`draws no id and no animation that never ends in the samples of the ${name} key, and the live bar keeps its own`, () => {
    // Arrange
    draw(Layout)
    const key = container.querySelector(
      'section[aria-labelledby="states-heading"]',
    )

    // Act
    const idsInSamples = Array.from(key?.querySelectorAll('[id]') ?? []).filter(
      (element) => element.id !== 'states-heading',
    )
    const endlessInSamples = key?.querySelectorAll('[class*="animate-"]')

    // Assert
    expect(idsInSamples).toEqual([])
    expect(endlessInSamples?.length).toBe(0)
  })
}

test('draws the island panel open in the key sample that holds the island open, and closed in every other sample', () => {
  // Arrange
  draw(NotchIsland)

  // Act
  const openIn = keyItems()
    .filter(
      (item) =>
        item
          .querySelector('[aria-label="Macro controls"]')
          ?.hasAttribute('data-closed') === false,
    )
    .map(stateNameOf)

  // Assert
  expect(openIn).toEqual(['Hover and focus'])
})

test('draws the fan of the panel buttons open in the key sample that holds it open, and closed in every other sample', () => {
  // Arrange
  draw(OverflowFold)

  // Act
  const openIn = keyItems()
    .filter(
      (item) =>
        item
          .querySelector('[aria-label="Panels"]')
          ?.hasAttribute('data-closed') === false,
    )
    .map(stateNameOf)

  // Assert
  expect(openIn).toEqual(['Fanned out'])
})

test("keeps the pill of the fanned-out fold sample at rest, since the hold that the key puts on the fan is the fan's own", () => {
  // Arrange
  draw(OverflowFold)

  // Act
  const fanned = keyItems().find((item) => stateNameOf(item) === 'Fanned out')

  // Assert
  expect(fanned?.querySelectorAll('[data-held]').length).toBe(1)
  expect(fanned?.querySelector('.group[data-held]')).toBeNull()
})

test('marks the two panels of the fold sample that is folded with a dot each, so that the key shows what the dots mean', () => {
  // Arrange
  draw(OverflowFold)

  // Act
  const folded = keyItems().find((item) => stateNameOf(item) === 'Folded')

  // Assert
  expect(folded?.querySelectorAll('.rounded-full.size-1\\.5').length).toBe(2)
})

/** The layouts' headings, which are the titles of their variants' tabs. */
const HEADINGS: readonly (readonly [ComponentType, string])[] = [
  [IconRing, 'Icon ring'],
  [LeadingChip, 'Leading chip'],
  [NotchIsland, 'Notch island'],
  [OverflowFold, 'Overflow fold'],
  [StopPill, 'Stop pill'],
]

// Each layout's heading is the title of its tab
for (const [Layout, title] of HEADINGS) {
  test(`heads the ${title} specimen with the title of its variant's tab`, () => {
    // Arrange
    draw(Layout)

    // Act
    const heading = container.querySelector('h1')?.textContent

    // Assert
    expect(heading).toBe(title)
  })
}

/**
 * Presses a button with the keyboard's Enter, which a browser delivers as a click on the focused button: the button takes
 * the focus first and the press does not move it.
 *
 * @param button - The button to press.
 */
function pressByKeyboard(button: HTMLButtonElement): void {
  button.focus()
  press(button)
}

/**
 * Names the element that has the focus.
 *
 * @returns The accessible name of the element that has the focus, or its tag (`body` when the focus has fallen to the page).
 */
function nameOfFocus(): string {
  const focused = document.activeElement
  return focused?.getAttribute('aria-label') ?? focused?.localName ?? 'nothing'
}

/** The layouts that have a stop, each with the name of the control that stops it while it plays and the name it has idle. */
const STOPS: readonly (readonly [
  layout: string,
  Layout: ComponentType,
  stopName: string,
  clearName: string,
  idleName: string,
])[] = [
  [
    'stop pill',
    StopPill,
    'Playing. Stop the macro',
    'Clear stop. Take the macro back to idle',
    'Idle. Nothing to stop',
  ],
  [
    'icon ring',
    IconRing,
    'Playing. Stop the macro',
    'Clear the stop',
    'Idle. Nothing to stop',
  ],
  [
    'overflow fold',
    OverflowFold,
    'Playing. Stop the macro',
    'Clear stop. Take the macro back to idle',
    'Idle. Nothing to stop',
  ],
  [
    'leading chip',
    LeadingChip,
    'Stop the macro',
    'Clear the stop',
    'Nothing to stop',
  ],
  [
    'notch island',
    NotchIsland,
    'Stop the macro',
    'Clear the stop',
    'Nothing to stop',
  ],
]

// Each layout that has a stop keeps the keyboard on it from the first press of Stop to Idle
for (const [layout, Layout, stopName, clearName, idleName] of STOPS) {
  test(`keeps the focus on the stop of the ${layout} layout when the keyboard takes the macro from Playing to Stopped to Idle, where the stop is dimmed and does nothing`, () => {
    // Arrange
    draw(Layout)
    const stop = buttonLabelled(stopName)

    // Act
    pressByKeyboard(stop)
    const afterStop = buttonLabelled(clearName)
    pressByKeyboard(afterStop)
    const afterClear = buttonLabelled(idleName)
    pressByKeyboard(afterClear)

    // Assert
    expect(stateLine()).toBe('Macro state: Idle')
    expect(afterStop).toBe(stop)
    expect(afterClear).toBe(stop)
    expect(document.activeElement).toBe(stop)
    expect(stop.getAttribute('aria-disabled')).toBe('true')
    expect(stop.hasAttribute('disabled')).toBe(false)
    expect(stateLine()).toBe('Macro state: Idle')
  })
}

test('keeps the focus on the island panel stop button when the keyboard takes the macro from Playing to Stopped to Idle, with one button that says Stop, Clear stop and Stop again', () => {
  // Arrange
  draw(NotchIsland)
  const panel = container.querySelector('#island-panel')
  const panelStop = (): HTMLButtonElement | null | undefined =>
    Array.from(panel?.querySelectorAll('button') ?? []).find((button) =>
      /stop/iu.test(button.textContent),
    )
  const stop = panelStop()

  // Act
  stop?.focus()
  act(() => {
    stop?.click()
  })
  const wordsStopped = panelStop()?.textContent
  act(() => {
    stop?.click()
  })

  // Assert
  expect(wordsStopped).toBe('Clear stop')
  expect(panelStop()).toBe(stop)
  expect(document.activeElement).toBe(stop)
  expect(stop?.getAttribute('aria-disabled')).toBe('true')
  expect(stop?.getAttribute('aria-label')).toBe('Stop. Nothing is running')
})

/** The layouts with an Answer button, and the name of the control that takes the focus when the answer takes the button away. */
const ANSWERS: readonly (readonly [
  layout: string,
  Layout: ComponentType,
  focusName: string,
])[] = [
  ['leading chip', LeadingChip, 'Stop the macro'],
  ['overflow fold', OverflowFold, 'Playing. Stop the macro'],
]

// Each layout with an Answer button hands the focus on when the answer takes the button away
for (const [layout, Layout, focusName] of ANSWERS) {
  test(`hands the focus of the ${layout} layout to the stop when the keyboard presses Answer and the button goes`, () => {
    // Arrange
    draw(Layout)
    const waiting = Array.from(
      container.querySelectorAll<HTMLInputElement>('input[type="radio"]'),
    ).find((input) => input.parentElement?.textContent === 'Waiting for you')
    act(() => {
      waiting?.click()
    })
    const answer = Array.from(liveScreen().querySelectorAll('button')).find(
      (button) => button.textContent === 'Answer',
    )

    // Act
    answer?.focus()
    act(() => {
      answer?.click()
    })

    // Assert
    expect(answer?.isConnected).toBe(false)
    expect(nameOfFocus()).toBe(focusName)
  })
}

test('hands the focus of the island panel to its stop button when the keyboard presses Answer and the button goes', () => {
  // Arrange
  draw(NotchIsland)
  const waiting = Array.from(
    container.querySelectorAll<HTMLInputElement>('input[type="radio"]'),
  ).find((input) => input.parentElement?.textContent === 'Waiting for you')
  act(() => {
    waiting?.click()
  })
  const answer = Array.from(
    container.querySelectorAll<HTMLButtonElement>('#island-panel button'),
  ).find((button) => button.textContent === 'Answer')

  // Act
  answer?.focus()
  act(() => {
    answer?.click()
  })

  // Assert
  expect(answer?.isConnected).toBe(false)
  expect(document.activeElement?.textContent).toBe('Stop')
  expect(document.activeElement?.closest('#island-panel')).not.toBeNull()
})

/**
 * Finds the region of the screen that a panel is drawn in.
 *
 * @param panel - The panel's name, "Steps", "Log" or "Settings".
 * @returns The region named "<panel> panel" inside the live screen.
 */
function panelRegion(panel: string): Element | null {
  return liveScreen().querySelector(`section[aria-label="${panel} panel"]`)
}

/**
 * Finds the button of the live bar that toggles a panel, whether it is a round icon named "<panel> panel" or a labelled
 * button that says "<panel>".
 *
 * @param panel - The panel's name.
 * @returns The toggle button.
 */
function toggleOf(panel: string): HTMLButtonElement {
  const found = Array.from(
    liveScreen().querySelectorAll<HTMLButtonElement>('button[aria-pressed]'),
  ).find(
    (button) =>
      button.getAttribute('aria-label') === `${panel} panel` ||
      button.textContent === panel,
  )
  // A panel with no toggle is a mistake in the test
  if (found === undefined) {
    throw new Error(`No toggle for ${panel}`)
  }
  return found
}

// Each layout draws the panels its buttons open
for (const [name, Layout] of LAYOUTS) {
  test(`draws the Steps panel in the screen of the ${name} layout when its button is pressed, and takes it away when it is pressed again`, () => {
    // Arrange
    draw(Layout)
    const closedAtFirst = panelRegion('Steps')?.hasAttribute('data-closed')

    // Act
    press(toggleOf('Steps'))
    const regionWhenOpen = panelRegion('Steps')
    const wasOpen = regionWhenOpen?.hasAttribute('data-closed') === false
    const wordsWhenOpen = regionWhenOpen?.textContent
    press(toggleOf('Steps'))

    // Assert
    expect(closedAtFirst).toBe(true)
    expect(wasOpen).toBe(true)
    expect(wordsWhenOpen).toBe(
      'Steps2. Open the folder3. Rename invoices4. Sort into folders',
    )
    expect(panelRegion('Steps')?.hasAttribute('data-closed')).toBe(true)
  })
}

test('closes the panel that was opened last on Escape, and says so in the line of open panels', () => {
  // Arrange
  draw(StopPill)
  press(buttonLabelled('Steps panel'))
  press(buttonLabelled('Log panel'))
  const opened = container.textContent

  // Act
  act(() => {
    buttonLabelled('Log panel').dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    )
  })

  // Assert
  expect(opened).toContain('Open panels: Steps, Log')
  expect(container.textContent).toContain('Open panels: Steps')
  expect(container.textContent).not.toContain('Open panels: Steps, Log')
  expect(panelRegion('Log')?.hasAttribute('data-closed')).toBe(true)
  expect(panelRegion('Steps')?.hasAttribute('data-closed')).toBe(false)
})

test('marks an open panel as an overlay of the specimen, so that Escape in the stage closes it and leaves the specimen only when none is open', () => {
  // Arrange
  draw(StopPill)

  // Act
  press(buttonLabelled('Settings panel'))

  // Assert
  expect(
    liveScreen().querySelectorAll('[data-specimen-overlay][data-open]').length,
  ).toBe(1)
  expect(panelRegion('Settings')?.hasAttribute('data-open')).toBe(true)
})

test('closes the island on the first Escape and the panel it was opened for on the second, with the focus on the capsule between them', () => {
  // Arrange
  draw(NotchIsland)
  const trigger = buttonLabelled('Open the controls')
  press(trigger)
  const steps = toggleOf('Steps')
  press(steps)
  const escape = (target: HTMLElement): void => {
    act(() => {
      target.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
      )
    })
  }

  // Act
  escape(steps)
  const afterFirst = {
    island: container
      .querySelector('#island-panel')
      ?.hasAttribute('data-closed'),
    panel: panelRegion('Steps')?.hasAttribute('data-closed'),
  }
  escape(trigger)

  // Assert
  expect(afterFirst).toEqual({ island: true, panel: false })
  expect(panelRegion('Steps')?.hasAttribute('data-closed')).toBe(true)
})

test('closes an open island or overflow fan on a pointer press outside it, and on Escape even when focus stays on the document body', () => {
  // Arrange
  draw(NotchIsland)
  const islandTrigger = buttonLabelled('Open the controls')
  press(islandTrigger)

  // Act
  act(() => {
    document.body.dispatchEvent(
      new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }),
    )
  })
  const islandClosedAfterOutsideTap = container
    .querySelector('#island-panel')
    ?.hasAttribute('data-closed')

  press(islandTrigger)
  act(() => {
    document.body.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    )
  })
  const islandClosedAfterBodyEscape = container
    .querySelector('#island-panel')
    ?.hasAttribute('data-closed')
  const focusReturnedToIsland = document.activeElement === islandTrigger

  draw(OverflowFold)
  const foldTrigger = buttonLabelled('More controls')
  press(foldTrigger)
  act(() => {
    document.body.dispatchEvent(
      new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }),
    )
  })
  const foldClosedAfterOutsideTap = container
    .querySelector('#fold-panels')
    ?.hasAttribute('data-closed')

  press(foldTrigger)
  act(() => {
    document.body.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    )
  })
  const foldClosedAfterBodyEscape = container
    .querySelector('#fold-panels')
    ?.hasAttribute('data-closed')

  // Assert
  expect(islandClosedAfterOutsideTap).toBe(true)
  expect(islandClosedAfterBodyEscape).toBe(true)
  expect(focusReturnedToIsland).toBe(true)
  expect(foldClosedAfterOutsideTap).toBe(true)
  expect(foldClosedAfterBodyEscape).toBe(true)
})
