import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import { projectFiles } from '../code/git-files.ts'

/** The files that make the site: its pages, parts, library, style sheets and configuration, with the tests left out. */
const SITE_FILE =
  /^(?:content\/.+\.mdx?|(?:components|features|pages|specimens|lib)\/.+\.(?:ts|tsx|astro|css|mdx?)|theme\.css|blume\.config\.ts|components\.ts)$/u

/** A test file, which may hold an address as the text it expects. */
const TEST_FILE = /\.(?:test|spec)\.tsx?$/u

/** A picture file, of any kind a site can serve. */
const PICTURE_FILE = /\.(?:png|jpe?g|gif|webp|avif|svg|ico|bmp|tiff?)$/iu

/** A font, film or sound file. */
const FONT_OR_FILM_FILE = /\.(?:woff2?|ttf|otf|eot|mp4|webm|mov|mp3|wav)$/iu

/**
 * The only font files the project keeps: the site's own build of Albert Sans, made from Fontsource's four faces by
 * `fonts/albert-sans/make-tabular-figures.py` because the family has no tabular figures. `blume.config.ts` serves them
 * and `fonts/albert-sans/OFL.txt` holds the licence they are copied under.
 */
const KEPT_FONT_FILES = [
  'fonts/albert-sans/albert-sans-latin-400-italic.woff2',
  'fonts/albert-sans/albert-sans-latin-400-normal.woff2',
  'fonts/albert-sans/albert-sans-latin-500-normal.woff2',
  'fonts/albert-sans/albert-sans-latin-600-normal.woff2',
]

/** The ways a file of the site can load a picture, a font, a script or a style from another address. */
const LOADS_FROM_ANOTHER_ADDRESS: Readonly<Record<string, RegExp>> = {
  'Markdown image': /!\[[^\]]*\]\(\s*(?:https?:)?\/\//u,
  'element with a source':
    /<(?:img|source|video|audio|image|iframe|embed|object|script)\b[^>]*\b(?:src|srcset|poster|data)\s*=\s*["'{`]?\s*(?:https?:)?\/\//u,
  'link element': /<link\b[^>]*\bhref\s*=\s*["'{`]?\s*(?:https?:)?\/\//u,
  'CSS url()': /url\(\s*["']?(?:https?:)?\/\//u,
  'CSS @import': /@import\s+(?:url\(\s*)?["']?(?:https?:)?\/\//u,
  'OpenAI Sans': /OpenAI\s*Sans/iu,
}

/**
 * Says whether a picture file is the still of one of the site's own variants: `<variant-id>.png` or
 * `<variant-id>.narrow.png` beside the variant's JSON file, which `pnpm specimens:record` writes from the specimen.
 *
 * @param file - The picture's path from the project's root.
 * @param files - Every file of the project.
 * @returns Whether the picture is such a still.
 *
 * @example
 * ```ts
 * isStillOfAVariant('variants/drawer/drawer--push.narrow.png', files) // => true when drawer--push.json is there
 * isStillOfAVariant('variants/drawer/logo.png', files) // => false
 * ```
 */
function isStillOfAVariant(file: string, files: readonly string[]): boolean {
  const still = /^variants\/([^/]+)\/([^/]+?)(?:\.narrow)?\.png$/u.exec(file)
  // A picture that is not named as a still is none
  if (still === null) {
    return false
  }
  return files.includes(`variants/${still[1]}/${still[2]}.json`)
}

test("holds no third-party image or OpenAI asset: every picture is the still of one of the site's variants, no film or sound file is kept and no font file but the four faces of the site's own build of Albert Sans, the fonts are the two open ones of Fontsource, and nothing of the site loads from another address or names OpenAI Sans", () => {
  // Arrange
  const files = projectFiles()
  const manifest: {
    dependencies: Record<string, string>
    devDependencies: Record<string, string>
  } = JSON.parse(readFileSync('package.json', 'utf8'))
  const siteFiles = files.filter(
    (file) => SITE_FILE.test(file) && !TEST_FILE.test(file),
  )

  // Act
  const picturesThatAreNoStill = files.filter(
    (file) => PICTURE_FILE.test(file) && !isStillOfAVariant(file, files),
  )
  const fontFilmAndSoundFiles = files.filter((file) =>
    FONT_OR_FILM_FILE.test(file),
  )
  // Geist Mono is served from its package; Albert Sans's package is the source of the site's own build of the face
  // (`fonts/albert-sans/`), which a build script and a test read, so it is a development dependency
  const fontPackages = Object.keys({
    ...manifest.dependencies,
    ...manifest.devDependencies,
  })
    .filter((name) => name.startsWith('@fontsource/'))
    .toSorted()
  const loadsFromAnotherAddress = siteFiles.flatMap((file) => {
    const text = readFileSync(file, 'utf8')
    return Object.entries(LOADS_FROM_ANOTHER_ADDRESS)
      .filter(([, pattern]) => pattern.test(text))
      .map(([way]) => `${file}: ${way}`)
  })

  // Assert
  // A scan that found no page and no still would pass on nothing
  expect(siteFiles).toContain('content/licence.mdx')
  expect(files).toContain('variants/drawer/drawer--overlay.png')
  expect(picturesThatAreNoStill).toEqual([])
  expect(fontFilmAndSoundFiles).toEqual(KEPT_FONT_FILES)
  expect(fontPackages).toEqual([
    '@fontsource/albert-sans',
    '@fontsource/geist-mono',
  ])
  expect(loadsFromAnotherAddress).toEqual([])
})

/** The icon files Blume looks for in `public/` and at the project's root before it falls back to its own mark. */
const ICON_FILES = /^(?:public\/)?(?:icon|favicon)(?:-dark)?\.(?:svg|png|ico)$/u

// protects=/favicon.ico answers with the site's icon (#541): the route that writes it from the head's icon link is
// mounted, and no icon file stands where Blume would take it instead of its inline mark, which the route reads;
// fails_when=the route is dropped from blume.config.ts, or an icon file is added that the head would then name by
// address while /favicon.ico kept the old picture; no_claim=the bytes of the file, which features/site-icon holds
test('the site serves its icon at /favicon.ico from the icon its head names, and keeps no icon file of its own', () => {
  // Arrange
  const configuration = readFileSync('blume.config.ts', 'utf8')
  const files = projectFiles()

  // Act
  const route =
    /pattern: '\/favicon\.ico',\s*entrypoint: projectFile\('(?<file>[^']+)'\)/u.exec(
      configuration,
    )?.groups?.file
  const iconFiles = files.filter((file) => ICON_FILES.test(file))

  // Assert
  expect(route).toBe('./features/site-icon/favicon-endpoint.ts')
  expect(iconFiles).toEqual([])
})
