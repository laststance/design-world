import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/**
 * A specimen page opened on its own links to its entry (#492): a person who lands on it sees the thing, and the pill under
 * the specimen says the thing's name and opens the entry's page on the same variant. The stage, which frames the page under
 * the entry's own name, draws none of it, and the band takes none of the specimen's room (`DESIGN.md`, "A specimen page
 * opened on its own links its entry").
 */

/** The time a specimen has to start running: its script comes from the build, and a loaded machine is slow to run it. */
const SPECIMEN_READY_MS = 15_000

/**
 * Opens a specimen page and waits until its specimen runs.
 *
 * @param page - The browser's page.
 * @param address - The specimen's page.
 */
async function openSpecimen(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute(
    'data-specimen-ready',
    '',
    { timeout: SPECIMEN_READY_MS },
  )
}

// protects=a person who lands on a specimen page reaches the name of what they see (#492); fails_when=the page opened on
// its own has no link, a link that says another name or opens another page, or one that stands over the specimen;
// no_claim=how the pill answers a pointer, which the feedback walk reads on every specimen page
test("a specimen page opened on its own ends with a pill that says its entry's name and opens the entry on that variant", async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, '/specimens/drawer--push')
  const link = page.locator('.specimen-entry-link')

  // Act
  await link.scrollIntoViewIfNeeded()
  const place = await page.evaluate(() => {
    const pill = document.querySelector('.specimen-entry-link')
    // The specimen is what stands right before the band
    const specimen =
      document.querySelector('.specimen-entry')?.previousElementSibling
    return {
      pillTop: Math.round(pill?.getBoundingClientRect().top ?? 0),
      specimenBottom: Math.round(specimen?.getBoundingClientRect().bottom ?? 0),
      pageEnd: Math.round(
        document.documentElement.scrollHeight - window.scrollY,
      ),
      pillBottom: Math.round(pill?.getBoundingClientRect().bottom ?? 0),
    }
  })
  await link.click()

  // Assert
  expect(place.pillTop - place.specimenBottom).toBe(16)
  expect(place.pageEnd - place.pillBottom).toBe(16)
  await expect(page).toHaveURL('/atlas/components/drawer?variant=drawer--push')
  await expect(
    page.getByRole('heading', { level: 1, name: 'Drawer' }),
  ).toBeVisible()
})

test("the pill says the entry's name after an arrow, 44px high for a mouse as for a finger", async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })

  // Act
  await openSpecimen(page, '/specimens/divider--states')
  const link = page.locator('.specimen-entry-link')

  // Assert
  await expect(link).toHaveText('← Divider')
  await expect(link).toHaveAttribute(
    'href',
    '/atlas/components/divider?variant=divider--states',
  )
  // A short sample leaves the pill in the first window, under it
  await expect(link).toBeInViewport()
  expect((await link.boundingBox())?.height).toBe(44)
})

// protects=the stage and the stills show the specimen alone, under the entry's own name; fails_when=the pill shows in a
// page drawn as the stage frames it or in the stage's frame; no_claim=the stills' pixels, which their own spec compares
test("a specimen page drawn as the stage frames it, and the stage's frame on the entry page, show no link to the entry", async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })

  // Act
  await openSpecimen(page, '/specimens/drawer--push?framed=1')
  const framedPage = await page.locator('.specimen-entry-link').isVisible()
  await page.goto('/atlas/components/drawer?variant=drawer--push')
  const frame = page.frameLocator(
    'iframe[title="Drawer, the Push variant, running"]',
  )
  await expect(frame.locator('html')).toHaveAttribute(
    'data-specimen-ready',
    '',
    { timeout: SPECIMEN_READY_MS },
  )

  // Assert
  expect(framedPage).toBe(false)
  await expect(frame.locator('.specimen-entry-link')).toBeHidden()
})

// protects=the pill lies over no control of a layer, and where both cannot be seen the layer wins (#886): a bar fixed to
// the window's foot keeps its control and the pill leaves, and comes back when the bar goes; fails_when=the pill is drawn
// or pressed over the bar's control, stays covered under it, or never comes back; no_claim=every specimen page, which
// the touch and keyboard sweeps read
test("a layer fixed to the window's foot where the pill stands keeps its control, and the pill leaves until the layer goes", async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, '/specimens/divider--states')
  const link = page.locator('.specimen-entry-link')
  await expect(link).toBeInViewport()

  // Act
  // A page built wrong: a bar fixed to the window's foot, its button where the pill stands
  await page.evaluate(() => {
    const bar = document.createElement('div')
    bar.id = 'built-wrong-bar'
    bar.style.cssText =
      'position: fixed; inset: auto 0 0 0; height: 120px; background: #222;'
    const button = document.createElement('button')
    button.textContent = 'Undo'
    button.style.cssText =
      'position: absolute; left: 16px; bottom: 16px; width: 200px; height: 44px;'
    bar.append(button)
    document.body.append(bar)
  })
  await expect(link).toBeHidden()
  const buttonOnTop = await page.evaluate(() => {
    const button = document.querySelector('#built-wrong-bar button')
    const box = button?.getBoundingClientRect() ?? new DOMRect()
    return (
      document.elementFromPoint(
        box.left + box.width / 2,
        box.top + box.height / 2,
      ) === button
    )
  })
  await page.evaluate(() => {
    document.querySelector('#built-wrong-bar')?.remove()
  })

  // Assert
  expect(buttonOnTop).toBe(true)
  await expect(link).toBeVisible()
})

// protects=while a dialog holds the page (its scroll locked) the pill is out of the way, and it adds no room a browser
// could scroll into view (#886: Firefox lifted the cookie specimens' top bar out of the window); fails_when=the pill
// stays while the page is held, or never comes back; no_claim=which element a dialog locks
test('a layer that holds the page takes the pill and its room out of the page, and they come back when it lets go', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, '/specimens/drawer--push')
  const link = page.locator('.specimen-entry-link')
  const roomOfThePage = async (): Promise<number> =>
    page.evaluate(
      () => document.documentElement.scrollHeight - window.innerHeight,
    )
  const roomBefore = await roomOfThePage()

  // Act
  // A page built wrong: its scroll locked as an open dialog locks it
  await page.evaluate(() => {
    document.body.style.overflowY = 'hidden'
    document.body.style.overflowX = 'hidden'
  })
  await expect(link).toBeHidden()
  const roomWhileHeld = await roomOfThePage()
  await page.evaluate(() => {
    document.body.removeAttribute('style')
  })

  // Assert
  expect([roomBefore, roomWhileHeld]).toEqual([76, 0])
  await expect(link).toBeVisible()
})

test.describe('on a touch screen', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  })

  // protects=a finger reaches the name from a specimen page once its modal has closed, and the modal's backdrop never
  // has the pill over it (#492, #886); fails_when=the pill shows while the modal holds the page, is under 44px, or a layer
  // covers it after the modal closes; no_claim=every specimen page, which the touch sweep reads
  test('the pill is gone while a modal holds the page, and once it closes the pill is a 44px target that a tap reaches', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, '/specimens/modal--confirm')
    const link = page.locator('.specimen-entry-link')
    await expect(page.getByRole('alertdialog')).toBeVisible()
    const whileOpen = await link.isVisible()

    // Act
    await page.keyboard.press('Escape')
    await expect(page.getByRole('alertdialog')).toBeHidden()
    await link.scrollIntoViewIfNeeded()
    const pill = await link.evaluate((element) => {
      const box = element.getBoundingClientRect()
      const centre = document.elementFromPoint(
        box.left + box.width / 2,
        box.top + box.height / 2,
      )
      return { height: box.height, isReached: element.contains(centre) }
    })
    await link.tap()

    // Assert
    expect(whileOpen).toBe(false)
    expect(pill).toEqual({ height: 44, isReached: true })
    await expect(page).toHaveURL(
      '/atlas/components/modal?variant=modal--confirm',
    )
  })
})
