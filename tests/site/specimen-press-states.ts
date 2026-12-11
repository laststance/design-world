import { expect } from '@playwright/test'
import type { Frame, Page } from '@playwright/test'

import { builtAddresses } from './built-pages.ts'
import { openSpecimen } from './specimen-feedback.ts'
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
 * #657). {@link readPressStates} reads one specimen page in all of them, with one mouse or one finger.
 */

/** The time the entry page's stage has to show its running specimen: the page, the specimen's frame and its script. */
const STAGE_READY_MS = 15_000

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
 * stage, where "Operate the specimen" lies. The stage's view then stands in the middle of the window.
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
  await expect(view).toHaveAttribute('data-phase', 'ready', {
    timeout: STAGE_READY_MS,
  })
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
  await expect(view).toHaveAttribute('data-entered', '')
  const handle = await page.locator('iframe.stage-frame').elementHandle()
  const specimen = await handle?.contentFrame()
  // A frame that holds no document is no specimen
  if (specimen === null || specimen === undefined) {
    throw new Error(`${address}: the stage's frame holds no document`)
  }
  await expect(specimen.locator('html')).toHaveAttribute(
    'data-specimen-ready',
    '',
  )
  return specimen
}

/**
 * The surface of an entry's stage: the specimen's document is the stage's frame, drawn where the frame stands in the
 * page and at its scale; a scroll that the specimen's own reads carry out to the page is put back; and a point that a
 * part of the page around the frame covers is no press on the specimen.
 *
 * {@link readPressStates} reads the entry's stage through it, and `specimen-presses.spec.ts` a page it builds around a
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
 * The groups of states a test of the sweep reads, each in a test of its own: one page with sixty choices (the tea shelf)
 * took 175s to be read in every state, past the 200s of a part of five pages, so the states are cut into three groups
 * whose tests run side by side.
 *
 * - `arrival-and-foot`: the links and the controls on arrival, and the controls whose press sent the focus elsewhere
 *   near the window's foot.
 * - `turn-and-end`: the controls in turn, and, for a page that scrolls, at the page's end.
 * - `stage`: the entry's stage, after a read of the page's arrival that finds what the stage presses.
 */
export type StateGroup = 'arrival-and-foot' | 'turn-and-end' | 'stage'

/** Every group, in the order the sweep's tests name them. */
export const STATE_GROUPS: readonly StateGroup[] = [
  'arrival-and-foot',
  'turn-and-end',
  'stage',
]

/**
 * Reads the presses of one specimen page in the states of one group ({@link StateGroup}), on its own page or in its
 * entry's stage, with one mouse or one finger.
 *
 * - On its own page: the links and the controls on arrival; the controls in turn; the controls whose press sent the
 *   focus elsewhere near the window's foot; and, for a page that scrolls, the controls at the page's end.
 * - In the stage, whose frame is a window of its own inside the entry page: the links that lead to a place (the
 *   specimen's own top is called off), and the controls whose press sent the focus elsewhere, on arrival and near the
 *   frame's foot: those are the presses a browser answers with a scroll, which in a frame it carries out to the page.
 *
 * `specimen-presses.spec.ts` calls it for each page of a part, once for each group.
 *
 * @param page - The browser's page, in the window and with the touch screen the mode needs.
 * @param address - The specimen's page, from the build's own files.
 * @param mode - A mouse or a finger.
 * @param group - The states read.
 * @returns One line for each fault, with the address, the device, the place and the state; none for a specimen whose
 * presses move nothing.
 *
 * @example
 * ```ts
 * await readPressStates(page, '/specimens/alert--states', 'mouse', 'arrival-and-foot')
 * // => ['/specimens/alert--states (mouse, page, arrival): pressing button.x "Dismiss" scrolls ...']
 * ```
 */
export async function readPressStates(
  page: Page,
  address: string,
  mode: PressMode,
  group: StateGroup,
): Promise<string[]> {
  const onPage = pageSurface(page)
  const openPage = async (): Promise<void> => {
    await openSpecimen(page, address)
  }
  const links = await readPresses(onPage, openPage, 'links', mode, 'arrival', {
    kind: 'every',
  })
  // In turn and at the end need no read of the controls on arrival
  if (group === 'turn-and-end') {
    return readLaterStates(onPage, openPage, address, mode, [
      { kind: 'controls', state: 'in-turn', pick: { kind: 'every' } },
      ...(links.hasEnd
        ? [
            {
              kind: 'controls',
              state: 'at-the-end',
              pick: { kind: 'every' },
            } as const,
          ]
        : []),
    ])
  }
  const controls = await readPresses(
    onPage,
    openPage,
    'controls',
    mode,
    'arrival',
    { kind: 'every' },
  )
  // The stage presses what the page's arrival found, and says only its own faults
  if (group === 'stage') {
    return readStage(page, address, mode, {
      placeLinks: links.placeLinks,
      focusSenders: controls.focusSenders,
    })
  }
  return [
    ...[...links.faults, ...controls.faults].map(
      (fault) => `${address} (${mode}, page, arrival): ${fault}`,
    ),
    ...(await readLaterStates(
      onPage,
      openPage,
      address,
      mode,
      controls.focusSenders.length > 0
        ? [
            {
              kind: 'controls',
              state: 'near-the-foot',
              pick: { kind: 'described', descriptions: controls.focusSenders },
            },
          ]
        : [],
    )),
  ]
}

/**
 * Reads the page in states after its arrival, each on a fresh load.
 *
 * {@link readPressStates} calls it for in turn and the end, and for near the foot.
 *
 * @param onPage - The page's own surface.
 * @param openPage - Opens the page afresh.
 * @param address - The specimen's page.
 * @param mode - A mouse or a finger.
 * @param reads - The states read, with what is pressed in each.
 * @returns One line for each fault.
 */
async function readLaterStates(
  onPage: PressSurface,
  openPage: () => Promise<void>,
  address: string,
  mode: PressMode,
  reads: readonly StateRead[],
): Promise<string[]> {
  const faults: string[] = []
  // Each later state of the page, on a fresh load
  for (const { kind, state, pick } of reads) {
    const read = await readPresses(onPage, openPage, kind, mode, state, pick)
    faults.push(
      ...read.faults.map(
        (fault) => `${address} (${mode}, page, ${state}): ${fault}`,
      ),
    )
  }
  return faults
}

/**
 * Reads the presses of one specimen in its entry's stage: the links that lead to a place, and the controls whose press
 * sent the focus elsewhere on its own page, on arrival and near the frame's foot. Those are the presses a browser
 * answers with a scroll, which in a frame it carries out to the page around it.
 *
 * {@link readPressStates} calls it for the group `stage`, after the page's arrival.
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
      ? ([
          { kind: 'controls', state: 'arrival', pick: senders },
          { kind: 'controls', state: 'near-the-foot', pick: senders },
        ] as const)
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
