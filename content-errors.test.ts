import { spawnSync } from 'node:child_process'
import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { expect, onTestFinished, test } from 'vitest'

/** An entry whose frontmatter lacks its Used for. */
const ENTRY_WITHOUT_USED_FOR = [
  '---',
  'title: Drawer',
  'description: A drawer is a panel anchored to an edge of the screen.',
  'type: term',
  'area: components',
  'otherNames: [side panel]',
  'describedAs: [panel that slides in from the right, slides in from the right]',
  'notTheSameAs:',
  '  - entry: modal',
  '    difference: blocks the page behind it until it is closed',
  'describedAsJa:',
  '  - 画面の端から出てくるパネル',
  '  - 横からスライドして出てくるやつ',
  'checks:',
  '  - Escape closes the drawer.',
  '  - Focus returns to the control that opened the drawer.',
  '  - The drawer has a visible close button with an accessible name.',
  'read: []',
  'see: []',
  'search:',
  '  keywords: [side panel, slides, right]',
  '---',
  '',
].join('\n')

test('a command stopped by a content problem ends with status 1 and writes the problems to standard error, each with its code and the place that explains it, inside the message Blume gives a configuration that failed to load', () => {
  // Arrange
  const projectRoot = process.cwd()
  const fixture = mkdtempSync(join(tmpdir(), 'design-world-content-error-'))
  onTestFinished(() => {
    rmSync(fixture, { recursive: true })
  })
  mkdirSync(join(fixture, 'content/atlas/components'), { recursive: true })
  // The fixture is a project of its own that has the catalog read its content, as the site's configuration does
  symlinkSync(join(projectRoot, 'node_modules'), join(fixture, 'node_modules'))
  writeFileSync(
    join(fixture, 'blume.config.ts'),
    [
      // The configuration is a plain object, as `defineConfig` of Blume hands it back: importing `blume` for that makes
      // Blume's loader compile the 250 files of its core from source, which took 0.9 s of this test's 1.4 s on a machine
      // with no cache of the compiled files, as a runner of CI has
      `import { loadCatalog } from ${JSON.stringify(join(projectRoot, 'lib/catalog.ts'))}`,
      'loadCatalog({ projectRoot: import.meta.dirname })',
      // With a content root of its own, the fixture's command ends well unless the catalog stops it
      "export default { title: 'A fixture', content: { root: 'content' } }",
      '',
    ].join('\n'),
  )
  writeFileSync(join(fixture, 'content/index.mdx'), '---\ntitle: Home\n---\n')
  writeFileSync(
    join(fixture, 'content/atlas/index.mdx'),
    '---\ntitle: Atlas\n---\n',
  )
  writeFileSync(
    join(fixture, 'content/atlas/components/index.mdx'),
    '---\ntitle: Components\n---\n',
  )
  writeFileSync(
    join(fixture, 'content/atlas/components/drawer.mdx'),
    ENTRY_WITHOUT_USED_FOR,
  )

  // Act
  // `sync` loads the configuration through `prepareProject`, as `check`, `build` and `dev` do, where `validate` reports
  // through a catch of its own: this is the path of the build and of the dev server. It starts less of Blume than `check`,
  // which starts Astro's language server first (0.3 s of 1.0 s with no cache of compiled files, as a runner has), and
  // the three print the same message byte for byte
  const run = spawnSync(
    process.execPath,
    [join(projectRoot, 'node_modules/blume/bin/blume.mjs'), 'sync'],
    {
      cwd: fixture,
      encoding: 'utf8',
      env: {
        ...process.env,
        FORCE_COLOR: undefined,
        NO_COLOR: '1',
      },
    },
  )

  // Assert
  expect({
    status: run.status,
    standardOutput: run.stdout,
    standardError: run.stderr,
  }).toEqual({
    status: 1,
    standardOutput: '',
    standardError: [
      'BLUME_CONFIG_LOAD_FAILED Failed to load config: The content has a problem:',
      '- content/atlas/components/drawer.mdx, usedFor: is missing: add it (expected string). (DW1101)',
      'ERRORS.md explains each code under a heading of its own: ERRORS.md#dw1101',
      '  at blume.config.ts',
      '  docs: https://useblume.dev/docs/configuration',
      '',
      '1 error(s)',
      '',
    ].join('\n'),
  })
})
