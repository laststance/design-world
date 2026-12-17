// @vitest-environment happy-dom
import { expect, onTestFinished, test, vi } from 'vitest'

import { passFocusFromGoneControls } from './press-focus.ts'

/**
 * Puts a static specimen's markup in a block on the page, as the static specimen's component does, and connects the rule
 * to the block.
 *
 * @param markup - The specimen's markup, with its style block.
 * @returns The block.
 */
function specimenOf(markup: string): HTMLDivElement {
  const block = document.createElement('div')
  block.className = 'static-specimen'
  block.replaceChildren(
    ...new DOMParser().parseFromString(markup, 'text/html').body.childNodes,
  )
  document.body.append(block)
  // happy-dom keeps the styles it worked out for an element until that element changes, so a check box that a press
  // changes, or a form's reset, would leave the styles of the state before; a browser styles the page again, which a
  // mark on each element of the block makes
  const restyle = (): void => {
    queueMicrotask(() => {
      // Each element is marked, since any of them may draw the new state
      for (const element of block.querySelectorAll('*')) {
        element.toggleAttribute('data-restyled')
      }
    })
  }
  block.addEventListener('change', restyle)
  block.addEventListener('reset', restyle)
  onTestFinished(passFocusFromGoneControls(block))
  onTestFinished(() => {
    document.body.replaceChildren()
  })
  return block
}

/**
 * Finds one part of the page by its selector.
 *
 * @param selector - The part's selector.
 * @returns The part.
 * @throws When the page holds no such part.
 */
function find<Found extends Element>(selector: string): Found {
  const found = document.querySelector<Found>(selector)
  // Every part a test names is in its markup
  if (found === null) {
    throw new Error(`No ${selector} on the page`)
  }
  return found
}

/**
 * Waits until a press has been answered: two frames, the one the rule waits for the styles of the new state and one
 * more.
 */
async function pressAnswered(): Promise<void> {
  // One frame after another
  for (let frame = 0; frame < 2; frame += 1) {
    await new Promise((resolve) => {
      requestAnimationFrame(resolve)
    })
  }
}

/**
 * Presses an element the way a pointer does: the press begins (`pointerdown`), then the click it makes.
 *
 * @param element - What the pointer presses.
 */
function pressWithPointer(element: Element): void {
  element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
  // Only an element of the page's markup takes a click
  if (element instanceof HTMLElement) {
    element.click()
  }
}

/** Three removable tags and a Restore button, each cross a check box at no opacity inside its label, as the tag specimen has them. */
const TAGS = `
  <form>
    <span class="tag rm"><span>Design</span><label class="x"><input class="vh" type="checkbox" id="design"><span>Remove design</span></label></span>
    <span class="tag rm"><span>Urgent</span><label class="x"><input class="vh" type="checkbox" id="urgent"><span>Remove urgent</span></label></span>
    <span class="tag rm"><span>Billing</span><label class="x"><input class="vh" type="checkbox" id="billing"><span>Remove billing</span></label></span>
    <button type="reset" class="restore">Restore tags</button>
  </form>
  <style>
    .vh { opacity: 0 }
    .rm:has(input:checked) { display: none }
  </style>`

test('hands the focus to the next tag cross when a press on a tag cross removes its tag and the focus fell to the page body', async () => {
  // Arrange
  specimenOf(TAGS)
  const cross = find<HTMLLabelElement>('label:has(#design)')

  // Act
  pressWithPointer(cross)
  await pressAnswered()

  // Assert
  expect(find<HTMLInputElement>('#design').checked).toBe(true)
  expect(document.activeElement).toBe(find('#urgent'))
})

test('hands the focus to the next tag cross when Space on a focused cross removes its tag and leaves the focus on the hidden check box', async () => {
  // Arrange
  specimenOf(TAGS)
  const box = find<HTMLInputElement>('#urgent')
  box.focus()

  // Act
  box.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))
  box.click()
  await pressAnswered()

  // Assert
  expect(document.activeElement).toBe(find('#billing'))
})

test('hands the focus to the Restore button after the last tag when the last tag cross removes its tag', async () => {
  // Arrange
  specimenOf(TAGS)

  // Act
  find<HTMLLabelElement>('label:has(#billing)').click()
  await pressAnswered()

  // Assert
  expect(document.activeElement).toBe(find('.restore'))
})

test('hands the focus to the next tag cross, not back to a cross removed before Restore, when a tag cross removes its tag again', async () => {
  // Arrange
  specimenOf(TAGS)
  pressWithPointer(find('label:has(#design)'))
  await pressAnswered()
  pressWithPointer(find('.restore'))
  await pressAnswered()

  // Act
  pressWithPointer(find('label:has(#urgent)'))
  await pressAnswered()

  // Assert
  expect(find<HTMLInputElement>('#design').checked).toBe(false)
  expect(document.activeElement).toBe(find('#billing'))
})

test('hands the focus to the control before a gone one when no control after it can take the focus', async () => {
  // Arrange
  specimenOf(`
    <button type="button" class="keep">Keep the list</button>
    <span class="tag rm"><span>Design</span><label class="x"><input class="vh" type="checkbox" id="design"><span>Remove design</span></label></span>
    <style>.rm:has(input:checked) { display: none }</style>`)

  // Act
  find<HTMLLabelElement>('label:has(#design)').click()
  await pressAnswered()

  // Assert
  expect(document.activeElement).toBe(find('.keep'))
})

/** A settings window whose section rows replace the list with the section's detail and its Back button, as the settings specimen has it. */
const SETTINGS = `
  <form class="screen">
    <div class="list">
      <label class="nav"><input class="vh" type="checkbox" id="application"><b>Application</b></label>
      <label class="nav"><input class="vh" type="checkbox" id="writing"><b>Writing</b></label>
    </div>
    <div class="detail-head"><button class="back" type="reset">Sections</button><b>Application</b></div>
  </form>
  <style>
    .detail-head { display: none }
    .screen:has(input:checked) .list { display: none }
    .screen:has(input:checked) .detail-head { display: block }
  </style>`

test('hands the focus to the detail Back button that takes the place of the section list when a section row is pressed', async () => {
  // Arrange
  specimenOf(SETTINGS)

  // Act
  pressWithPointer(find('label:has(#writing)'))
  await pressAnswered()

  // Assert
  expect(document.activeElement).toBe(find('.back'))
})

test('gives the focus back to the section row that opened the detail when its Back button takes the detail away', async () => {
  // Arrange
  specimenOf(SETTINGS)
  pressWithPointer(find('label:has(#application)'))
  await pressAnswered()

  // Act
  pressWithPointer(find('.back'))
  await pressAnswered()

  // Assert
  expect(find<HTMLInputElement>('#application').checked).toBe(false)
  expect(document.activeElement).toBe(find('#application'))
})

/** Two search fields, as the search field's states have them: the first with a clear, the second with words of its own. */
const SEARCH_FIELDS = `
  <form method="dialog">
    <div class="field">
      <input id="empty" type="search" placeholder="Client or number">
      <button type="reset" class="clear">Clear search</button>
    </div>
  </form>
  <form method="dialog">
    <div class="field">
      <input id="with-text" type="search" placeholder="Client or number" value="invoice 1041">
    </div>
  </form>`

test("gives the focus back to the field a search field's clear emptied, not to the next field, when the clear goes with the words", async () => {
  // Arrange
  const block = specimenOf(SEARCH_FIELDS)
  const field = find<HTMLInputElement>('#empty')
  field.value = 'ab'
  const clear = find<HTMLButtonElement>('.clear')
  // happy-dom matches no `:placeholder-shown`, which the specimen's style reads, so the test takes the clear away once
  // the reset has emptied its field, as the browser's style does
  block.addEventListener('reset', () => {
    queueMicrotask(() => {
      clear.style.display = field.value === '' ? 'none' : ''
    })
  })
  clear.focus()

  // Act
  clear.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
  )
  clear.click()
  await pressAnswered()

  // Assert
  expect(field.value).toBe('')
  expect(find<HTMLInputElement>('#with-text').value).toBe('invoice 1041')
  expect(document.activeElement).toBe(field)
})

test('ignores an earlier clear press when a second clear press starts in the same specimen before the first settles', async () => {
  // Arrange
  const block = specimenOf(`
    <form method="dialog">
      <div class="field">
        <input id="first" type="search" placeholder="First">
        <button type="reset" class="clear-first">Clear first</button>
      </div>
    </form>
    <form method="dialog">
      <div class="field">
        <input id="second" type="search" placeholder="Second">
        <button type="reset" class="clear-second">Clear second</button>
      </div>
    </form>`)
  const first = find<HTMLInputElement>('#first')
  const second = find<HTMLInputElement>('#second')
  const clearFirst = find<HTMLButtonElement>('.clear-first')
  const clearSecond = find<HTMLButtonElement>('.clear-second')
  first.value = 'aa'
  second.value = 'bb'
  // Hide each clear control as soon as its own form resets
  block.addEventListener('reset', () => {
    queueMicrotask(() => {
      clearFirst.style.display = first.value === '' ? 'none' : ''
      clearSecond.style.display = second.value === '' ? 'none' : ''
    })
  })

  // Act
  clearSecond.click()
  clearFirst.click()
  await pressAnswered()

  // Assert
  expect(document.activeElement).toBe(first)
})

test('leaves the focus where it stands when a press leaves its control in place', async () => {
  // Arrange
  specimenOf(`
    <label class="chip"><input class="vh" type="checkbox" id="green"><span>Green</span></label>
    <button type="button" class="next">Next</button>`)

  // Act
  find<HTMLLabelElement>('label:has(#green)').click()
  await pressAnswered()

  // Assert
  expect(find<HTMLInputElement>('#green').checked).toBe(true)
  expect(document.activeElement).toBe(document.body)
})

test('leaves the focus on the field the reader is in when a tap that takes no focus removes a tag', async () => {
  // Arrange
  specimenOf(`${TAGS}<input class="field" aria-label="Add a tag">`)
  const field = find<HTMLInputElement>('.field')
  field.focus()

  // Act
  find<HTMLLabelElement>('label:has(#design)').click()
  await pressAnswered()

  // Assert
  expect(document.activeElement).toBe(field)
})

test('leaves the focus where it stands when the live label of an inert field in a picture held in hover is pressed', async () => {
  // Arrange
  specimenOf(`
    <label class="lbl" for="held">Work email</label>
    <input inert class="in is-hover" id="held" type="email">
    <input class="next" type="email" aria-label="Another email">`)

  const label = find<HTMLLabelElement>('.lbl')

  // Act
  label.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
  label.click()
  await pressAnswered()

  // Assert
  expect(document.activeElement).toBe(document.body)
})

test('hands nothing on for a press inside a popover, whose own rule gives the focus back to its button', async () => {
  // Arrange
  specimenOf(`
    <button type="button" class="open">Settings</button>
    <div popover="auto" id="card"><button type="button" class="done">Done</button></div>
    <button type="button" class="after">After</button>
    <style>.hidden-by-press { display: none }</style>`)
  const done = find<HTMLButtonElement>('.done')
  done.addEventListener('click', () => {
    find('#card').classList.add('hidden-by-press')
  })

  // Act
  done.click()
  await pressAnswered()

  // Assert
  expect(document.activeElement).toBe(document.body)
})

test('waits for a toast that fades out before it hands the focus to the Show again button that takes its place', async () => {
  // Arrange
  specimenOf(`
    <form class="fm">
      <div class="toast"><span>Draft saved</span><label class="x"><input class="vh" type="checkbox" id="dismiss"><span>Dismiss</span></label></div>
      <button type="reset" class="again">Show again</button>
    </form>
    <style>
      .again { display: none }
      .fm:has(input:checked) .again { display: inline-flex }
      .fm.faded .toast { display: none }
    </style>`)
  const form = find<HTMLFormElement>('.fm')
  const fade = find<HTMLDivElement>('.toast').animate(
    [{ opacity: 1 }, { opacity: 0 }],
    { duration: 300 },
  )
  // The toast leaves the page once its fade has run, as a transition of its visibility does
  const faded = fade.finished.then(() => {
    form.classList.add('faded')
  })

  // Act
  find<HTMLLabelElement>('label:has(#dismiss)').click()
  await pressAnswered()
  const focusDuringFade = document.activeElement
  await faded
  await pressAnswered()

  // Assert
  expect(focusDuringFade).toBe(document.body)
  expect(document.activeElement).toBe(find('.again'))
})

test('stops answering presses once it is disconnected', async () => {
  // Arrange
  const block = document.createElement('div')
  block.replaceChildren(
    ...new DOMParser().parseFromString(TAGS, 'text/html').body.childNodes,
  )
  document.body.append(block)
  onTestFinished(() => {
    document.body.replaceChildren()
  })
  passFocusFromGoneControls(block)()

  // Act
  find<HTMLLabelElement>('label:has(#design)').click()
  await pressAnswered()

  // Assert
  expect(document.activeElement).toBe(document.body)
})

/** A dismissible alert as the alert's States has it: the check box stands outside the alert, its Close and its "Show it again" name it. */
const DISMISSIBLE_ALERT = `
  <section class="cell">
    <input class="vh" type="checkbox" id="gone" aria-label="Dismiss the alert">
    <section class="alert"><p>Backup finished at 09:30.</p><label class="x" for="gone">Close the alert</label></section>
    <label class="again" for="gone">Show it again</label>
  </section>
  <style>
    .vh { opacity: 0 }
    .again { display: none }
    .cell:has(#gone:checked) .alert { display: none }
    .cell:has(#gone:checked) .again { display: inline-flex }
  </style>`

test("gives the focus to the alert's check box, which brings the alert back, when a press on its Close hides the alert and the focus fell to the page body", async () => {
  // Arrange
  specimenOf(DISMISSIBLE_ALERT)
  const close = find<HTMLLabelElement>('label.x')

  // Act
  pressWithPointer(close)
  await pressAnswered()

  // Assert
  expect(find<HTMLInputElement>('#gone').checked).toBe(true)
  expect(document.activeElement).toBe(find('#gone'))
})

test('hands the focus to the next tag cross with no keyboard ring when a pointer removes a tag', async () => {
  // Arrange
  specimenOf(TAGS)
  const focusOfNextCross = vi.spyOn(find<HTMLInputElement>('#urgent'), 'focus')

  // Act
  pressWithPointer(find<HTMLLabelElement>('label:has(#design)'))
  await pressAnswered()

  // Assert
  expect(focusOfNextCross).toHaveBeenCalledWith({
    preventScroll: true,
    focusVisible: false,
  })
})

test('hands the focus to the next tag cross with the keyboard ring when Space removes a tag', async () => {
  // Arrange
  specimenOf(TAGS)
  const box = find<HTMLInputElement>('#urgent')
  box.focus()
  const focusOfNextCross = vi.spyOn(find<HTMLInputElement>('#billing'), 'focus')

  // Act
  box.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))
  box.click()
  await pressAnswered()

  // Assert
  expect(focusOfNextCross).toHaveBeenCalledWith({
    preventScroll: true,
    focusVisible: true,
  })
})
