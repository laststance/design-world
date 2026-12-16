// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, test } from 'vitest'

import { staticSpecimen } from './StaticSpecimen.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

afterEach(() => {
  document.body.replaceChildren()
})

test('puts the markup of an .html specimen on the page as it is written, in one block of its own', async () => {
  // Arrange
  const Dot = staticSpecimen('<span class="dot"></span><b>Name</b>')
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)

  // Act
  await act(async () => {
    root.render(<Dot initialState="open" />)
  })

  // Assert
  expect(container.innerHTML).toBe(
    '<div class="static-specimen"><span class="dot"></span><b>Name</b></div>',
  )
  act(() => {
    root.unmount()
  })
})

test('keeps the style block of an .html specimen in its block, with the rules as they are written', async () => {
  // Arrange
  const Dot = staticSpecimen(
    '<span class="dot"></span><style>.dot { width: 8px; height: 8px; }</style>',
  )
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)

  // Act
  await act(async () => {
    root.render(<Dot initialState="open" />)
  })

  // Assert
  expect(container.querySelector('.static-specimen > style')?.textContent).toBe(
    '.dot { width: 8px; height: 8px; }',
  )
  expect(container.querySelector('.static-specimen > span.dot')).not.toBeNull()
  act(() => {
    root.unmount()
  })
})

test('shows the same markup whether the specimen starts open or closed, since a fragment has no state', async () => {
  // Arrange
  const Dot = staticSpecimen('<span class="dot"></span>')
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)

  // Act
  await act(async () => {
    root.render(<Dot initialState="open" />)
  })
  const whenOpen = container.innerHTML
  await act(async () => {
    root.render(<Dot initialState="closed" />)
  })

  // Assert
  expect(whenOpen).toBe(
    '<div class="static-specimen"><span class="dot"></span></div>',
  )
  expect(container.innerHTML).toBe(whenOpen)
  act(() => {
    root.unmount()
  })
})

/** Two removable tags, each cross a check box at no opacity inside its label, whose press hides its tag. */
const TWO_TAGS =
  '<span class="rm"><span>Design</span><label class="x"><input type="checkbox" id="design"><span>Remove design</span></label></span>' +
  '<span class="rm"><span>Urgent</span><label class="x"><input type="checkbox" id="urgent"><span>Remove urgent</span></label></span>' +
  '<style>.rm:has(input:checked) { display: none }</style>'

/**
 * Waits two frames: the one in which the rule reads the new state of a press, and one more.
 */
async function twoFrames(): Promise<void> {
  // One frame after another
  for (let frame = 0; frame < 2; frame += 1) {
    await new Promise((resolve) => {
      requestAnimationFrame(resolve)
    })
  }
}

test('hands the focus to the next tag cross when a press on a tag cross of a static specimen removes its tag', async () => {
  // Arrange
  const Tags = staticSpecimen(TWO_TAGS)
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  await act(async () => {
    root.render(<Tags initialState="open" />)
  })

  // Act
  container.querySelector<HTMLLabelElement>('label:has(#design)')?.click()
  await twoFrames()

  // Assert
  expect(document.activeElement).toBe(container.querySelector('#urgent'))
  act(() => {
    root.unmount()
  })
})

/** Two removable tags whose crosses open their tags' state popovers, and a Restore that resets their form. */
const TAGS_WITH_RESTORE =
  '<form><span class="rm"><span>Design</span><button type="button" popovertarget="design-gone">Remove design</button><span id="design-gone" popover="manual"></span></span>' +
  '<span class="rm"><span>Urgent</span><button type="button" popovertarget="urgent-gone">Remove urgent</button><span id="urgent-gone" popover="manual"></span></span>' +
  '<button type="reset">Restore tags</button></form>'

test("brings back every tag of a static specimen's form when its Restore resets the form, and no longer once the specimen has left the page (#1039)", async () => {
  // Arrange
  const Tags = staticSpecimen(TAGS_WITH_RESTORE)
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  await act(async () => {
    root.render(<Tags initialState="open" />)
  })
  const form = container.querySelector('form')
  const closed: string[] = []
  // happy-dom has no popovers, so each state notes its own close
  for (const state of container.querySelectorAll<HTMLElement>('[popover]')) {
    Object.defineProperty(state, 'hidePopover', {
      value: () => {
        closed.push(state.id)
      },
    })
  }

  // Act
  form?.reset()
  const closedWhileShown = [...closed]
  act(() => {
    root.unmount()
  })
  form?.reset()

  // Assert
  expect(closedWhileShown).toEqual(['design-gone', 'urgent-gone'])
  expect(closed).toEqual(['design-gone', 'urgent-gone'])
})

test("presses a static specimen's hidden check box on Enter while the specimen is on the page, and no longer once it has left (#1063)", async () => {
  // Arrange
  const Toolbar = staticSpecimen(
    '<label class="tbi"><input class="vh" type="checkbox" id="bold"><span>Bold</span></label>',
  )
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  await act(async () => {
    root.render(<Toolbar initialState="open" />)
  })
  const bold = container.querySelector<HTMLInputElement>('#bold')
  const enter = (): void => {
    bold?.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Enter',
        bubbles: true,
        cancelable: true,
      }),
    )
  }

  // Act
  enter()
  const tickedWhileShown = bold?.checked
  act(() => {
    root.unmount()
  })
  enter()

  // Assert
  expect(tickedWhileShown).toBe(true)
  expect(bold?.checked).toBe(true)
})
