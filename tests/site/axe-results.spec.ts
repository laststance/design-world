import { fileURLToPath } from 'node:url'

import { expect, test } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { findInScripts } from './built-files.ts'

// The pages of the tests that open one are answered by the test itself (`page.route`), from the origin of the suite's
// own server, so that a frame is of the page's own origin as the site's frames are, and no file of the build is read

test('reports an image without alt text in the top document and one inside a frame of the same origin, so a run that leaves frames out is caught', async ({
  page,
}) => {
  // Arrange
  await page.route('**/axe-proof.html', async (route) => {
    await route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html>
<html lang="en">
  <head><title>Top document</title></head>
  <body>
    <main aria-label="Top content">
      <h1>Top document</h1>
      <img id="top-image" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7">
      <iframe id="same-origin-frame" title="Same-origin frame" src="/axe-proof-frame.html"></iframe>
    </main>
  </body>
</html>`,
    })
  })
  await page.route('**/axe-proof-frame.html', async (route) => {
    await route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html>
<html lang="en">
  <head><title>Frame document</title></head>
  <body>
    <main aria-label="Frame content">
      <h1>Frame document</h1>
      <img id="frame-image" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7">
    </main>
  </body>
</html>`,
    })
  })
  await page.goto('/axe-proof.html')

  // Act
  const results = await axeResultsOf(page)

  // Assert
  expect(
    results.violations.flatMap(({ id, nodes }) =>
      nodes.map(({ target }) => `${id} ${target.join(' >> ')}`),
    ),
  ).toEqual([
    'image-alt #top-image',
    'image-alt #same-origin-frame >> #frame-image',
  ])
})

test('reads the frames that a page adds after its load on the documents of their own addresses, so a frame that comes late is neither read empty nor lost (#712)', async ({
  page,
}) => {
  // Arrange
  await page.route('**/axe-proof-late.html', async (route) => {
    await route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html>
<html lang="en">
  <head><title>Top document</title></head>
  <body>
    <main aria-label="Top content">
      <h1>Top document</h1>
    </main>
    <script>
      // A first frame comes once the page has loaded, and the late frame once the first one has, as the stage's frame
      // comes once the stage's view is measured
      window.addEventListener('load', () => {
        const first = document.createElement('iframe')
        first.id = 'first-frame'
        first.title = 'First frame'
        first.src = '/axe-proof-late-first.html'
        first.addEventListener('load', () => {
          const late = document.createElement('iframe')
          late.id = 'late-frame'
          late.title = 'Late frame'
          late.src = '/axe-proof-late-frame.html'
          document.querySelector('main').append(late)
          // The page asks the new frame where it is, as the stage does (watchFrameAddress), which gives the empty
          // document a script of its own until the frame's address replaces it
          document.title = late.contentWindow.location.href
        })
        document.querySelector('main').append(first)
      })
    </script>
  </body>
</html>`,
    })
  })
  // Each frame's own page answers late, as a loaded runner's does: until then the frame holds the empty document that
  // every frame begins with, and the late frame comes after a read that began at once has listed the frames
  await page.route('**/axe-proof-late-first.html', async (route) => {
    await new Promise((resolve) => {
      setTimeout(resolve, 500)
    })
    await route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html>
<html lang="en">
  <head><title>First frame document</title></head>
  <body>
    <main aria-label="First frame content">
      <h1>First frame document</h1>
    </main>
  </body>
</html>`,
    })
  })
  await page.route('**/axe-proof-late-frame.html', async (route) => {
    await new Promise((resolve) => {
      setTimeout(resolve, 1_000)
    })
    await route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html>
<html lang="en">
  <head><title>Late frame document</title></head>
  <body>
    <main aria-label="Late frame content">
      <h1>Late frame document</h1>
      <img id="late-image" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7">
    </main>
  </body>
</html>`,
    })
  })
  await page.goto('/axe-proof-late.html')

  // Act
  const results = await axeResultsOf(page)

  // Assert
  expect(
    results.violations.flatMap(({ id, nodes }) =>
      nodes.map(({ target }) => `${id} ${target.join(' >> ')}`),
    ),
  ).toEqual(['image-alt #late-frame >> #late-image'])
})

test('reports no violation for a page and a frame that have none, so a clean answer is one the helper can give', async ({
  page,
}) => {
  // Arrange
  await page.route('**/axe-proof-clean.html', async (route) => {
    await route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html>
<html lang="en">
  <head><title>Top document</title></head>
  <body>
    <main aria-label="Top content">
      <h1>Top document</h1>
      <img alt="One pixel" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7">
      <iframe title="Same-origin frame" src="/axe-proof-clean-frame.html"></iframe>
    </main>
  </body>
</html>`,
    })
  })
  await page.route('**/axe-proof-clean-frame.html', async (route) => {
    await route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html>
<html lang="en">
  <head><title>Frame document</title></head>
  <body>
    <main aria-label="Frame content">
      <h1>Frame document</h1>
      <img alt="One pixel" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7">
    </main>
  </body>
</html>`,
    })
  })
  await page.goto('/axe-proof-clean.html')

  // Act
  const results = await axeResultsOf(page)

  // Assert
  expect(results.violations).toEqual([])
})

test('reports the violations of the page as it is when asked twice for one page, so the second answer is not the first one left in the document', async ({
  page,
}) => {
  // Arrange
  await page.route('**/axe-proof-twice.html', async (route) => {
    await route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html>
<html lang="en">
  <head><title>Top document</title></head>
  <body>
    <main aria-label="Top content">
      <h1>Top document</h1>
      <img id="first-image" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7">
    </main>
  </body>
</html>`,
    })
  })
  await page.goto('/axe-proof-twice.html')
  const first = await axeResultsOf(page)
  // A second image without alt text is added between the two runs, by a script of the page itself
  await page.addScriptTag({
    content: `const image = document.createElement('img')
image.id = 'second-image'
image.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'
document.querySelector('main').append(image)`,
  })

  // Act
  const second = await axeResultsOf(page)

  // Assert
  expect(
    first.violations.flatMap(({ nodes }) =>
      nodes.map(({ target }) => target.join(' >> ')),
    ),
  ).toEqual(['#first-image'])
  expect(
    second.violations.flatMap(({ nodes }) =>
      nodes.map(({ target }) => target.join(' >> ')),
    ),
  ).toEqual(['#first-image', '#second-image'])
})

test('takes the name of a dialog from aria-labelledby and reports a dialog that has none, so references are still read from the attributes', async ({
  page,
}) => {
  // Arrange
  await page.route('**/axe-proof-dialogs.html', async (route) => {
    await route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html>
<html lang="en">
  <head><title>Top document</title></head>
  <body>
    <main aria-label="Top content">
      <h1>Top document</h1>
      <div id="named-dialog" role="dialog" aria-labelledby="named-dialog-title">
        <h2 id="named-dialog-title">Release notes</h2>
      </div>
      <div id="nameless-dialog" role="dialog">
        <p>Nothing names this dialog</p>
      </div>
    </main>
  </body>
</html>`,
    })
  })
  await page.goto('/axe-proof-dialogs.html')

  // Act
  const results = await axeResultsOf(page)

  // Assert
  expect(
    results.violations.flatMap(({ id, nodes }) =>
      nodes.map(({ target }) => `${id} ${target.join(' >> ')}`),
    ),
  ).toEqual(['aria-dialog-name #nameless-dialog'])
})

test('reads a page whose clock is held and leaves the page’s own timer unfired, and the timer fires when the test turns the clock', async ({
  page,
}) => {
  // Arrange
  await page.clock.install()
  await page.route('**/axe-proof-held.html', async (route) => {
    await route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html>
<html lang="en">
  <head><title>Held clock</title></head>
  <body>
    <main aria-label="Held content">
      <h1>Held clock</h1>
      <img id="held-image" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7">
    </main>
    <script>
      setTimeout(() => {
        document.title = 'Timer fired'
      }, 1200)
    </script>
  </body>
</html>`,
    })
  })
  await page.goto('/axe-proof-held.html')
  await page.clock.pauseAt(Date.now() + 100)

  // Act
  const results = await axeResultsOf(page, { isClockHeld: true })
  const titleDuringTheScan = await page.title()
  await page.clock.runFor(1200)

  // Assert
  expect(
    results.violations.flatMap(({ id, nodes }) =>
      nodes.map(({ target }) => `${id} ${target.join(' >> ')}`),
    ),
  ).toEqual(['image-alt #held-image'])
  expect(titleDuringTheScan).toBe('Held clock')
  await expect(page).toHaveTitle('Timer fired')
})

test('the build reads and sets no reflected ARIA property that holds elements, which the helper hides from axe', () => {
  // Arrange
  const output = fileURLToPath(new URL('../../dist/', import.meta.url))

  // Act
  const { scriptCount, found } = findInScripts(output, [
    'ariaActiveDescendantElement',
    'ariaControlsElements',
    'ariaDescribedByElements',
    'ariaDetailsElements',
    'ariaErrorMessageElements',
    'ariaFlowToElements',
    'ariaLabelledByElements',
    'ariaOwnsElements',
  ])

  // Assert
  expect(scriptCount).toBeGreaterThan(0)
  expect(found).toEqual([])
})

test('fails the run when a frame of another origin cannot be reached, instead of passing as clean', async ({
  page,
}) => {
  // Arrange
  await page.route('**/axe-proof-foreign.html', async (route) => {
    // The same server under another host name is another origin
    const foreignFrame = new URL(route.request().url())
    foreignFrame.hostname = 'localhost'
    foreignFrame.pathname = '/axe-proof-foreign-frame.html'
    await route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html>
<html lang="en">
  <head><title>Top document</title></head>
  <body>
    <main aria-label="Top content">
      <h1>Top document</h1>
      <iframe id="foreign-frame" title="Foreign frame" src="${foreignFrame.href}"></iframe>
    </main>
  </body>
</html>`,
    })
  })
  await page.route('**/axe-proof-foreign-frame.html', async (route) => {
    await route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html>
<html lang="en">
  <head><title>Foreign frame document</title></head>
  <body>
    <main aria-label="Foreign frame content">
      <h1>Foreign frame document</h1>
      <img id="foreign-image" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7">
    </main>
  </body>
</html>`,
    })
  })
  await page.goto('/axe-proof-foreign.html')

  // Act
  const run = axeResultsOf(page)

  // Assert
  await expect(run).rejects.toThrow(
    'axe could not reach the frames #foreign-frame',
  )
})
