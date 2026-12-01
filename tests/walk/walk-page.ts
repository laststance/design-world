import type { Page, Request } from '@playwright/test'

import type { VariantTexts } from './walk-check.ts'
import { PAGES } from './walk-state.ts'

/** A page made ready for walking: what its console has reported since, and each variant's texts. */
interface WalkPage {
  /** The errors the page and its console have reported, taken out as they are read. */
  readonly errors: string[]
  readonly texts: ReadonlyMap<string, VariantTexts>
}

/**
 * The addresses of a variant's own file, the site's first: a build of an older commit, which the walker walks with
 * `WALK_URL`, served it under Blume's `/api/` before the files moved out of it.
 */
const VARIANT_FILE_ADDRESSES = ['/variants', '/api/variant'] as const

/**
 * Reads a variant's own file from the first of {@link VARIANT_FILE_ADDRESSES} that has it.
 *
 * @param page - The page, whose site is asked.
 * @param variantId - The variant's id.
 * @returns The file, read as JSON.
 * @throws When no address has the file, naming the variant.
 */
async function readVariantFile(
  page: Page,
  variantId: string,
): Promise<unknown> {
  // The site's own address first, then an older build's
  for (const folder of VARIANT_FILE_ADDRESSES) {
    const response = await page.request.get(`${folder}/${variantId}.json`)
    // The build has no file at this address
    if (!response.ok()) {
      continue
    }
    return response.json()
  }
  throw new Error(
    `The site serves no file of the variant ${variantId}, at ${VARIANT_FILE_ADDRESSES.join(' or ')}.`,
  )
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
    const file = await readVariantFile(page, id)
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
 * Tells the page that a navigation of one of its frames has ended without a document of its own (refused by the
 * network, called off, or answered with none), so that the frame, which keeps the document it had, is no longer waited
 * for (`walkFramesOnTheirWay`, which the walker's stillness check reads).
 *
 * The page's listener of failed requests calls it, from {@link prepareWalkPage}: every engine reports such a navigation
 * as a failed request, also one answered with no content.
 *
 * @param request - The request that failed: only the navigation of a frame inside the page counts.
 */
async function frameStays(request: Request): Promise<void> {
  // A request of the page itself, or of no document, is no navigation of a frame
  if (
    !request.isNavigationRequest() ||
    request.frame().parentFrame() === null
  ) {
    return
  }
  const frame = await request.frame().frameElement()
  try {
    await frame.evaluate((element, url) => {
      const stays: unknown = Reflect.get(window, 'walkFrameStays')
      // Only a page the walker made ready keeps its frames' navigations
      if (typeof stays === 'function') {
        stays(element, url)
      }
    }, request.url())
  } finally {
    await frame.dispose()
  }
}

/**
 * Makes a page ready for walking: its errors and console errors are written down, its clipboard is the walker's
 * stand-in (which accepts, refuses, or keeps its answer until {@link refuseWaitingCopies}, as `walkClipboardAnswer`
 * says), it notes when it last scrolled and when it last moved at all (`walkLastScrollAt`, `walkLastMotionAt`: its own
 * start, its load, a scroll, or the end of a CSS transition or animation, for the walker's stillness check), with what
 * moves in a frame of the same origin (the specimen on the stage: its start, its load, its scrolls and the ends of its
 * transitions and animations) noted in the page as a movement of its own, and it keeps each navigation asked of one of
 * its frames until the frame shows another document than the one it was asked from, leaves the page, or the
 * navigation ends without a document (`walkFramesOnTheirWay`: the frame showed its old document, long loaded, all the
 * while). Each variant's texts are read from the site.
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
  // A navigation of a frame that ends without a document of its own (refused by the network, called off on its way, or
  // answered with no content, which every engine reports as a failed request) leaves no trace in the page in every
  // engine (Firefox and WebKit keep the old document): the network tells of it
  page.on('requestfailed', (request) => {
    frameStays(request).catch(() => undefined)
  })
  await page.addInitScript(() => {
    // The script runs in the page and in each of its frames. A frame of the same origin (the specimen on the stage)
    // notes its motion in the page that holds it, by that page's clock: the frame's document, with all it noted, is
    // replaced on every load, and the walker looks at the page
    const holder = window.frameElement?.ownerDocument.defaultView ?? window
    const noteMotion = (): void => {
      Reflect.set(holder, 'walkLastMotionAt', holder.performance.now())
    }
    // The document's own start counts as its last movement, and its load once more: a page just loaded, or a specimen
    // loaded anew in its frame, is still only once it has stayed quiet for the whole time since, so that an animation
    // that begins a moment after the load is waited for, however long a slow resource held the load back
    noteMotion()
    addEventListener('load', noteMotion)
    // When the page last scrolled, and last moved at all, for the walker's stillness check: a smooth scroll is no
    // animation of the page's, and a CSS transition or animation that has ended leaves no trace of when it did
    addEventListener(
      'scroll',
      () => {
        // The page's own scroll is told apart, to say what still moves; a frame's is a movement like any other
        if (holder === window) {
          Reflect.set(window, 'walkLastScrollAt', performance.now())
        }
        noteMotion()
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
      addEventListener(type, noteMotion, { capture: true, passive: true })
    }
    // A navigation asked of a frame is a movement that goes on until the frame shows another document than the one it
    // was asked from (its new one, or the browser's own page of a failure), leaves the page, or the navigation ends
    // without a document (refused by the network, called off on its way, or answered with none, which the network
    // tells of): until then the frame shows its old document, long loaded. The page keeps what each of its frames was
    // asked for, by the address without its fragment, which the network never sees
    if (holder === window) {
      const asked = new WeakMap<
        Element,
        { readonly from: Document | null; readonly url: string }
      >()
      const ask = (
        frame: Element,
        from: Document | null,
        url: string,
      ): void => {
        asked.set(frame, { from, url: url.split('#')[0] ?? url })
        noteMotion()
      }
      Reflect.set(window, 'walkAskFrame', ask)
      Reflect.set(
        window,
        'walkFrameStays',
        (frame: Element, url: string): void => {
          // Only the navigation that ended: a later one of the frame goes on
          if (asked.get(frame)?.url === url.split('#')[0]) {
            asked.delete(frame)
          }
        },
      )
      Reflect.set(window, 'walkFramesOnTheirWay', (): string[] =>
        [...document.querySelectorAll('iframe')].flatMap((frame) => {
          const navigation = asked.get(frame)
          // A frame that shows another document than the one it was asked from has its own
          if (
            navigation === undefined ||
            frame.contentDocument !== navigation.from
          ) {
            asked.delete(frame)
            return []
          }
          return [navigation.url]
        }),
      )
      // The page sees a frame put into it with an address: the frame's first document, an empty one, hears of no
      // navigation to that address
      new MutationObserver((changes) => {
        const frames = changes.flatMap((change) =>
          [...change.addedNodes].flatMap((node) =>
            node instanceof Element
              ? [node, ...node.querySelectorAll('iframe')]
              : [],
          ),
        )
        // Each frame that asks the network for a document: about:blank and the like come at once
        for (const frame of frames) {
          if (
            frame instanceof HTMLIFrameElement &&
            frame.isConnected &&
            /^https?:/u.test(frame.src)
          ) {
            ask(frame, frame.contentDocument, frame.src)
          }
        }
      }).observe(document, { subtree: true, childList: true })
    }
    // A frame's document tells the page of each later navigation of the frame as it is asked for: its address set
    // anew, `location.replace`, a link inside it
    const frame = window.frameElement
    if (holder !== window && frame !== null && 'navigation' in window) {
      navigation.addEventListener('navigate', (event) => {
        const ask: unknown = Reflect.get(holder, 'walkAskFrame')
        // A move inside the document keeps it; only the walker's page keeps what its frames were asked for
        if (!event.destination.sameDocument && typeof ask === 'function') {
          ask(frame, document, event.destination.url)
        }
      })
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
