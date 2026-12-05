import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import {
  isAtRest,
  isPageStill,
  observe,
  SCROLL_QUIET_MS,
  SETTLED_MS,
} from './walk-check.ts'
import { prepareWalkPage } from './walk-page.ts'

/**
 * Waits until the stage runs its specimen.
 *
 * @param page - The page.
 */
async function stageReady(page: Page): Promise<void> {
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
    { timeout: 15_000 },
  )
}

/** A picture of one pixel, as a PNG, for the pages below that wait for a picture before they are loaded. */
const PIXEL_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
)

/** How late the slow picture comes: longer than the quiet time the walker asks of a page ({@link SETTLED_MS}). */
const SLOW_PICTURE_MS = 500

/**
 * How long the walker waits for a page to be still while the server holds back a frame's document, or an answer
 * without one: well over the quiet time it asks of a page ({@link SETTLED_MS}).
 */
const HELD_DOCUMENT_MS = 1000

/** How long the walker waits for a page to be still after any step before it says what still moves. */
const STEP_STILLNESS_MS = 4000

/**
 * How long a fade lasts that must still be running when the walker says what moves: longer than the walker's wait for a
 * page to be still ({@link STEP_STILLNESS_MS}) and than every look it takes before, on any machine. A fade of a few
 * seconds was over by the time of the last look, on a machine that took a few seconds more for the looks before it.
 */
const OUTLASTING_FADE_MS = 600_000

// What the walker waits for before it judges a page is a rule of its own: these hold it to what the page does with
// motion, where a scroll and a switch of the stage take their time
test.use({
  reducedMotion: 'no-preference',
  viewport: { width: 1280, height: 720 },
})

test('the walker calls a page still only once its smooth scroll is over, not while the page scrolls', async ({
  page,
}) => {
  // Arrange
  await prepareWalkPage(page)
  await page.goto('/atlas/components/drawer')
  await stageReady(page)
  await page.waitForFunction(isPageStill, SETTLED_MS)

  // Act
  await page.evaluate(() => {
    window.scrollTo({
      top: document.documentElement.scrollHeight,
      behavior: 'smooth',
    })
  })
  // A browser can begin a smooth scroll a few frames after it is asked for
  await page.waitForFunction(() => window.scrollY > 0)
  // The quiet time the walker asks of a page before it calls it still, wherever it judges one
  const isStillWhileScrolling = await page.evaluate(isPageStill, SETTLED_MS)
  await page.waitForFunction(isPageStill, SETTLED_MS)

  // Assert
  expect([
    isStillWhileScrolling,
    await page.evaluate(
      () =>
        Math.ceil(window.scrollY + window.innerHeight) >=
        document.documentElement.scrollHeight,
    ),
  ]).toEqual([false, true])
})

test('a fade that begins as a scroll ends, as the hover Firefox gives what the scroll carried under the pointer, has its time: the walker does not call it still moving once it is over', async ({
  page,
}) => {
  // Arrange
  await prepareWalkPage(page)
  await page.goto('/atlas/components/drawer')
  await stageReady(page)
  await page.waitForFunction(isPageStill, SETTLED_MS)
  // The first look at the page once its scroll is over starts a fade of the "Operate" label, 400ms long: the look
  // itself still finds the page before it, as the walker's first look after a scroll does in Firefox
  await page.evaluate((quietMs) => {
    const pill = document.querySelector<HTMLElement>(
      '.stage-operate .stage-pill',
    )
    const getAnimations = document.getAnimations.bind(document)
    let hasFaded = false
    document.getAnimations = () => {
      const animations = getAnimations()
      const lastScrollAt: unknown = Reflect.get(window, 'walkLastScrollAt')
      const isScrollOver =
        typeof lastScrollAt === 'number' &&
        performance.now() - lastScrollAt >= quietMs
      // Once, at the first look after the scroll
      if (!hasFaded && isScrollOver) {
        hasFaded = true
        pill?.style.setProperty('transition', 'opacity 400ms linear')
        pill?.style.setProperty('opacity', '1')
      }
      return animations
    }
  }, SCROLL_QUIET_MS)

  // Act
  await page.evaluate(() => {
    window.scrollTo({
      top: document.documentElement.scrollHeight,
      behavior: 'smooth',
    })
  })
  await page.waitForFunction(() => window.scrollY > 0)
  const { moving } = await observe(page)

  // Assert
  expect([
    moving,
    await page
      .locator('.stage-operate .stage-pill')
      .evaluate((pill) => getComputedStyle(pill).opacity),
  ]).toEqual([[], '1'])
})

test('a fade that begins as a scroll ends and outlasts the time a movement may take is reported as still moving, not taken for a page at rest', async ({
  page,
}) => {
  // Arrange
  await prepareWalkPage(page)
  await page.goto('/atlas/components/drawer')
  await stageReady(page)
  await page.waitForFunction(isPageStill, SETTLED_MS)
  // The first look at the page once its scroll is over starts a fade of the "Operate" label that lasts six seconds
  await page.evaluate((quietMs) => {
    const pill = document.querySelector<HTMLElement>(
      '.stage-operate .stage-pill',
    )
    const getAnimations = document.getAnimations.bind(document)
    let hasFaded = false
    document.getAnimations = () => {
      const animations = getAnimations()
      const lastScrollAt: unknown = Reflect.get(window, 'walkLastScrollAt')
      const isScrollOver =
        typeof lastScrollAt === 'number' &&
        performance.now() - lastScrollAt >= quietMs
      // Once, at the first look after the scroll
      if (!hasFaded && isScrollOver) {
        hasFaded = true
        pill?.style.setProperty('transition', 'opacity 6s linear')
        pill?.style.setProperty('opacity', '1')
      }
      return animations
    }
  }, SCROLL_QUIET_MS)

  // Act
  await page.evaluate(() => {
    window.scrollTo({
      top: document.documentElement.scrollHeight,
      behavior: 'smooth',
    })
  })
  await page.waitForFunction(() => window.scrollY > 0)
  const { moving } = await observe(page)

  // Assert
  expect(moving).toEqual(['opacity on span.stage-pill.pill'])
})

test('what begins only once the page has stayed still for the whole time is left to the next step, not taken for a movement that never ended', async ({
  page,
}) => {
  // Arrange
  await prepareWalkPage(page)
  await page.goto('/atlas/components/drawer')
  await stageReady(page)
  // The first look at the page once it has stayed still for the whole time starts a fade of the "Operate" label: the
  // look itself still finds the page before it
  await page.evaluate((settledMs) => {
    const pill = document.querySelector<HTMLElement>(
      '.stage-operate .stage-pill',
    )
    const getAnimations = document.getAnimations.bind(document)
    let hasFaded = false
    document.getAnimations = () => {
      const animations = getAnimations()
      const lastMotionAt: unknown = Reflect.get(window, 'walkLastMotionAt')
      const isSettled =
        typeof lastMotionAt === 'number' &&
        performance.now() - lastMotionAt >= settledMs
      // Once, at the first look that finds the page settled after the scroll
      if (!hasFaded && isSettled) {
        hasFaded = true
        pill?.style.setProperty('transition', 'opacity 400ms linear')
        pill?.style.setProperty('opacity', '1')
      }
      return animations
    }
  }, SETTLED_MS)

  // Act
  await page.evaluate(() => {
    window.scrollTo({
      top: document.documentElement.scrollHeight,
      behavior: 'smooth',
    })
  })
  await page.waitForFunction(() => window.scrollY > 0)
  const { moving } = await observe(page)

  // Assert
  expect(moving).toEqual([])
})

test('a page just loaded is not called still before a fade that begins a moment after its load has run', async ({
  page,
}) => {
  // Arrange
  await prepareWalkPage(page)
  // A page that starts a fade 100ms after its load: until then nothing on it moves, and nothing has
  await page.route('**/walk-fresh-page', async (route) => {
    await route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><title>Fresh</title><p>Fresh</p><script>
        addEventListener('load', () => {
          setTimeout(() => {
            window.walkFade = document.querySelector('p').animate([{ opacity: 1 }, { opacity: 0.5 }], 400)
          }, 100)
        })
      </script>`,
    })
  })

  // Act
  await page.goto('/walk-fresh-page')
  await page.waitForFunction(isPageStill, SETTLED_MS)

  // Assert
  expect(
    await page.evaluate(() => {
      const fade: unknown = Reflect.get(window, 'walkFade')
      return fade instanceof Animation ? fade.playState : 'not begun'
    }),
  ).toBe('finished')
})

test('a document loaded anew in a frame of a page long at rest, as a specimen the stage switches to, is not called still before a fade that begins a moment after its load has run', async ({
  page,
}) => {
  // Arrange
  await prepareWalkPage(page)
  // A page with a frame of its own origin, and two documents for the frame: a quiet one, and one that starts a fade
  // 150ms after its load, until when nothing in it moves
  await page.route('**/walk-framed-page', async (route) => {
    await route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><title>Framed</title><iframe src="/walk-quiet-frame"></iframe>',
    })
  })
  await page.route('**/walk-quiet-frame', async (route) => {
    await route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><p>Quiet</p>',
    })
  })
  await page.route('**/walk-fading-frame', async (route) => {
    await route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><p>Fading</p><script>
        addEventListener('load', () => {
          setTimeout(() => {
            window.walkFade = document.querySelector('p').animate([{ opacity: 1 }, { opacity: 0.5 }], 400)
          }, 150)
        })
      </script>`,
    })
  })
  await page.goto('/walk-framed-page')
  await page.waitForFunction(isPageStill, SETTLED_MS)

  // Act
  // The frame's document is replaced long after the page came to rest, and the walker looks once the new one is there
  await page.locator('iframe').evaluate((frame) => {
    frame.setAttribute('src', '/walk-fading-frame')
  })
  // Looked for at every frame the browser draws, so that the walker looks well before the fade begins
  await page.waitForFunction(
    () =>
      document.querySelector('iframe')?.contentDocument?.querySelector('p')
        ?.textContent === 'Fading',
    undefined,
    { polling: 'raf' },
  )
  await page.waitForFunction(isPageStill, SETTLED_MS)

  // Assert
  expect(
    await page
      .locator('iframe')
      .contentFrame()
      .locator('p')
      .evaluate(() => {
        const fade: unknown = Reflect.get(window, 'walkFade')
        return fade instanceof Animation ? fade.playState : 'not begun'
      }),
  ).toBe('finished')
})

test('a page whose load a slow picture holds back is not called still before a fade that begins a moment after its load has run', async ({
  page,
}) => {
  // Arrange
  await prepareWalkPage(page)
  // A page with a picture that comes 500ms late, which holds its load back, and a fade it starts 100ms after its load:
  // until then nothing on it moves
  await page.route('**/walk-slow-picture.png', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, SLOW_PICTURE_MS))
    await route.fulfill({ contentType: 'image/png', body: PIXEL_PNG })
  })
  await page.route('**/walk-slow-page', async (route) => {
    await route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><title>Slow</title><p>Slow</p><img src="/walk-slow-picture.png" alt=""><script>
        addEventListener('load', () => {
          setTimeout(() => {
            window.walkFade = document.querySelector('p').animate([{ opacity: 1 }, { opacity: 0.5 }], 400)
          }, 100)
        })
      </script>`,
    })
  })

  // Act
  await page.goto('/walk-slow-page')
  await page.waitForFunction(isPageStill, SETTLED_MS)

  // Assert
  expect(
    await page.evaluate(() => {
      const fade: unknown = Reflect.get(window, 'walkFade')
      return fade instanceof Animation ? fade.playState : 'not begun'
    }),
  ).toBe('finished')
})

test('a document loaded anew in a frame, whose load a slow picture holds back, is not called still before a fade that begins a moment after its load has run', async ({
  page,
}) => {
  // Arrange
  await prepareWalkPage(page)
  // A page with a frame of its own origin, and two documents for the frame: a quiet one, and one with a picture that
  // comes 500ms late, which holds its load back, and a fade it starts 150ms after its load, until when nothing in it
  // moves
  await page.route('**/walk-framed-page', async (route) => {
    await route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><title>Framed</title><iframe src="/walk-quiet-frame"></iframe>',
    })
  })
  await page.route('**/walk-quiet-frame', async (route) => {
    await route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><p>Quiet</p>',
    })
  })
  await page.route('**/walk-slow-picture.png', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, SLOW_PICTURE_MS))
    await route.fulfill({ contentType: 'image/png', body: PIXEL_PNG })
  })
  await page.route('**/walk-slow-fading-frame', async (route) => {
    await route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><p>Fading</p><img src="/walk-slow-picture.png" alt=""><script>
        addEventListener('load', () => {
          setTimeout(() => {
            window.walkFade = document.querySelector('p').animate([{ opacity: 1 }, { opacity: 0.5 }], 400)
          }, 150)
        })
      </script>`,
    })
  })
  await page.goto('/walk-framed-page')
  await page.waitForFunction(isPageStill, SETTLED_MS)

  // Act
  // The frame's document is replaced long after the page came to rest, and the walker looks once the new one is there
  await page.locator('iframe').evaluate((frame) => {
    frame.setAttribute('src', '/walk-slow-fading-frame')
  })
  // Looked for at every frame the browser draws, so that the walker looks well before the picture comes
  await page.waitForFunction(
    () =>
      document.querySelector('iframe')?.contentDocument?.querySelector('p')
        ?.textContent === 'Fading',
    undefined,
    { polling: 'raf' },
  )
  await page.waitForFunction(isPageStill, SETTLED_MS)

  // Assert
  expect(
    await page
      .locator('iframe')
      .contentFrame()
      .locator('p')
      .evaluate(() => {
        const fade: unknown = Reflect.get(window, 'walkFade')
        return fade instanceof Animation ? fade.playState : 'not begun'
      }),
  ).toBe('finished')
})

test('a frame of a page long at rest given another address, whose document the server holds back, is not called still before that document has come and what it starts once loaded has run', async ({
  page,
}) => {
  // Arrange
  await prepareWalkPage(page)
  // A page with a frame of its own origin, and two documents for the frame: a quiet one, and one that the server holds
  // back until the test lets it go, which starts a fade 150ms after its load, until when nothing in it moves
  let letTheDocumentGo = (): void => undefined
  const isLetGo = new Promise<void>((resolve) => {
    letTheDocumentGo = resolve
  })
  let tellAsked = (): void => undefined
  const isAsked = new Promise<void>((resolve) => {
    tellAsked = resolve
  })
  await page.route('**/walk-framed-page', async (route) => {
    await route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><title>Framed</title><iframe src="/walk-quiet-frame"></iframe>',
    })
  })
  await page.route('**/walk-quiet-frame', async (route) => {
    await route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><p>Quiet</p>',
    })
  })
  await page.route('**/walk-held-fading-frame', async (route) => {
    tellAsked()
    await isLetGo
    await route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><p>Fading</p><script>
        addEventListener('load', () => {
          setTimeout(() => {
            window.walkFade = document.querySelector('p').animate([{ opacity: 1 }, { opacity: 0.5 }], 400)
          }, 150)
        })
      </script>`,
    })
  })
  await page.goto('/walk-framed-page')
  await page.waitForFunction(isPageStill, SETTLED_MS)

  // Act
  // The frame is given another address long after the page came to rest; the walker waits for the page to be still
  // while the server holds its document back, for well over the quiet time, then once it has let it go
  await page.locator('iframe').evaluate((frame) => {
    frame.setAttribute('src', '/walk-held-fading-frame')
  })
  await isAsked
  const isCalledStillWhileHeld = await page
    .waitForFunction(isPageStill, SETTLED_MS, { timeout: HELD_DOCUMENT_MS })
    .then(
      () => true,
      () => false,
    )
  letTheDocumentGo()
  await page.waitForFunction(isPageStill, SETTLED_MS)

  // Assert
  expect([
    isCalledStillWhileHeld,
    await page
      .locator('iframe')
      .contentFrame()
      .locator('p')
      .evaluate(() => {
        const fade: unknown = Reflect.get(window, 'walkFade')
        return fade instanceof Animation ? fade.playState : 'not begun'
      }),
  ]).toEqual([false, 'finished'])
})

test('a frame put into a page long at rest, whose document the server holds back, is not called still before that document has come and what it starts once loaded has run', async ({
  page,
}) => {
  // Arrange
  await prepareWalkPage(page)
  // A page without a frame, and a document for a frame that the server holds back until the test lets it go, which
  // starts a fade 150ms after its load, until when nothing in it moves
  let letTheDocumentGo = (): void => undefined
  const isLetGo = new Promise<void>((resolve) => {
    letTheDocumentGo = resolve
  })
  let tellAsked = (): void => undefined
  const isAsked = new Promise<void>((resolve) => {
    tellAsked = resolve
  })
  await page.route('**/walk-frameless-page', async (route) => {
    await route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><title>Frameless</title><p>Frameless</p>',
    })
  })
  await page.route('**/walk-held-fading-frame', async (route) => {
    tellAsked()
    await isLetGo
    await route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><p>Fading</p><script>
        addEventListener('load', () => {
          setTimeout(() => {
            window.walkFade = document.querySelector('p').animate([{ opacity: 1 }, { opacity: 0.5 }], 400)
          }, 150)
        })
      </script>`,
    })
  })
  await page.goto('/walk-frameless-page')
  await page.waitForFunction(isPageStill, SETTLED_MS)

  // Act
  // A frame with an address is put into the page long after it came to rest, as the stage puts the frame of a variant;
  // the walker waits for the page to be still while the server holds its document back, for well over the quiet time,
  // then once it has let it go
  await page.evaluate(() => {
    const frame = document.createElement('iframe')
    frame.src = '/walk-held-fading-frame'
    document.body.append(frame)
  })
  await isAsked
  const isCalledStillWhileHeld = await page
    .waitForFunction(isPageStill, SETTLED_MS, { timeout: HELD_DOCUMENT_MS })
    .then(
      () => true,
      () => false,
    )
  letTheDocumentGo()
  await page.waitForFunction(isPageStill, SETTLED_MS)

  // Assert
  expect([
    isCalledStillWhileHeld,
    await page
      .locator('iframe')
      .contentFrame()
      .locator('p')
      .evaluate(() => {
        const fade: unknown = Reflect.get(window, 'walkFade')
        return fade instanceof Animation ? fade.playState : 'not begun'
      }),
  ]).toEqual([false, 'finished'])
})

test('a navigation of a frame that ends without a document of its own, refused by the network or answered with none, is waited for while the server holds its answer back, and only until it ends', async ({
  page,
}) => {
  // Arrange
  await prepareWalkPage(page)
  // A page with a frame of its own origin, a quiet document for it, and two addresses whose answers, with no document,
  // the server holds back until the test lets them go: the network refuses one, the server answers the other with no
  // content
  let tellAsked = (): void => undefined
  let isLetGo = Promise.resolve()
  await page.route('**/walk-framed-page', async (route) => {
    await route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><title>Framed</title><iframe src="/walk-quiet-frame"></iframe>',
    })
  })
  await page.route('**/walk-quiet-frame', async (route) => {
    await route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><p>Quiet</p>',
    })
  })
  await page.route('**/walk-refused-frame', async (route) => {
    tellAsked()
    await isLetGo
    await route.abort()
  })
  await page.route('**/walk-empty-frame', async (route) => {
    tellAsked()
    await isLetGo
    await route.fulfill({ status: 204 })
  })
  await page.goto('/walk-framed-page')
  await page.waitForFunction(isPageStill, SETTLED_MS)
  const wasCalledStill: (readonly [boolean, boolean])[] = []

  // Act
  // The frame is given each address in turn: the walker waits for the page to be still while the server holds the
  // answer back, for well over the quiet time, then once it has let it go, as long as for any step
  for (const address of ['/walk-refused-frame', '/walk-empty-frame']) {
    let letTheAnswerGo = (): void => undefined
    isLetGo = new Promise<void>((resolve) => {
      letTheAnswerGo = resolve
    })
    const isAsked = new Promise<void>((resolve) => {
      tellAsked = resolve
    })
    await page.locator('iframe').evaluate((frame, next) => {
      frame.setAttribute('src', next)
    }, address)
    await isAsked
    const isCalledStillWhileHeld = await page
      .waitForFunction(isPageStill, SETTLED_MS, { timeout: HELD_DOCUMENT_MS })
      .then(
        () => true,
        () => false,
      )
    letTheAnswerGo()
    const isCalledStillOnceEnded = await page
      .waitForFunction(isPageStill, SETTLED_MS, { timeout: STEP_STILLNESS_MS })
      .then(
        () => true,
        () => false,
      )
    wasCalledStill.push([isCalledStillWhileHeld, isCalledStillOnceEnded])
  }

  // Assert
  expect(wasCalledStill).toEqual([
    [false, true],
    [false, true],
  ])
})

test('a navigation of a frame that calls off an earlier one to the same address, whose document the server holds back, is waited for until that document has come: the end of the earlier request does not end it', async ({
  page,
}) => {
  // Arrange
  await prepareWalkPage(page)
  // A page with a frame of its own origin, a quiet document for it, and a document for the frame that the server holds
  // back until the test lets it go, which starts a fade 150ms after its load, until when nothing in it moves
  let letTheDocumentGo = (): void => undefined
  const isLetGo = new Promise<void>((resolve) => {
    letTheDocumentGo = resolve
  })
  let tellAsked = (): void => undefined
  const isAsked = new Promise<void>((resolve) => {
    tellAsked = resolve
  })
  await page.route('**/walk-framed-page', async (route) => {
    await route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><title>Framed</title><iframe src="/walk-quiet-frame"></iframe>',
    })
  })
  await page.route('**/walk-quiet-frame', async (route) => {
    await route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><p>Quiet</p>',
    })
  })
  await page.route('**/walk-held-fading-frame', async (route) => {
    tellAsked()
    await isLetGo
    // A request the browser has called off meanwhile has nobody to answer
    await route
      .fulfill({
        contentType: 'text/html',
        body: `<!doctype html><p>Fading</p><script>
          addEventListener('load', () => {
            setTimeout(() => {
              window.walkFade = document.querySelector('p').animate([{ opacity: 1 }, { opacity: 0.5 }], 400)
            }, 150)
          })
        </script>`,
      })
      .catch(() => undefined)
  })
  await page.goto('/walk-framed-page')
  await page.waitForFunction(isPageStill, SETTLED_MS)
  // The frame is given the held address long after the page came to rest, and the server has the request in hand
  await page.locator('iframe').evaluate((frame) => {
    frame.setAttribute('src', '/walk-held-fading-frame')
  })
  await isAsked

  // Act
  // The frame is given the same address again, which calls the first navigation off and asks anew (Chromium keeps the
  // first one instead, the same request); the walker waits for the page to be still while the server holds the
  // document back, for well over the quiet time, then once it has let it go
  await page.locator('iframe').evaluate((frame) => {
    frame.setAttribute('src', '/walk-held-fading-frame')
  })
  const isCalledStillWhileHeld = await page
    .waitForFunction(isPageStill, SETTLED_MS, { timeout: HELD_DOCUMENT_MS })
    .then(
      () => true,
      () => false,
    )
  letTheDocumentGo()
  await page.waitForFunction(isPageStill, SETTLED_MS)

  // Assert
  expect([
    isCalledStillWhileHeld,
    await page
      .locator('iframe')
      .contentFrame()
      .locator('p')
      .evaluate(() => {
        const fade: unknown = Reflect.get(window, 'walkFade')
        return fade instanceof Animation ? fade.playState : 'not begun'
      }),
  ]).toEqual([false, 'finished'])
})

test("a navigation of a frame whose document the server holds back is waited for until that document has come, though another frame's navigation to the same address ended meanwhile, as that frame left the page: the end of one request ends no other", async ({
  page,
}) => {
  // Arrange
  await prepareWalkPage(page)
  // A page with two frames of its own origin, a quiet document for them, and a document for a frame that the server
  // holds back until the test lets it go, which starts a fade 150ms after its load, until when nothing in it moves
  let letTheDocumentGo = (): void => undefined
  const isLetGo = new Promise<void>((resolve) => {
    letTheDocumentGo = resolve
  })
  let askedRequests = 0
  let tellBothAsked = (): void => undefined
  const isBothAsked = new Promise<void>((resolve) => {
    tellBothAsked = resolve
  })
  await page.route('**/walk-two-framed-page', async (route) => {
    await route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><title>Framed</title><iframe class="walk-staying" src="/walk-quiet-frame"></iframe><iframe class="walk-leaving" src="/walk-quiet-frame"></iframe>',
    })
  })
  await page.route('**/walk-quiet-frame', async (route) => {
    await route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><p>Quiet</p>',
    })
  })
  await page.route('**/walk-held-fading-frame', async (route) => {
    askedRequests += 1
    // Both frames have asked
    if (askedRequests === 2) {
      tellBothAsked()
    }
    await isLetGo
    // A request the browser has called off meanwhile has nobody to answer
    await route
      .fulfill({
        contentType: 'text/html',
        body: `<!doctype html><p>Fading</p><script>
          addEventListener('load', () => {
            setTimeout(() => {
              window.walkFade = document.querySelector('p').animate([{ opacity: 1 }, { opacity: 0.5 }], 400)
            }, 150)
          })
        </script>`,
      })
      .catch(() => undefined)
  })
  await page.goto('/walk-two-framed-page')
  await page.waitForFunction(isPageStill, SETTLED_MS)
  // Both frames are given the held address long after the page came to rest, and the server has both requests in hand
  await page.evaluate(() => {
    // Each frame of the page
    for (const frame of document.querySelectorAll('iframe')) {
      frame.setAttribute('src', '/walk-held-fading-frame')
    }
  })
  await isBothAsked

  // Act
  // One frame leaves the page, which calls its navigation off; the walker waits for the page to be still while the
  // server holds the other frame's document back, for well over the quiet time, then once it has let it go
  await page.locator('iframe.walk-leaving').evaluate((frame) => {
    frame.remove()
  })
  const isCalledStillWhileHeld = await page
    .waitForFunction(isPageStill, SETTLED_MS, { timeout: HELD_DOCUMENT_MS })
    .then(
      () => true,
      () => false,
    )
  letTheDocumentGo()
  await page.waitForFunction(isPageStill, SETTLED_MS)

  // Assert
  expect([
    isCalledStillWhileHeld,
    await page
      .locator('iframe.walk-staying')
      .contentFrame()
      .locator('p')
      .evaluate(() => {
        const fade: unknown = Reflect.get(window, 'walkFade')
        return fade instanceof Animation ? fade.playState : 'not begun'
      }),
  ]).toEqual([false, 'finished'])
})

test('a navigation that the frame of a page long at rest calls off at its start is no navigation on its way: the walker calls the page still within the time it gives any step', async ({
  page,
}) => {
  // Arrange
  await prepareWalkPage(page)
  // A page with a frame of its own origin, whose document calls off every navigation of its own to another document
  await page.route('**/walk-framed-page', async (route) => {
    await route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><title>Framed</title><iframe src="/walk-keeping-frame"></iframe>',
    })
  })
  await page.route('**/walk-keeping-frame', async (route) => {
    await route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><p>Keeping</p><script>
        navigation.addEventListener('navigate', (event) => {
          if (!event.destination.sameDocument) {
            event.preventDefault()
          }
        })
      </script>`,
    })
  })
  await page.goto('/walk-framed-page')
  await page.waitForFunction(isPageStill, SETTLED_MS)

  // Act
  // The frame's document is sent to another one and calls that off at once: it keeps its own, and asks the network
  // for nothing
  await page
    .locator('iframe')
    .contentFrame()
    .locator('p')
    .evaluate(() => {
      window.location.assign('/walk-elsewhere')
    })
  const isCalledStill = await page
    .waitForFunction(isPageStill, SETTLED_MS, { timeout: STEP_STILLNESS_MS })
    .then(
      () => true,
      () => false,
    )

  // Assert
  expect([
    isCalledStill,
    await page.locator('iframe').contentFrame().locator('p').textContent(),
  ]).toEqual([true, 'Keeping'])
})

test('a frame put into a page long at rest is a movement from that moment on, before the network has seen its request: a look taken in that same moment does not call the page still', async ({
  page,
}) => {
  // Arrange
  await prepareWalkPage(page)
  // A page without a frame, and a quiet document for a frame
  await page.route('**/walk-frameless-page', async (route) => {
    await route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><title>Frameless</title><p>Frameless</p>',
    })
  })
  await page.route('**/walk-quiet-frame', async (route) => {
    await route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><p>Quiet</p>',
    })
  })
  await page.goto('/walk-frameless-page')
  await page.waitForFunction(isPageStill, SETTLED_MS)

  // Act
  // A frame with an address is put into the page, and the walker looks in the same task: the frame's first document, an
  // empty one, is long loaded from the start, and nothing the network says can come in between
  const isCalledStillAtOnce: unknown = await page.evaluate(`(() => {
    const frame = document.createElement('iframe')
    frame.src = '/walk-quiet-frame'
    document.body.append(frame)
    return (${isPageStill.toString()})(${SETTLED_MS})
  })()`)

  // Assert
  expect(isCalledStillAtOnce).toBe(false)
})

test('a navigation asked of a frame of a page long at rest is a movement from that moment on, before the network has seen its request: a look taken in that same moment does not call the page still', async ({
  page,
}) => {
  // Arrange
  await prepareWalkPage(page)
  // A page with a frame of its own origin, and two quiet documents for the frame
  await page.route('**/walk-framed-page', async (route) => {
    await route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><title>Framed</title><iframe src="/walk-quiet-frame"></iframe>',
    })
  })
  await page.route('**/walk-quiet-frame', async (route) => {
    await route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><p>Quiet</p>',
    })
  })
  await page.route('**/walk-other-quiet-frame', async (route) => {
    await route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><p>Other</p>',
    })
  })
  await page.goto('/walk-framed-page')
  await page.waitForFunction(isPageStill, SETTLED_MS)

  // Act
  // The frame's document is sent elsewhere by an address its frame's own does not show, and the walker looks in the
  // same task: the frame still shows its old document, long loaded, and nothing the network says can come in between
  const isCalledStillAtOnce: unknown = await page.evaluate(`(() => {
    document.querySelector('iframe').contentWindow.location.replace('/walk-other-quiet-frame')
    return (${isPageStill.toString()})(${SETTLED_MS})
  })()`)

  // Assert
  expect(isCalledStillAtOnce).toBe(false)
})

test("a transition inside the stage's frame that outlasts the time a movement may take is reported as still moving, not taken for a page at rest", async ({
  page,
}) => {
  // Arrange
  await prepareWalkPage(page)
  await page.goto('/atlas/components/drawer')
  await stageReady(page)
  await page.waitForFunction(isPageStill, SETTLED_MS)

  // Act
  // The specimen's page fades inside the frame, for longer than every look takes
  await page
    .locator('iframe.stage-frame')
    .contentFrame()
    .locator('body')
    .evaluate((body, fadeMs) => {
      body.style.setProperty('transition', `opacity ${fadeMs}ms linear`)
      body.style.setProperty('opacity', '0.5')
    }, OUTLASTING_FADE_MS)
  const { moving } = await observe(page)

  // Assert
  expect(moving).toEqual(['opacity on body.specimen-body in the frame'])
})

test("the walker calls a page still only once the drawer the reader closed inside the stage's frame has finished closing, not while it closes", async ({
  page,
}) => {
  // Arrange
  await prepareWalkPage(page)
  await page.goto('/atlas/components/drawer?variant=drawer--push')
  await stageReady(page)
  await page.waitForFunction(isPageStill, SETTLED_MS)
  await page.locator('.stage-operate').focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.stage-view')).toHaveAttribute('data-entered', '')
  await page.waitForFunction(isPageStill, SETTLED_MS)

  // Act
  // Push's panel loses its mark of an open drawer at once, and narrows to nothing in 300ms
  await page.keyboard.press('Escape')
  await page.waitForFunction(isPageStill, SETTLED_MS)

  // Assert
  expect(
    await page
      .locator('iframe.stage-frame')
      .contentFrame()
      .locator('[data-specimen-overlay]')
      .evaluate((panel) => [
        panel.hasAttribute('data-open'),
        getComputedStyle(panel).width,
        panel.getAnimations().length,
      ]),
  ).toEqual([false, '0px', 0])
})

test('the walk of crossing steps calls a page at rest only once the variant pressed runs on the stage, not while the stage still shows the one it leaves', async ({
  page,
}) => {
  // Arrange
  await page.goto('/atlas/components/drawer')
  await stageReady(page)
  // The switch, and the frame of the variant pressed, wait until the first look has been taken: however long the test
  // takes to look, the stage has not come to that variant by then
  let releaseFrame = (): void => undefined
  const isFrameReleased = new Promise<void>((resolve) => {
    releaseFrame = resolve
  })
  await page.route(
    (url) => url.pathname === '/specimens/drawer--push',
    async (route) => {
      await isFrameReleased
      await route.continue()
    },
  )
  await page.evaluate(() => {
    // Without view transitions the stage switches at once, and only the frame waits
    if (typeof document.startViewTransition !== 'function') {
      return
    }
    const start = document.startViewTransition.bind(document)
    let release = (): void => undefined
    const isReleased = new Promise<void>((resolve) => {
      release = resolve
    })
    Reflect.set(window, 'walkReleaseSwitch', release)
    // A transition asked for with an update waits with it; one asked for with options goes as it is
    document.startViewTransition = (callbackOptions) =>
      typeof callbackOptions === 'function'
        ? start(async () => {
            await isReleased
            await callbackOptions()
          })
        : start(callbackOptions)
  })
  await page.locator('[data-variant-tab="drawer--push"]').focus()

  // Act
  await page.keyboard.press('Enter')
  const isAtRestAtOnce = await page.evaluate(isAtRest)
  await page.evaluate(() => {
    const release: unknown = Reflect.get(window, 'walkReleaseSwitch')
    // The switch waits only where the engine has view transitions
    if (typeof release === 'function') {
      release()
    }
  })
  releaseFrame()
  await page.waitForFunction(isAtRest)

  // Assert
  expect([
    isAtRestAtOnce,
    await page.locator('.stage-view').getAttribute('data-phase'),
    await page
      .locator('[data-variant-tab="drawer--push"]')
      .getAttribute('aria-selected'),
    (await page.locator('iframe.stage-frame').getAttribute('src'))?.split(
      '?',
    )[0],
  ]).toEqual([false, 'ready', 'true', '/specimens/drawer--push'])
})
