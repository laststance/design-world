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
 * What a keyboard press of the walker notes of its key as the key comes to the control's window, before any handler of
 * the page has run: the names are the elements' tags and classes, the hindrance what kept the control from the key, in
 * Playwright's words.
 */
export interface KeyNote {
  /** Whether the key came to the control the step meant. */
  readonly isOnControl: boolean
  /** The element the key came to. */
  readonly recipient: string
  /** The control the step meant. */
  readonly meant: string
  /** What kept the control from the key as it came (gone, hidden, not enabled, inert), or `null`. */
  readonly hindrance: string | null
}

/** The note of the last keyboard step of each page the walker made ready, as the page handed it to the runner. */
const keyNotes = new WeakMap<Page, KeyNote>()

/**
 * Reads what a page handed to the runner as a note of a keyboard step's key, refusing anything else.
 *
 * The function {@link prepareWalkPage} exposes to the page calls it on every note.
 *
 * @param value - What the page handed over.
 * @returns The note, or `null` when the value is none.
 */
function readKeyNote(value: unknown): KeyNote | null {
  // Only an object can be a note
  if (typeof value !== 'object' || value === null) {
    return null
  }
  const isOnControl: unknown = Reflect.get(value, 'isOnControl')
  const recipient: unknown = Reflect.get(value, 'recipient')
  const meant: unknown = Reflect.get(value, 'meant')
  const hindrance: unknown = Reflect.get(value, 'hindrance')
  const isNote =
    typeof isOnControl === 'boolean' &&
    typeof recipient === 'string' &&
    typeof meant === 'string' &&
    (typeof hindrance === 'string' || hindrance === null)
  return isNote ? { isOnControl, recipient, meant, hindrance } : null
}

/**
 * Forgets the note of a page's last keyboard step, so that a note of an earlier step is never taken for the next one's.
 *
 * A keyboard press of the walker (`walk-actions.ts`) calls it before it arms its step.
 *
 * @param page - The page.
 *
 * @example
 * ```ts
 * forgetKeyNote(page)
 * ```
 */
export function forgetKeyNote(page: Page): void {
  keyNotes.delete(page)
}

/**
 * Takes the note of a keyboard step's key that the page handed to the runner as the key came (`walkKeyNoted`, which
 * {@link prepareWalkPage} exposes to the page): it outlives the document it was taken in, also one that the key itself
 * replaced.
 *
 * A keyboard press of the walker (`walk-actions.ts`) calls it once its key is pressed.
 *
 * @param page - The page.
 * @returns The note, or `undefined` when none came: the key never came to the control's window, or that window went
 * before it came.
 *
 * @example
 * ```ts
 * takeKeyNote(page) // => { isOnControl: false, recipient: 'a.walk-key-link', meant: 'button.stage-tab.pill', hindrance: null }
 * ```
 */
export function takeKeyNote(page: Page): KeyNote | undefined {
  const note = keyNotes.get(page)
  keyNotes.delete(page)
  return note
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
 * Tells whether a request asks for a document of a frame inside the page, not for the page's own or a part of one.
 *
 * {@link tellFrameRequests} asks it of every request the page makes.
 *
 * @param page - The page.
 * @param request - The request.
 * @returns Whether it does: also for a frame Playwright does not know yet, which can only be one inside the page.
 */
function isFrameNavigation(page: Page, request: Request): boolean {
  // A script, a style sheet or a picture is a part of a document, no document of its own
  if (!request.isNavigationRequest()) {
    return false
  }
  try {
    return request.frame() !== page.mainFrame()
  } catch {
    // Playwright has no frame yet for the request: the page's own frame it has from the start
    return true
  }
}

/**
 * Tells the page of each request for a document of one of its frames as the network sees it begin, and as it ends,
 * finished or failed (refused, called off by a later navigation of the frame or by the frame's leaving the page,
 * answered with no content, which every engine reports as a failed request), so that the page waits for the frame's
 * next document while its request is on its way (`walkFramesOnTheirWay`, which the walker's stillness check reads): the
 * frame shows its old document, long loaded, all the while. A request is its own navigation's identity: the page knows
 * it by the number given here, and its end takes away that request only, never a later navigation of the frame to the
 * same address; a navigation called off before it asks the network (at its `navigate` event) has nothing to wait for.
 *
 * {@link prepareWalkPage} calls it before the page loads anything.
 *
 * @param page - The page.
 */
function tellFrameRequests(page: Page): void {
  const told = new WeakMap<
    Request,
    { readonly id: number; readonly begun: Promise<unknown> }
  >()
  let requestsTold = 0
  page.on('request', (request) => {
    // Only a document of a frame inside the page: the page's own is the arrival of another page
    if (!isFrameNavigation(page, request)) {
      return
    }
    requestsTold += 1
    const id = requestsTold
    const begun = page
      .evaluate(
        ([requestId, url]) => {
          const begins: unknown = Reflect.get(window, 'walkFrameRequestBegins')
          // Only a page the walker made ready keeps its frames' requests
          if (typeof begins === 'function') {
            begins(requestId, url)
          }
        },
        [id, request.url()] as const,
      )
      .catch(() => undefined)
    told.set(request, { id, begun })
  })
  const end = (request: Request): void => {
    const known = told.get(request)
    // A request the page was never told of has nothing to take away
    if (known === undefined) {
      return
    }
    told.delete(request)
    // The end comes after the beginning it takes away, in the page too
    known.begun
      .then(async () =>
        page.evaluate((requestId) => {
          const ends: unknown = Reflect.get(window, 'walkFrameRequestEnds')
          // Only a page the walker made ready keeps its frames' requests
          if (typeof ends === 'function') {
            ends(requestId)
          }
        }, known.id),
      )
      .catch(() => undefined)
  }
  page.on('requestfinished', end)
  page.on('requestfailed', end)
}

/**
 * Makes a page ready for walking: its errors and console errors are written down, its clipboard is the walker's
 * stand-in (which accepts, refuses, or keeps its answer until {@link refuseWaitingCopies}, as `walkClipboardAnswer`
 * says), it notes when it last scrolled and when it last moved at all (`walkLastScrollAt`, `walkLastMotionAt`: its own
 * start, its load, a scroll, or the end of a CSS transition or animation, for the walker's stillness check), with what
 * moves in a frame of the same origin (the specimen on the stage: its start, its load, its scrolls and the ends of its
 * transitions and animations) noted in the page as a movement of its own, and a navigation of one of its frames noted
 * as a movement the moment it is asked for, and waited for while its request is on its way ({@link tellFrameRequests},
 * `walkFramesOnTheirWay`: the frame shows its old document, long loaded, all the while). Its window hears a keyboard
 * press of the walker first: a listener in the capture phase, added before any script of the page, hands each key the
 * browser delivers to the step that waits for one (`walkKeyStep`), and the step's note of its key to the runner at once,
 * through a function the walker exposes to the page (`walkKeyNoted`, read by {@link takeKeyNote}), so that a key that
 * loads another document takes nothing of the note along. Each variant's texts are read from the site.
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
    // Only an error of the console is reported; the page may log and warn as it likes
    if (message.type() === 'error') {
      errors.push(message.text())
    }
  })
  // A navigation of a frame that ends without a document of its own leaves no trace in the page in every engine
  // (Firefox and WebKit keep the old document), nor does one whose document is still on its way: the network tells of
  // both
  tellFrameRequests(page)
  // The note of a keyboard step's key, handed over by the page's own window as the key comes
  await page.exposeBinding('walkKeyNoted', ({ frame }, value: unknown) => {
    const note = readKeyNote(value)
    // Only the page's own window notes a key, and only a note counts
    if (frame === page.mainFrame() && note !== null) {
      keyNotes.set(page, note)
    }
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
    // A navigation of a frame goes on while its request is on its way, which the network tells of
    // (`tellFrameRequests`): the frame shows its old document, long loaded, all the while. The page keeps each request
    // by the number it was told it under, and lets it go only when told that very request has ended. A frame put into
    // the page is a movement from that moment on all the same: its first document, an empty one, notes its start as
    // every document does, at once or as the walker first looks at it
    if (holder === window) {
      const requests = new Map<number, string>()
      Reflect.set(
        window,
        'walkFrameRequestBegins',
        (id: number, url: string): void => {
          requests.set(id, url)
        },
      )
      Reflect.set(window, 'walkFrameRequestEnds', (id: number): void => {
        requests.delete(id)
      })
      Reflect.set(window, 'walkFramesOnTheirWay', (): string[] => [
        ...requests.values(),
      ])
    }
    // A keyboard press of the walker hears its key before anything of the page can: on the window, in the capture
    // phase, added here before any script of the page runs, and only a key the browser itself delivered. A step arms it
    // with what it means to press (`walkKeyStep`, which `walk-actions.ts` sets), and the note the step takes of its key
    // goes to the runner at once (`walkKeyNoted`, exposed by the walker), before the key's own work can replace the
    // document: a key that goes astray and loads another document takes nothing of it along
    if (holder === window) {
      addEventListener(
        'keydown',
        (event) => {
          const step: unknown = Reflect.get(window, 'walkKeyStep')
          const noted: unknown = Reflect.get(window, 'walkKeyNoted')
          // Only the browser's own key, while a step listens for one and the runner hears its note
          if (
            event.isTrusted &&
            typeof step === 'function' &&
            typeof noted === 'function'
          ) {
            const note: unknown = step(event)
            // The step's key, the first time it comes
            if (note !== null) {
              noted(note)
            }
          }
        },
        { capture: true },
      )
    }
    // A frame's document notes each later navigation of the frame to another document the moment it is asked for (its
    // address set anew, `location.replace`, a link inside it), before the network has seen the request
    if (holder !== window && 'navigation' in window) {
      navigation.addEventListener('navigate', (event) => {
        // A move inside the document keeps it
        if (!event.destination.sameDocument) {
          noteMotion()
        }
      })
    }
    const waiting: (() => void)[] = []
    Reflect.set(window, 'walkRefuse', (): number => {
      const refusals = waiting.splice(0)
      // Each copy still waiting for its answer is refused now, in the order it was asked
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
          // A clipboard that accepts takes the text at once, and the walk reads it back as what was copied
          if (answer === 'accept') {
            Reflect.set(window, 'walkClipboardText', text)
            return undefined
          }
          return new Promise((_, reject) => {
            const refuse = (): void => {
              reject(new DOMException('refused', 'NotAllowedError'))
            }
            // A late answer keeps its refusal until the walker gives it; any other answer refuses at once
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
