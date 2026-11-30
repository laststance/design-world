import type { Page } from '@playwright/test'

import type { VariantTexts } from './walk-check.ts'
import { PAGES } from './walk-state.ts'

/** A page made ready for walking: what its console has reported since, and each variant's texts. */
interface WalkPage {
  /** The errors the page and its console have reported, taken out as they are read. */
  readonly errors: string[]
  readonly texts: ReadonlyMap<string, VariantTexts>
}

/**
 * Reads each variant's texts from the variant's own file, as the site serves it: the Prompt, and what a copy puts on
 * the clipboard, which is the Prompt, a blank line, `Checks:` and a line per check.
 *
 * @param page - The page, whose site is asked.
 * @returns The texts by the variants' ids.
 */
async function readTexts(page: Page): Promise<Map<string, VariantTexts>> {
  const texts = new Map<string, VariantTexts>()
  // Every variant of the pages a walk can be on
  for (const { id } of Object.values(PAGES).flatMap(
    ({ variants }) => variants,
  )) {
    const file: unknown = await (
      await page.request.get(`/variants/${id}.json`)
    ).json()
    const { prompt, checks }: Partial<Record<string, unknown>> = {
      ...(typeof file === 'object' ? file : {}),
    }
    const lines = Array.isArray(checks)
      ? checks.map((check) => `- ${String(check)}`)
      : []
    texts.set(id, {
      prompt: String(prompt),
      copyText: [String(prompt), '', 'Checks:', ...lines].join('\n'),
    })
  }
  return texts
}

/**
 * Makes a page ready for walking: its errors and console errors are written down, its clipboard is the walker's
 * stand-in (which accepts, refuses, or keeps its answer until {@link refuseWaitingCopies}, as `walkClipboardAnswer`
 * says), it notes when it last scrolled and when it last moved at all (`walkLastScrollAt`, `walkLastMotionAt`: a
 * scroll, or the end of a CSS transition or animation, for the walker's stillness check), and each variant's texts are
 * read from the site.
 *
 * The walk of the model (`walk.spec.ts`) and the walk of steps that cross each other (`cross.spec.ts`) call it before
 * their first step.
 *
 * @param page - The page, before it has loaded anything.
 * @returns What the page reports from now on, and the variants' texts.
 *
 * @example
 * ```ts
 * const { errors, texts } = await prepareWalkPage(page)
 * ```
 */
export async function prepareWalkPage(page: Page): Promise<WalkPage> {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(message.text())
    }
  })
  await page.addInitScript(() => {
    // When the page last scrolled, and last moved at all, for the walker's stillness check: a smooth scroll is no
    // animation of the page's, and a CSS transition or animation that has ended leaves no trace of when it did
    addEventListener(
      'scroll',
      () => {
        Reflect.set(window, 'walkLastScrollAt', performance.now())
        Reflect.set(window, 'walkLastMotionAt', performance.now())
      },
      { capture: true, passive: true },
    )
    // The end of each CSS transition or animation, cut short or not
    for (const type of [
      'transitionend',
      'transitioncancel',
      'animationend',
      'animationcancel',
    ]) {
      addEventListener(
        type,
        () => {
          Reflect.set(window, 'walkLastMotionAt', performance.now())
        },
        { capture: true, passive: true },
      )
    }
    const waiting: (() => void)[] = []
    Reflect.set(window, 'walkRefuse', (): number => {
      const refusals = waiting.splice(0)
      for (const refuse of refusals) {
        refuse()
      }
      return refusals.length
    })
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (text: string): Promise<void> => {
          const answer: unknown = Reflect.get(window, 'walkClipboardAnswer')
          if (answer === 'accept') {
            Reflect.set(window, 'walkClipboardText', text)
            return undefined
          }
          return new Promise((_, reject) => {
            const refuse = (): void => {
              reject(new DOMException('refused', 'NotAllowedError'))
            }
            if (answer === 'wait') {
              waiting.push(refuse)
            } else {
              refuse()
            }
          })
        },
      },
    })
  })
  return { errors, texts: await readTexts(page) }
}

/**
 * Refuses every copy whose answer the walker's clipboard still keeps back: also one that a later copy has replaced,
 * whose answer is an answer to nothing.
 *
 * The walks call it once their steps are over.
 *
 * @param page - The page.
 * @returns How many copies were refused.
 *
 * @example
 * ```ts
 * await refuseWaitingCopies(page) // => 1 after a "copy, answered late"
 * ```
 */
export async function refuseWaitingCopies(page: Page): Promise<number> {
  return page.evaluate((): number => {
    const refuse: unknown = Reflect.get(window, 'walkRefuse')
    return typeof refuse === 'function' ? Number(refuse()) : 0
  })
}
