import { expect, test } from '@playwright/test'

import { specimenViolations } from '../../lib/specimen-accessibility.ts'

import { recordedVariants } from './recorded-variants.ts'

test('the accessibility check the review helper runs finds no broken rule on any specimen of the review build', async ({
  context,
  baseURL,
}) => {
  // Arrange
  const variantIds = recordedVariants().map((variant) => variant.id)

  // Act
  const broken: string[] = []
  // Each specimen's own page, as the helper reads it before it asks the owner
  for (const variantId of variantIds) {
    const violations = await specimenViolations(
      context,
      `${baseURL}/specimens/${variantId}`,
    )
    broken.push(...violations.map((rule) => `${variantId}: ${rule}`))
  }

  // Assert
  expect(variantIds.length).toBeGreaterThan(0)
  expect(broken).toEqual([])
})

test('the accessibility check the review helper runs names the rule a specimen breaks: a button with no name is reported as button-name', async ({
  context,
  baseURL,
}) => {
  // Arrange
  const address = `${baseURL}/specimens/a-specimen-below-the-floor`
  await context.route(address, async (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html lang="en" data-specimen-ready><head><title>A specimen</title></head><body><main><h1>Files</h1><button></button></main></body></html>',
    }),
  )

  // Act
  const violations = await specimenViolations(context, address)

  // Assert
  expect(violations).toEqual(['button-name'])
})
