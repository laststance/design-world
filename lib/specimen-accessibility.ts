import AxeBuilder from '@axe-core/playwright'
import type { BrowserContext } from '@playwright/test'

/** The mark a specimen page carries once its specimen has painted and settled. */
const READY = 'html[data-specimen-ready]'

/**
 * Runs the accessibility check (axe) on a specimen's own page, once the specimen has settled, in a page of the browser
 * context given: axe needs a context it can open a page of its own in.
 *
 * The review helper calls it before it asks the owner about a variant, and refuses the variant when a rule is broken.
 *
 * @param context - A browser context; the page the check opens in it is closed again.
 * @param address - The full address of the specimen's page.
 * @returns The ids of the rules the specimen breaks, as axe names them; none when it passes.
 * @throws When the page does not answer, or its specimen never becomes ready.
 *
 * @example
 * ```ts
 * await specimenViolations(context, 'http://127.0.0.1:8825/specimens/drawer--push') // => []
 * ```
 */
export async function specimenViolations(
  context: BrowserContext,
  address: string,
): Promise<string[]> {
  const page = await context.newPage()
  try {
    await page.goto(address)
    await page.waitForSelector(READY, { state: 'attached' })
    const results = await new AxeBuilder({ page }).analyze()
    return results.violations.map(({ id }) => id)
  } finally {
    await page.close()
  }
}
