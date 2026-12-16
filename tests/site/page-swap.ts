import type { Page } from '@playwright/test'

/**
 * Waits until the router has swapped in the page of a path: the page's own mark of the page on screen (`data-page-path`,
 * which `page-moves-line.ts` writes once the swap has ended), bounded by the test's limit alone. The swap of the Variants
 * index's 635 tiles outran an `expect`'s 5 s on a loaded iPad runner (#1101), and Astro's router changes the address in
 * the same step as the swap, so neither an `expect` of the page nor one of its address waits for a swap.
 *
 * The specs of a move of the router call it before they read the page it brings (`variants-early-press.spec.ts`,
 * `leaving-picture.spec.ts`).
 *
 * @param page - The browser's page.
 * @param path - The path of the page the router brings.
 *
 * @example
 * ```ts
 * await swappedIn(page, '/variants')
 * ```
 */
export async function swappedIn(page: Page, path: string): Promise<void> {
  await page.waitForFunction(
    (expected) => document.documentElement.dataset.pagePath === expected,
    path,
  )
}
