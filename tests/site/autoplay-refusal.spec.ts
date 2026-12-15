import { expect, test } from '@playwright/test'

/** The specimen page of Autoplay. */
const SPECIMEN_PAGE = '/specimens/autoplay--hero-loop'

// protects=the clip keeps its poster frame and its Play button when sound is refused, and the reader sees no error
// message on it, as the entry's check 5 says (#993, the reviews' v1-mi-501: a band across the clip's foot said "Waiting
// for a press: the browser refused sound."); fails_when=the clip draws words over itself once play() is refused;
// no_claim=the specimen's own readout under the controls, which tells the learner what play() returned
test('a press on “With sound” leaves the clip with its poster frame and its Play button and no message on it, and the readout says Blocked (#993)', async ({
  page,
}, testInfo) => {
  // Arrange
  const hasTouch = testInfo.project.use.hasTouch === true
  await page.goto(SPECIMEN_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  const withSound = page.getByText('With sound', { exact: true })

  // Act
  // A finger taps on a touch screen; a mouse clicks
  await (hasTouch ? withSound.tap() : withSound.click())

  // Assert
  const specimen = page.locator('[data-clip-phase="blocked"]')
  await expect(specimen).toHaveCount(1)
  await expect(specimen.locator(':scope > [aria-hidden="true"]')).toHaveText('')
  await expect(
    specimen.getByRole('button', { name: 'Play the loop' }),
  ).toBeVisible()
  await expect(specimen.locator('dl')).toContainText('StateBlocked')
  await expect(specimen.locator('dl')).toContainText(
    'rejected (NotAllowedError)',
  )
})
