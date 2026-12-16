import type { Frame, Page } from '@playwright/test'

import { waitForArrivalToEnd } from './arrival-settled.ts'
import { builtAddresses } from './built-pages.ts'
import { pageSurface, readPresses } from './specimen-presses.ts'
import type {
  PressKind,
  PressMode,
  PressPick,
  PressState,
  PressSurface,
} from './specimen-presses.ts'

/**
 * The states a specimen's presses are read in, and the two places a specimen runs: its own page, and the stage of its
 * entry page (`DESIGN.md`, "A press moves nothing under the pointer", which holds in every state of a specimen; issue
 * #657). {@link readArrivalPresses} reads one specimen page on arrival and in its entry's stage, and
 * {@link readInTurnPresses} in turn, each with one mouse or one finger.
 */

/** The time the entry page's stage has to show its running specimen: the page, the specimen's frame and its script. */
const STAGE_READY_MS = 15_000

/** The time a specimen page has to run its specimen once it has loaded, as `specimen-feedback.ts` gives it. */
const SPECIMEN_READY_MS = 15_000

/** The time the stage has to let the reader in, and its specimen to say it is ready: Playwright's `expect` gave 5s. */
const ENTER_MS = 5000

/** A mark that a page sets on an element once a step of it is over: the element, the attribute and its value. */
interface Mark {
  /** The element, by a selector. */
  readonly selector: string
  /** The attribute it takes. */
  readonly attribute: string
  /** The value the attribute takes. */
  readonly value: string
}

/**
 * Waits until an element of a document carries a mark ({@link Mark}), by the document's own `MutationObserver`, so that
 * the read goes on as soon as the page sets it. Playwright's `expect` and `waitForSelector` ask again 0, 20, 50, 100 and
 * 100ms apart and then every 500ms, so a specimen page that was ready about 400ms after it loaded was seen ready 500ms
 * later: the part of the press sweep that holds the tabbed table, the lightbox and the rule editor opens some 70 pages
 * and stages, and in WebKit on CI it ran past its 200s (#868).
 *
 * {@link openSpecimenPage} and {@link openStage} call it after each load.
 *
 * @param target - The page, or the stage's frame.
 * @param mark - The mark to wait for.
 * @param timeoutMs - The longest to wait, in ms.
 * @throws When the mark has not come within the time, or the document went away.
 *
 * @example
 * ```ts
 * await untilMarked(page, { selector: 'html', attribute: 'data-specimen-ready', value: '' }, 15_000)
 * ```
 */
async function untilMarked(
  target: Page | Frame,
  mark: Mark,
  timeoutMs: number,
): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(
        new Error(
          `${mark.selector} took no ${mark.attribute}="${mark.value}" within ${String(timeoutMs)}ms`,
        ),
      )
    }, timeoutMs)
  })
  const marked = target.evaluate(async ({ selector, attribute, value }) => {
    await new Promise<void>((resolve) => {
      const isMarked = (): boolean =>
        document.querySelector(selector)?.getAttribute(attribute) === value
      // A mark that is there already ends the wait at once
      if (isMarked()) {
        resolve()
        return
      }
      const watch = new MutationObserver(() => {
        // Each change of the document is a chance that the mark has come
        if (isMarked()) {
          watch.disconnect()
          resolve()
        }
      })
      watch.observe(document, {
        attributes: true,
        attributeFilter: [attribute],
        childList: true,
        subtree: true,
      })
    })
  }, mark)
  try {
    await Promise.race([marked, late])
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Opens a specimen page and waits until its specimen runs ({@link untilMarked}): what `specimen-feedback.ts` does to open
 * one, without the half second that its `expect` loses on each load.
 *
 * {@link readArrivalPresses} and {@link readInTurnPresses} call it for each load of a specimen's own page.
 *
 * @param page - The browser's page.
 * @param address - The specimen's page.
 * @throws When the specimen does not say it is ready.
 */
async function openSpecimenPage(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await untilMarked(
    page,
    { selector: 'html', attribute: 'data-specimen-ready', value: '' },
    SPECIMEN_READY_MS,
  )
}

/**
 * The entry page of each entry the build holds, by the entry's id: `/atlas/<area>/<entry>`, read from the build's own
 * pages, so that the stage of a variant is opened where a reader opens it.
 */
const ENTRY_PAGES: ReadonlyMap<string, string> = new Map(
  builtAddresses('.html')
    .map((address) => /^\/atlas\/[^/]+\/(?<entry>[^/]+)$/u.exec(address))
    .filter((found) => found?.groups?.entry !== undefined)
    .map((found): [string, string] => [
      found?.groups?.entry ?? '',
      found?.[0] ?? '',
    ]),
)

/**
 * Gives the entry page whose stage shows a specimen page's variant: the page of the entry the variant's id begins with,
 * with the variant chosen in its address.
 *
 * @param address - The specimen's page, `/specimens/<entry>--<variant>`.
 * @returns The entry page's address with `?variant=`, or none for an open state (`?state=`), which no stage shows, or
 * a variant of an entry the build has no page for.
 *
 * @example
 * ```ts
 * stageAddressOf('/specimens/alert--states') // => '/atlas/components/alert?variant=alert--states'
 * ```
 */
export function stageAddressOf(address: string): string | null {
  const variant = /^\/specimens\/(?<id>[^?]+)$/u.exec(address)?.groups?.id
  const entryPage =
    variant === undefined
      ? undefined
      : ENTRY_PAGES.get(variant.slice(0, variant.indexOf('--')))
  return variant === undefined || entryPage === undefined
    ? null
    : `${entryPage}?variant=${variant}`
}

/**
 * Makes one press at the middle of a box, with the device the reader has.
 *
 * @param page - The browser's page.
 * @param mode - A mouse's click or a finger's tap.
 * @param box - The box, in px of the page's window.
 */
async function pressBox(
  page: Page,
  mode: PressMode,
  box: { x: number; y: number; width: number; height: number },
): Promise<void> {
  const leftPx = box.x + box.width / 2
  const topPx = box.y + box.height / 2
  // A finger taps, and a mouse clicks
  if (mode === 'finger') {
    await page.touchscreen.tap(leftPx, topPx)
    return
  }
  await page.mouse.click(leftPx, topPx)
}

/**
 * Opens an entry page with a variant on its stage and lets the reader in the way a reader comes in: a press on the
 * stage, where "Operate the specimen" lies. The stage's view then stands in the middle of the window. The page's arrival
 * has ended first ({@link waitForArrivalToEnd}): its blocks rise 28px over the first second, and a stage still rising
 * moved under a first press, which the read named as a scroll of the page around the specimen (the lightbox's 25px in
 * WebKit here, and in WebKit on CI the colour palette's "Light" and the parallax hero's "One image" 18px, #880). The
 * half second that `expect` lost before the stage was seen ready had mostly hidden it.
 *
 * @param page - The browser's page.
 * @param address - The entry page, with `?variant=`.
 * @param mode - How the reader presses.
 * @returns The stage's frame, with the specimen running and the reader in it.
 * @throws When the stage shows no running specimen, or does not let the reader in.
 */
async function openStage(
  page: Page,
  address: string,
  mode: PressMode,
): Promise<Frame> {
  await page.goto(address)
  const view = page.locator('.stage-view')
  await untilMarked(
    page,
    { selector: '.stage-view', attribute: 'data-phase', value: 'ready' },
    STAGE_READY_MS,
  )
  await waitForArrivalToEnd(page)
  await view.evaluate((element) => {
    element.scrollIntoView({ block: 'center', behavior: 'instant' })
  })
  const operate = page.getByRole('button', { name: 'Operate the specimen' })
  const box = await operate.boundingBox()
  // A stage with nothing to let the reader in is no stage to press in
  if (box === null) {
    throw new Error(`${address}: the stage has no "Operate the specimen"`)
  }
  await pressBox(page, mode, box)
  await untilMarked(
    page,
    { selector: '.stage-view', attribute: 'data-entered', value: '' },
    ENTER_MS,
  )
  const handle = await page.locator('iframe.stage-frame').elementHandle()
  const specimen = await handle?.contentFrame()
  // A frame that holds no document is no specimen
  if (specimen === null || specimen === undefined) {
    throw new Error(`${address}: the stage's frame holds no document`)
  }
  await untilMarked(
    specimen,
    { selector: 'html', attribute: 'data-specimen-ready', value: '' },
    ENTER_MS,
  )
  return specimen
}

/**
 * The surface of an entry's stage: the specimen's document is the stage's frame, drawn where the frame stands in the
 * page and at its scale; a scroll that the specimen's own reads carry out to the page is put back; and a point that a
 * part of the page around the frame covers is no press on the specimen.
 *
 * {@link readArrivalPresses} reads the entry's stage through it, and `specimen-presses.spec.ts` a page it builds around a
 * frame of the same class.
 *
 * @param page - The browser's page, which shows the entry page.
 * @param current - The stage's frame as it stands now (a fresh one after each opening).
 * @returns The surface.
 *
 * @example
 * ```ts
 * await readPresses(stageSurface(page, () => frame), open, 'links', 'mouse', 'arrival', { kind: 'places' })
 * ```
 */
export function stageSurface(page: Page, current: () => Frame): PressSurface {
  return {
    page,
    specimen: current,
    windowPlace: async () =>
      page.locator('iframe.stage-frame').evaluate((frame) => {
        const box = frame.getBoundingClientRect()
        const inner =
          frame instanceof HTMLIFrameElement
            ? (frame.contentWindow?.innerWidth ?? box.width)
            : box.width
        return {
          leftPx: box.left,
          topPx: box.top,
          scale: box.width / inner,
          pageScrollTopPx: window.scrollY,
        }
      }),
    holdPageAround: async (scrollTopPx: number): Promise<void> => {
      await page.evaluate((top) => {
        window.scrollTo({ top, behavior: 'instant' })
      }, scrollTopPx)
    },
    reaches: async (point) =>
      page.evaluate(
        ({ leftPx, topPx }) =>
          document
            .elementFromPoint(leftPx, topPx)
            ?.matches('iframe.stage-frame') ?? false,
        point,
      ),
  }
}

/** One read of a specimen: what is pressed, in which state, and which of them. */
interface StateRead {
  readonly kind: PressKind
  readonly state: PressState
  readonly pick: PressPick
}

/**
 * Reads the presses of one specimen page on arrival (the `'arrival'` state of {@link PressState}), on its own page and
 * in its entry's stage, with one mouse or one finger.
 *
 * - On its own page: the links and the controls on arrival.
 * - In the stage, whose frame is a window of its own inside the entry page: the links that lead to a place (the
 *   specimen's own top is called off), and the controls whose press sent the focus elsewhere, on arrival: those are the
 *   presses a browser answers with a scroll, which in a frame it carries out to the page. Which they are, the reads on
 *   the page say, so the stage is read after them, in the same test.
 *
 * Each read opens its page afresh, so the reads of a page in turn ({@link readInTurnPresses}) stand in a test of their
 * own: the two in one test took up to 162 s of the 200 s of a part of five pages in WebKit on CI, the tea shelf's walk
 * in turn alone 49 s on the development machine (#1061). `specimen-presses.spec.ts` calls it for each page of a part.
 *
 * @param page - The browser's page, in the window and with the touch screen the mode needs.
 * @param address - The specimen's page, from the build's own files.
 * @param mode - A mouse or a finger.
 * @returns One line for each fault, with the address, the device, the place and the state; none for a specimen whose
 * presses move nothing.
 *
 * @example
 * ```ts
 * await readArrivalPresses(page, '/specimens/alert--states', 'mouse')
 * // => ['/specimens/alert--states (mouse, page, arrival): pressing button.x "Dismiss" scrolls ...']
 * ```
 */
export async function readArrivalPresses(
  page: Page,
  address: string,
  mode: PressMode,
): Promise<string[]> {
  const onPage = pageSurface(page)
  const openPage = async (): Promise<void> => {
    await openSpecimenPage(page, address)
  }
  const links = await readPresses(onPage, openPage, 'links', mode, 'arrival', {
    kind: 'every',
  })
  const controls = await readPresses(
    onPage,
    openPage,
    'controls',
    mode,
    'arrival',
    { kind: 'every' },
  )
  return [
    ...[...links.faults, ...controls.faults].map(
      (fault) => `${address} (${mode}, page, arrival): ${fault}`,
    ),
    ...(await readStage(page, address, mode, {
      placeLinks: links.placeLinks,
      focusSenders: controls.focusSenders,
    })),
  ]
}

/**
 * Reads the presses of one specimen page in turn (the `'in-turn'` state of {@link PressState}) on its own page, with
 * one mouse or one finger: each control on the page the presses before it left, a group of choices there and back,
 * and what a press brings next.
 *
 * The walk opens the page afresh and needs nothing of the reads on arrival ({@link readArrivalPresses}), so it is a
 * test of its own. `specimen-presses.spec.ts` calls it for each page of a part.
 *
 * @param page - The browser's page, in the window and with the touch screen the mode needs.
 * @param address - The specimen's page, from the build's own files.
 * @param mode - A mouse or a finger.
 * @returns One line for each fault, with the address, the device, the place and the state; none for a specimen whose
 * presses move nothing.
 *
 * @example
 * ```ts
 * await readInTurnPresses(page, '/specimens/list--resource-list-with-undo', 'mouse')
 * // => ['/specimens/list--resource-list-with-undo (mouse, page, in-turn): pressing button "Undo" moves ...']
 * ```
 */
export async function readInTurnPresses(
  page: Page,
  address: string,
  mode: PressMode,
): Promise<string[]> {
  const inTurn = await readPresses(
    pageSurface(page),
    async (): Promise<void> => {
      await openSpecimenPage(page, address)
    },
    'controls',
    mode,
    'in-turn',
    { kind: 'every' },
  )
  return inTurn.faults.map(
    (fault) => `${address} (${mode}, page, in-turn): ${fault}`,
  )
}

/**
 * Reads the presses of one specimen in its entry's stage: the links that lead to a place, and the controls whose press
 * sent the focus elsewhere on its own page, on arrival. Those are the presses a browser answers with a scroll, which in
 * a frame it carries out to the page around it.
 *
 * {@link readArrivalPresses} calls it after the reads on the page.
 *
 * @param page - The browser's page.
 * @param address - The specimen's page.
 * @param mode - A mouse or a finger.
 * @param found - How many links lead to a place, and the descriptions of the controls that sent the focus elsewhere.
 * @returns One line for each fault, none for a stage whose presses move nothing or a variant that no stage shows.
 */
async function readStage(
  page: Page,
  address: string,
  mode: PressMode,
  found: { placeLinks: number; focusSenders: readonly string[] },
): Promise<string[]> {
  const stage = stageAddressOf(address)
  const senders: PressPick = {
    kind: 'described',
    descriptions: found.focusSenders,
  }
  const stageReads: StateRead[] = [
    ...(found.placeLinks > 0
      ? [{ kind: 'links', state: 'arrival', pick: { kind: 'places' } } as const]
      : []),
    ...(found.focusSenders.length > 0
      ? [{ kind: 'controls', state: 'arrival', pick: senders } as const]
      : []),
  ]
  // A variant that no stage shows, or one with no press a browser answers with a scroll, is not read in a stage
  if (stage === null || stageReads.length === 0) {
    return []
  }
  let frame: Frame | null = null
  const openTheStage = async (): Promise<void> => {
    frame = await openStage(page, stage, mode)
  }
  const inStage = stageSurface(page, () => {
    // The frame is there once the stage has been opened
    if (frame === null) {
      throw new Error(`${stage}: the stage was read before it was opened`)
    }
    return frame
  })
  const faults: string[] = []
  // Each read of the stage, on a fresh load of the entry page
  for (const { kind, state, pick } of stageReads) {
    const read = await readPresses(
      inStage,
      openTheStage,
      kind,
      mode,
      state,
      pick,
    )
    faults.push(
      ...read.faults.map(
        (fault) => `${address} (${mode}, stage, ${state}): ${fault}`,
      ),
    )
  }
  return faults
}
