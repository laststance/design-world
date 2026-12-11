import {
  existsSync,
  globSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, posix, resolve } from 'node:path'

import { expect, onTestFinished, test } from 'vitest'
import { parseAllDocuments } from 'yaml'

import {
  assertLeftOutSourcesApplied,
  leftOutSourcesTransform,
  projectFoldersOf,
  realPathAsVite,
  SPECIMEN_ROUTE,
  sourcesLeftOutOfStyles,
  toVitePath,
} from './specimen-styles.ts'

/**
 * Writes a project of the given files, each by its path from the project's folder, into a folder of its own in the
 * system's temporary folder, and removes it once the test is done. The project is the folder `project` there, so that
 * a link beside it stays inside what the test removes.
 *
 * @param files - The files' texts by their paths.
 * @returns The project's folder.
 */
function writeProject(files: Readonly<Record<string, string>>): string {
  const testFolder = mkdtempSync(join(tmpdir(), 'design-world-styles-'))
  onTestFinished(() => {
    rmSync(testFolder, { recursive: true, force: true })
  })
  const projectRoot = join(testFolder, 'project')
  // Each file in its folder
  for (const [path, text] of Object.entries(files)) {
    const file = join(projectRoot, path)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, text)
  }
  return projectRoot
}

test('the specimen route is the page under pages/_specimens/ that the integration mounts', () => {
  // Arrange
  const route = SPECIMEN_ROUTE

  // Act
  const written = toVitePath(route, 'linux')

  // Assert
  expect(written).toBe('pages/_specimens/[id].astro')
})

test('a build leaves the tests, the scripts, the test files, the documents at the root, the modules of the code rules, the inventory of names, the hashes of the runs of NameThatUI and vocab.design pages, the version files of the reviews and the folder of the agents out of its styles, and nothing of specimens/, which every build shows', () => {
  // Arrange
  const projectRoot = '/project'

  // Act
  const sources = sourcesLeftOutOfStyles(projectRoot)

  // Assert
  expect(sources).toEqual([
    '/project/tests',
    '/project/scripts',
    '/project/**/*.test.{ts,tsx}',
    '/project/AGENTS.md',
    '/project/CHANGELOG.md',
    '/project/CLAUDE.md',
    '/project/CONTRIBUTING.md',
    '/project/DESIGN.md',
    '/project/ERRORS.md',
    '/project/PRODUCT_GOAL.md',
    '/project/PR_CYCLE.md',
    '/project/README.md',
    '/project/code-rules.ts',
    '/project/code-rules-worker.ts',
    '/project/lib/inventory.json',
    '/project/lib/namethatui-runs.json',
    '/project/lib/vocab-design-runs.json',
    '/project/reviews',
    '/project/.claude',
  ])
})

test('a project folder written with a trailing slash or a dot segment gives the same paths to leave out', () => {
  // Arrange
  const folders = ['/project', '/project/', '/project/./']

  // Act
  const sources = folders.map((folder) => sourcesLeftOutOfStyles(folder))

  // Assert
  expect(sources[1]).toEqual(sources[0])
  expect(sources[2]).toEqual(sources[0])
})

test('the paths to leave out keep the stars of the test files pattern, which a backslash would escape', () => {
  // Arrange
  const projectRoot = '/project'

  // Act
  const pattern = sourcesLeftOutOfStyles(projectRoot).find((source) =>
    source.includes('*'),
  )

  // Assert
  expect(pattern).toBe('/project/**/*.test.{ts,tsx}')
})

test("the paths a build leaves out, given to the transform, end Blume's style sheet in one @source not line each", () => {
  // Arrange
  const transform = leftOutSourcesTransform(
    ['/project/.blume/src/generated/app.css'],
    sourcesLeftOutOfStyles('/project'),
    { given: '/project', real: '/project' },
  )

  // Act
  const withLines = transform(
    '@import "tailwindcss";\n',
    '/project/.blume/src/generated/app.css',
  )

  // Assert
  expect(withLines).toBe(
    [
      '@import "tailwindcss";',
      '@source not "/project/tests";',
      '@source not "/project/scripts";',
      '@source not "/project/**/*.test.{ts,tsx}";',
      '@source not "/project/AGENTS.md";',
      '@source not "/project/CHANGELOG.md";',
      '@source not "/project/CLAUDE.md";',
      '@source not "/project/CONTRIBUTING.md";',
      '@source not "/project/DESIGN.md";',
      '@source not "/project/ERRORS.md";',
      '@source not "/project/PRODUCT_GOAL.md";',
      '@source not "/project/PR_CYCLE.md";',
      '@source not "/project/README.md";',
      '@source not "/project/code-rules.ts";',
      '@source not "/project/code-rules-worker.ts";',
      '@source not "/project/lib/inventory.json";',
      '@source not "/project/lib/namethatui-runs.json";',
      '@source not "/project/lib/vocab-design-runs.json";',
      '@source not "/project/reviews";',
      '@source not "/project/.claude";',
      '',
    ].join('\n'),
  )
})

test('a style sheet Tailwind reads gets an @source not line for each path the build leaves out, after its own lines', () => {
  // Arrange
  const stylesheet =
    '@import "tailwindcss";\n@source "/project/**/*.{astro,ts,tsx}";\n'
  const transform = leftOutSourcesTransform(
    ['/project/.blume/src/generated/app.css'],
    ['/project/tests', '/project/specimens/drawer/Push.tsx'],
    { given: '/project', real: '/project' },
  )

  // Act
  const withLines = transform(
    stylesheet,
    '/project/.blume/src/generated/app.css',
  )

  // Assert
  expect(withLines).toBe(
    '@import "tailwindcss";\n@source "/project/**/*.{astro,ts,tsx}";\n@source not "/project/tests";\n@source not "/project/specimens/drawer/Push.tsx";\n',
  )
})

test("Blume's style sheet gets the lines on Windows too, where Node writes the sheet's path with backslashes and Vite the module's id with slashes", () => {
  // Arrange
  // The path fileURLToPath gives on Windows for Blume's runtime folder
  const transform = leftOutSourcesTransform(
    ['C:\\project\\.blume\\src\\generated\\app.css'],
    ['C:/project/tests'],
    { given: 'C:/project', real: 'C:/project' },
    'win32',
  )
  const stylesheet = '@import "tailwindcss";\n'

  // Act
  const transformed = [
    'C:/project/.blume/src/generated/app.css',
    'C:/project/.blume/src/generated/app.css?direct',
    'C:/project/.blume/src/generated/theme.css',
  ].map((id) => transform(stylesheet, id))

  // Assert
  expect(transformed).toEqual([
    '@import "tailwindcss";\n@source not "C:/project/tests";\n',
    '@import "tailwindcss";\n@source not "C:/project/tests";\n',
    undefined,
  ])
})

test("Blume's style sheet gets the lines when the checkout is given in another letter case than its folder has on the disk, since Vite names the sheet as the disk spells it", () => {
  // Arrange
  const projectRoot = writeProject({
    '.blume/src/generated/app.css': '@import "tailwindcss";\n',
  })
  const givenOtherwise = join(dirname(projectRoot), 'PROJECT')
  // A disk that folds letter case (macOS) reaches the folder by the other spelling; on another, a link leads there
  if (!existsSync(givenOtherwise)) {
    symlinkSync('project', givenOtherwise)
  }
  const transform = leftOutSourcesTransform(
    [join(givenOtherwise, '.blume/src/generated/app.css')],
    ['/project/tests'],
    projectFoldersOf(givenOtherwise),
  )
  // Vite names a module by its real path as the disk spells it
  const id = toVitePath(
    realpathSync.native(join(givenOtherwise, '.blume/src/generated/app.css')),
  )

  // Act
  const transformed = transform('@import "tailwindcss";\n', `${id}?direct`)

  // Assert
  expect(transformed).toBe(
    '@import "tailwindcss";\n@source not "/project/tests";\n',
  )
})

test('a path of Windows is written as Vite writes a module: slashes, the drive kept, so that the glob of the test files keeps its stars, while a backslash elsewhere stays part of a name', () => {
  // Arrange
  const paths = [
    ['C:\\project\\**\\*.test.{ts,tsx}', 'win32'],
    ['C:\\project\\specimens\\drawer\\Push.tsx', 'win32'],
    ['/project/specimens/drawer/Push.tsx', 'darwin'],
    ['/project/specimens/odd\\name.tsx', 'linux'],
  ] as const

  // Act
  const written = paths.map(([path, platform]) => toVitePath(path, platform))

  // Assert
  expect(written).toEqual([
    'C:/project/**/*.test.{ts,tsx}',
    'C:/project/specimens/drawer/Push.tsx',
    '/project/specimens/drawer/Push.tsx',
    '/project/specimens/odd\\name.tsx',
  ])
})

test('a Blume style sheet asked for as a script (its text, its address, a worker) gets no line, which would break the script, and one asked for as a style sheet gets them', () => {
  // Arrange
  const transform = leftOutSourcesTransform(
    ['/project/.blume/src/generated/app.css'],
    ['/project/tests'],
    { given: '/project', real: '/project' },
  )
  const queries = [
    '?raw',
    '?url',
    '?worker',
    '?worker&url',
    '?sharedworker',
    '?import&raw',
    '?direct',
    '?inline',
  ]

  // Act
  const withLines = queries.map(
    (query) =>
      transform(
        'export default "@import \\"tailwindcss\\";"\n',
        `/project/.blume/src/generated/app.css${query}`,
      ) !== undefined,
  )

  // Assert
  expect(withLines).toEqual([
    false,
    false,
    false,
    false,
    false,
    false,
    true,
    true,
  ])
})

test("a style sheet Blume writes for the specimens gets the lines as the site's does, and a style sheet of any other module stays as it is", () => {
  // Arrange
  const transform = leftOutSourcesTransform(
    [
      '/project/.blume/src/generated/app.css',
      '/project/.blume/src/generated/examples.css',
    ],
    ['/project/tests'],
    { given: '/project', real: '/project' },
  )
  const stylesheet = '@import "tailwindcss";\n'

  // Act
  const transformed = [
    '/project/.blume/src/generated/app.css',
    '/project/.blume/src/generated/examples.css',
    '/project/theme.css',
    '/project/node_modules/tailwindcss/index.css',
  ].map((id) => transform(stylesheet, id))

  // Assert
  expect(transformed).toEqual([
    '@import "tailwindcss";\n@source not "/project/tests";\n',
    '@import "tailwindcss";\n@source not "/project/tests";\n',
    undefined,
    undefined,
  ])
})

test("a style sheet of another folder that has the name of Blume's gets no line", () => {
  // Arrange
  const transform = leftOutSourcesTransform(
    ['/project/.blume/src/generated/app.css'],
    ['/project/tests'],
    { given: '/project', real: '/project' },
  )

  // Act
  const transformed = transform(
    '@import "tailwindcss";\n',
    '/elsewhere/.blume/src/generated/app.css',
  )

  // Assert
  expect(transformed).toBeUndefined()
})

test("Blume's style sheet gets the lines when Vite names it by the real path of a checkout that is reached through a link", () => {
  // Arrange
  // The sheet's path is given from the folder as given, a link; Vite names a module from the folder's real path
  const transform = leftOutSourcesTransform(
    ['/home/author/design-world/.blume/src/generated/app.css'],
    ['/home/author/design-world/tests'],
    { given: '/home/author/design-world', real: '/disk/design-world' },
  )

  // Act
  const transformed = [
    '/disk/design-world/.blume/src/generated/app.css?direct',
    '/home/author/design-world/.blume/src/generated/app.css',
    '/disk/elsewhere/.blume/src/generated/app.css',
  ].map((id) => transform('@import "tailwindcss";\n', id))

  // Assert
  expect(transformed).toEqual([
    '@import "tailwindcss";\n@source not "/home/author/design-world/tests";\n',
    '@import "tailwindcss";\n@source not "/home/author/design-world/tests";\n',
    undefined,
  ])
})

test('a path with dot segments is written as Vite writes a module: normalized', () => {
  // Arrange
  const path = '/project/specimens/../tests/./review'

  // Act
  const written = toVitePath(path, 'linux')

  // Assert
  expect(written).toBe('/project/tests/review')
})

test("the project's folder is given as the folder is and as the disk spells it, both in Vite's form", () => {
  // Arrange
  const projectRoot = writeProject({ 'README.md': 'A project.\n' })

  // Act
  const folders = projectFoldersOf(projectRoot)

  // Assert
  expect(folders).toEqual({
    given: projectRoot.replaceAll('\\', '/'),
    real: realpathSync.native(projectRoot).replaceAll('\\', '/'),
  })
})

test("the project's folder reached through a link is given by the link, and its real path by the folder the link leads to", () => {
  // Arrange
  const projectRoot = writeProject({ 'README.md': 'A project.\n' })
  const link = join(dirname(projectRoot), 'link')
  symlinkSync('project', link)

  // Act
  const folders = projectFoldersOf(link)

  // Assert
  expect([
    folders.given.split('/').pop(),
    folders.real.split('/').pop(),
    existsSync(join(link, 'README.md')),
  ]).toEqual(['link', 'project', true])
})

test('a project folder that is not there stops the build that asks for its spellings', () => {
  // Arrange
  const projectRoot = writeProject({ 'README.md': 'A project.\n' })
  const missing = join(dirname(projectRoot), 'missing')

  // Act
  const read = () => projectFoldersOf(missing)

  // Assert
  expect(read).toThrow('ENOENT')
})

test('the real path of the project is spelled as Vite names a module: as the disk spells it, and on Windows with the drive letter it was given in', () => {
  // Arrange
  const paths = [
    ['/users/author/project', '/Users/author/Project', 'darwin'],
    ['c:\\work\\project', 'C:\\Work\\Project', 'win32'],
    ['C:\\work\\project', 'C:\\Work\\Project', 'win32'],
    ['c:\\work\\link', 'D:\\disk\\project', 'win32'],
    ['c:\\work\\project', 'C:\\Work\\Project', 'linux'],
  ] as const

  // Act
  const spelled = paths.map(([given, disk, platform]) =>
    realPathAsVite(given, disk, platform),
  )

  // Assert
  expect(spelled).toEqual([
    '/Users/author/Project',
    'c:\\Work\\Project',
    'C:\\Work\\Project',
    'D:\\disk\\project',
    'C:\\Work\\Project',
  ])
})

/**
 * Says whether a file's path is left out by any `@source not` entry that {@link sourcesLeftOutOfStyles} writes: either
 * the entry is the file itself, a folder containing it, or a glob pattern matching it.
 *
 * @param filePath - The file's absolute path, in Vite's form.
 * @param leftOut - The paths Tailwind is told not to read.
 * @returns Whether Tailwind skips the file.
 */
function isLeftOutBy(filePath: string, leftOut: readonly string[]): boolean {
  return leftOut.some((source) => {
    // A glob pattern (such as the test files rule) matches by path glob
    if (source.includes('*')) {
      return posix.matchesGlob(filePath, source)
    }
    return filePath === source || filePath.startsWith(`${source}/`)
  })
}

test('every class-names file under specimens/ is read by Tailwind and never left out by specimen-styles.ts', () => {
  // Arrange
  const projectRoot = resolve(import.meta.dirname, '..')
  const leftOut = sourcesLeftOutOfStyles(projectRoot)
  const classFiles = globSync('specimens/**/*class-names.ts', {
    cwd: projectRoot,
  }).map((file) => toVitePath(join(projectRoot, file)))

  // Act
  const skipped = classFiles.filter((file) => isLeftOutBy(file, leftOut))

  // Assert
  expect(classFiles.length).toBeGreaterThan(0)
  expect(skipped).toEqual([])
})

test('the left-out check catches a class-names file under a folder or glob that specimen-styles.ts tells Tailwind to skip', () => {
  // Arrange
  const leftOut = [
    ...sourcesLeftOutOfStyles('/project'),
    '/project/specimens/shared',
  ]
  const candidates = [
    '/project/specimens/shared/class-names.ts',
    '/project/specimens/drawer/class-names.ts',
    '/project/tests/class-names.ts',
    '/project/specimens/drawer/class-names.test.ts',
  ]

  // Act
  const skipped = candidates.filter((file) => isLeftOutBy(file, leftOut))

  // Assert
  expect(skipped).toEqual([
    '/project/specimens/shared/class-names.ts',
    '/project/tests/class-names.ts',
    '/project/specimens/drawer/class-names.test.ts',
  ])
})

test('when a build mounts no variants, it leaves out the pages/_specimens folder by a literal path with no glob brackets', () => {
  // Arrange
  const projectRoot = '/project'

  // Act
  const withoutVariants = sourcesLeftOutOfStyles(projectRoot, {
    hasVariants: false,
  })
  const added = withoutVariants.filter(
    (source) => !sourcesLeftOutOfStyles(projectRoot).includes(source),
  )

  // Assert
  expect(added).toEqual(['/project/pages/_specimens'])
  expect(added[0]?.includes('[')).toBe(false)
  expect(added[0]?.includes(']')).toBe(false)
})

test("fails loudly when leftOutSourcesTransform matched none of Blume's generated style sheets during a build, and passes once one matched", () => {
  // Arrange
  const matched = new Set<string>()
  const expected = ['/project/.blume/src/generated/app.css']
  const transform = leftOutSourcesTransform(
    expected,
    ['/project/tests'],
    { given: '/project', real: '/project' },
    'darwin',
    (file) => {
      matched.add(file)
    },
  )

  // Act
  const beforeMatchSnapshot = new Set(matched)
  transform(
    '@import "tailwindcss";\n',
    '/elsewhere/.blume/src/generated/app.css',
  )
  const afterMissSnapshot = new Set(matched)
  transform('@import "tailwindcss";\n', '/project/.blume/src/generated/app.css')
  const afterMatchSnapshot = new Set(matched)

  // Assert
  expect(() => {
    assertLeftOutSourcesApplied(beforeMatchSnapshot, expected)
  }).toThrow('matched none of Blume')
  expect(() => {
    assertLeftOutSourcesApplied(afterMissSnapshot, expected)
  }).toThrow('matched none of Blume')
  expect(() => {
    assertLeftOutSourcesApplied(afterMatchSnapshot, expected)
  }).not.toThrow()
  expect([...matched]).toEqual(['.blume/src/generated/app.css'])
})

test('pins the locked Vite version that realPathAsVite copies (8.4.0) so a Vite upgrade prompts rechecking safeRealpathSync', () => {
  // Arrange
  const documents = parseAllDocuments(
    readFileSync(new URL('../pnpm-lock.yaml', import.meta.url), 'utf8'),
  )

  // Act
  const vitePackages = documents.flatMap((doc) => {
    const parsed: unknown = doc.toJSON()
    const packages =
      typeof parsed === 'object' && parsed !== null && 'packages' in parsed
        ? parsed.packages
        : undefined
    return typeof packages === 'object' && packages !== null
      ? Object.keys(packages).filter((key) => key.startsWith('vite@'))
      : []
  })

  // Assert
  expect(vitePackages).toEqual(['vite@8.4.0'])
})
