import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { expect, test } from 'vitest'

import {
  checkProblems,
  describeStatus,
  ledgerReport,
  ledgerStatus,
  parseLedger,
  projectFileReader,
  readLedger,
} from './spec-ledger.ts'

/**
 * The ledger's files with no row in any step, and the given files over them: a test names only the file it is about.
 */
function filesOfEveryStep(
  files: Readonly<Record<string, string>>,
): Record<string, string> {
  const everyStep: Record<string, string> = {}
  // One empty list for each of the steps 0 to 21
  for (let step = 0; step <= 21; step += 1) {
    everyStep[`step-${String(step).padStart(2, '0')}.json`] = '[]'
  }
  return { ...everyStep, ...files }
}

test('reads each row with the step its file is named for, in the order of the steps', () => {
  // Arrange
  const files = filesOfEveryStep({
    'step-05.json': JSON.stringify([
      {
        id: 'CEO-I1-one-draft-at-a-time',
        from: [{ where: 'CEO review I1', line: 1868 }],
        requires: 'The review helper shows one draft at a time.',
        state: 'open',
        built: 'no',
      },
    ]),
    'step-02.json': JSON.stringify([
      {
        id: 'DES-D27-footer-names-the-licences',
        from: [{ where: 'Design review D27', line: 4800 }],
        requires: 'The footer of every page names both licences.',
        state: 'met',
        check: {
          file: 'tests/production/licence.spec.ts',
          name: 'the footer names both licences',
        },
        red: 'Without the footer in blume.config.ts the test found no footer (2026-12-02).',
      },
      {
        id: 'CEO-A5a-only-the-owner-publishes',
        from: [
          { where: 'CEO review A5a', line: 1900 },
          { where: 'Plan, Data', line: 103 },
        ],
        requires: 'Only the owner marks an entry as published.',
        state: 'owner',
        owner: 'Writes draft: false on an entry they have reviewed.',
        note: 'No agent writes it.',
      },
    ]),
  })

  // Act
  const ledger = parseLedger(files)

  // Assert
  expect(ledger.problems).toEqual([])
  expect(ledger.rows).toEqual([
    {
      step: 2,
      id: 'DES-D27-footer-names-the-licences',
      from: [{ where: 'Design review D27', line: 4800 }],
      requires: 'The footer of every page names both licences.',
      state: 'met',
      check: {
        file: 'tests/production/licence.spec.ts',
        name: 'the footer names both licences',
      },
      red: 'Without the footer in blume.config.ts the test found no footer (2026-12-02).',
    },
    {
      step: 2,
      id: 'CEO-A5a-only-the-owner-publishes',
      from: [
        { where: 'CEO review A5a', line: 1900 },
        { where: 'Plan, Data', line: 103 },
      ],
      requires: 'Only the owner marks an entry as published.',
      state: 'owner',
      owner: 'Writes draft: false on an entry they have reviewed.',
      note: 'No agent writes it.',
    },
    {
      step: 5,
      id: 'CEO-I1-one-draft-at-a-time',
      from: [{ where: 'CEO review I1', line: 1868 }],
      requires: 'The review helper shows one draft at a time.',
      state: 'open',
      built: 'no',
    },
  ])
})

test('names a step that has no file, and a file that is no step’s', () => {
  // Arrange
  const files = filesOfEveryStep({ 'notes.json': '[]', 'step-22.json': '[]' })
  delete files['step-07.json']

  // Act
  const ledger = parseLedger(files)

  // Assert
  expect(ledger.problems).toEqual([
    'spec/ledger/step-07.json: is missing: each of the steps 0 to 21 has a file, an empty list when it has no row.',
    'spec/ledger/notes.json: is no step’s file: a file of the ledger is named step-00.json to step-21.json.',
    'spec/ledger/step-22.json: is no step’s file: a file of the ledger is named step-00.json to step-21.json.',
  ])
})

test('names a file that is not JSON, and one that holds no list', () => {
  // Arrange
  const files = filesOfEveryStep({
    'step-03.json': '[{ "id": ',
    'step-04.json': '{ "rows": [] }',
  })

  // Act
  const ledger = parseLedger(files)

  // Assert
  expect(ledger.problems).toEqual([
    'spec/ledger/step-03.json: is not JSON.',
    'spec/ledger/step-04.json: holds no list of rows.',
  ])
})

test('names a row whose state is none of met, open and owner', () => {
  // Arrange
  const files = filesOfEveryStep({
    'step-09.json': JSON.stringify([
      {
        id: 'ENG-T14-search-keywords',
        from: [{ where: 'Engineering review T14', line: 5351 }],
        requires: 'Search finds an entry by its other names.',
        state: 'unknown',
      },
    ]),
  })

  // Act
  const ledger = parseLedger(files)

  // Assert
  expect(ledger.rows).toEqual([])
  expect(ledger.problems).toEqual([
    'spec/ledger/step-09.json, row "ENG-T14-search-keywords", state: A row’s state is "met", "open" or "owner".',
  ])
})

test('names a met row that names no check, and one that does not say how its check was seen to fail', () => {
  // Arrange
  const files = filesOfEveryStep({
    'step-01.json': JSON.stringify([
      {
        id: 'ENG-T4-every-file-in-a-zone',
        from: [{ where: 'Engineering review T4', line: 5311 }],
        requires: 'Every source file is in a zone.',
        state: 'met',
        red: 'A file outside every zone failed fallow (2026-12-03).',
      },
      {
        id: 'ENG-T4-specimens-only-from-the-route',
        from: [{ where: 'Engineering review T4', line: 5311 }],
        requires: 'Only the specimen route imports a specimen.',
        state: 'met',
        check: {
          file: 'component-registry.test.ts',
          name: 'the registry names no specimen',
        },
      },
    ]),
  })

  // Act
  const ledger = parseLedger(files)

  // Assert
  expect(ledger.problems).toEqual([
    'spec/ledger/step-01.json, row "ENG-T4-every-file-in-a-zone", check: A met row names its check: the test’s file and its title.',
    'spec/ledger/step-01.json, row "ENG-T4-specimens-only-from-the-route", red: A met row says how its check was seen to fail.',
  ])
})

test('names an open row that does not say how far it is built, and an owner’s row that does not say what the owner does', () => {
  // Arrange
  const files = filesOfEveryStep({
    'step-16.json': JSON.stringify([
      {
        id: 'CEO-C1-eight-system-pages',
        from: [{ where: 'CEO review C1', line: 2100 }],
        requires: 'The site introduces eight design systems.',
        state: 'open',
      },
      {
        id: 'CEO-C1-owner-names-the-systems',
        from: [{ where: 'CEO review C1', line: 2101 }],
        requires: 'The owner names the eight systems.',
        state: 'owner',
      },
    ]),
  })

  // Act
  const ledger = parseLedger(files)

  // Assert
  expect(ledger.problems).toEqual([
    'spec/ledger/step-16.json, row "CEO-C1-eight-system-pages", built: An open row says how far it is built: "yes", "partly" or "no".',
    'spec/ledger/step-16.json, row "CEO-C1-owner-names-the-systems", owner: An owner’s row says what the owner does or decides.',
  ])
})

test('names a key that a row in its state cannot have, so that an open row cannot claim a failure seen', () => {
  // Arrange
  const files = filesOfEveryStep({
    'step-12.json': JSON.stringify([
      {
        id: 'CEO-E3-get-variant',
        from: [{ where: 'CEO review E3', line: 2500 }],
        requires: 'get_variant returns the files of a variant.',
        state: 'open',
        built: 'no',
        red: 'Seen failing.',
      },
    ]),
  })

  // Act
  const ledger = parseLedger(files)

  // Assert
  expect(ledger.problems).toEqual([
    'spec/ledger/step-12.json, row "CEO-E3-get-variant", red: is not a key a row in this state has.',
  ])
})

test('names a row without an id by its place in the file, and an id that two rows share', () => {
  // Arrange
  const files = filesOfEveryStep({
    'step-03.json': JSON.stringify([
      {
        id: 'ENG-T6-schemas',
        from: [{ where: 'Engineering review T6', line: 5315 }],
        requires: 'A wrong key in an entry fails the build.',
        state: 'open',
        built: 'yes',
      },
      {
        from: [{ where: 'Engineering review T6', line: 5315 }],
        requires: 'A wrong key in a variant fails the build.',
        state: 'open',
        built: 'yes',
      },
    ]),
    'step-08.json': JSON.stringify([
      {
        id: 'ENG-T6-schemas',
        from: [{ where: 'Engineering review T6', line: 5315 }],
        requires: 'The same id again.',
        state: 'open',
        built: 'no',
      },
    ]),
  })

  // Act
  const ledger = parseLedger(files)

  // Assert
  expect(ledger.problems).toEqual([
    'spec/ledger/step-03.json, row 2, id: An id is words of letters and digits joined by hyphens, after a section’s capitals (ENG-D16-last-seen).',
    'spec/ledger/step-08.json, row "ENG-T6-schemas", id: is also the id of a row in step-03.json: an id names one row.',
  ])
})

test('names a check whose file is no test file', () => {
  // Arrange
  const files = filesOfEveryStep({
    'step-06.json': JSON.stringify([
      {
        id: 'CEO-L1-licence-files',
        from: [{ where: 'CEO review L1', line: 2700 }],
        requires: 'The repository holds both licences.',
        state: 'met',
        check: { file: 'LICENSE', name: 'MIT License' },
        red: 'Seen failing without the file (2026-12-02).',
      },
    ]),
  })

  // Act
  const ledger = parseLedger(files)

  // Assert
  expect(ledger.problems).toEqual([
    'spec/ledger/step-06.json, row "CEO-L1-licence-files", check.file: A check’s file is a test file of the project: a path that ends in .test.ts, .test.tsx or .spec.ts.',
  ])
})

test('names a check whose file does not exist, and one whose test is not in its file', () => {
  // Arrange
  const { rows } = parseLedger(
    filesOfEveryStep({
      'step-06.json': JSON.stringify([
        {
          id: 'CEO-L1-licence-files',
          from: [{ where: 'CEO review L1', line: 2700 }],
          requires: 'The repository holds both licences.',
          state: 'met',
          check: {
            file: 'licence.test.ts',
            name: 'the code is under the MIT licence',
          },
          red: 'Seen failing without the file (2026-12-02).',
        },
        {
          id: 'CEO-L1-licence-page',
          from: [{ where: 'CEO review L1', line: 2701 }],
          requires: 'A page says which licence covers what.',
          state: 'open',
          built: 'yes',
          check: {
            file: 'gone.test.ts',
            name: 'the licence page is published',
          },
        },
        {
          id: 'CEO-L1-licence-footer',
          from: [{ where: 'CEO review L1', line: 2702 }],
          requires: 'The footer names both licences.',
          state: 'met',
          check: {
            file: 'licence.test.ts',
            name: 'the footer names both licences',
          },
          red: 'Seen failing without the footer (2026-12-02).',
        },
      ]),
    }),
  )
  const texts: Readonly<Record<string, string>> = {
    'licence.test.ts': [
      "import { expect, test } from 'vitest'",
      '',
      "test('the code is under the MIT licence', () => {",
      '  expect(1).toBe(1)',
      '})',
      '',
      "// 'the footer names both licences' was a test here once",
    ].join('\n'),
  }

  // Act
  const problems = checkProblems(rows, (path) => texts[path])

  // Assert
  expect(problems).toEqual([
    'row "CEO-L1-licence-page": its check’s file gone.test.ts does not exist.',
    'row "CEO-L1-licence-footer": licence.test.ts holds no test named "the footer names both licences".',
  ])
})

test('takes a test that is commented out, or one that another call than test declares, for no test: its row names a check that never runs', () => {
  // Arrange
  const rowNaming = (id: string, name: string): Record<string, unknown> => ({
    id,
    from: [{ where: 'CEO review L1', line: 2700 }],
    requires: 'The repository holds both licences.',
    state: 'open',
    built: 'yes',
    check: { file: 'licence.test.ts', name },
  })
  const { rows } = parseLedger(
    filesOfEveryStep({
      'step-06.json': JSON.stringify([
        rowNaming(
          'CEO-L1-in-a-line-comment',
          'the code is under the MIT licence',
        ),
        rowNaming(
          'CEO-L1-in-a-block-comment',
          'the content is under CC BY 4.0',
        ),
        rowNaming('CEO-L1-in-another-call', 'the footer names both licences'),
        rowNaming('CEO-L1-in-a-string', 'the page links both licences'),
        rowNaming('CEO-L1-a-test', 'the README names both licences'),
      ]),
    }),
  )
  const texts: Readonly<Record<string, string>> = {
    'licence.test.ts': [
      "import { expect, test } from 'vitest'",
      '',
      "// test('the code is under the MIT licence', () => {",
      '//   expect(1).toBe(1)',
      '// })',
      '',
      '/*',
      "test('the content is under CC BY 4.0', () => {",
      '  expect(1).toBe(1)',
      '})',
      '*/',
      '',
      "suite.test('the footer names both licences', () => {})",
      '',
      'const laterOn = "test(\'the page links both licences\', () => {})"',
      '',
      "test('the README names both licences', () => {",
      '  expect(1).toBe(1)',
      '})',
    ].join('\n'),
  }

  // Act
  const problems = checkProblems(rows, (path) => texts[path])

  // Assert
  expect(problems).toEqual([
    'row "CEO-L1-in-a-line-comment": licence.test.ts holds no test named "the code is under the MIT licence".',
    'row "CEO-L1-in-a-block-comment": licence.test.ts holds no test named "the content is under CC BY 4.0".',
    'row "CEO-L1-in-another-call": licence.test.ts holds no test named "the footer names both licences".',
    'row "CEO-L1-in-a-string": licence.test.ts holds no test named "the page links both licences".',
  ])
})

test('finds a test whose title is written over two lines or with a variable, by the words of its source', () => {
  // Arrange
  const { rows } = parseLedger(
    filesOfEveryStep({
      'step-02.json': JSON.stringify([
        {
          id: 'DES-TOUCH-44px-targets',
          from: [{ where: 'Design review, touch', line: 4900 }],
          requires: 'Every link is a 44 px target on a phone.',
          state: 'open',
          built: 'yes',
          check: {
            file: 'tests/review/touch.spec.ts',
            name: 'on a phone every link and button of ${path} is at least 44 px high, or its row is',
          },
        },
        {
          id: 'DES-TOUCH-no-sideways-scroll',
          from: [{ where: 'Design review, widths', line: 4901 }],
          requires: 'No page scrolls sideways.',
          state: 'open',
          built: 'yes',
          check: {
            file: 'tests/review/touch.spec.ts',
            name: 'no page scrolls sideways',
          },
        },
      ]),
    }),
  )
  const texts: Readonly<Record<string, string>> = {
    'tests/review/touch.spec.ts': [
      "for (const path of ['/', '/licence']) {",
      '  test(`on a phone every link and button of ${path} is at least 44 px high, or its row is`, async ({',
      '    page,',
      '  }) => {})',
      '}',
      '',
      'test(',
      "  'no page scrolls sideways',",
      '  async ({ page }) => {},',
      ')',
    ].join('\n'),
  }

  // Act
  const problems = checkProblems(rows, (path) => texts[path])

  // Assert
  expect(problems).toEqual([])
})

test('counts the steps that are green in order, and stops at the first step that has an open row', () => {
  // Arrange
  const { rows } = parseLedger(
    filesOfEveryStep({
      'step-01.json': JSON.stringify([
        {
          id: 'ENG-T4-zones',
          from: [{ where: 'Engineering review T4', line: 5311 }],
          requires: 'Every source file is in a zone.',
          state: 'met',
          check: { file: 'zones.test.ts', name: 'every file is in a zone' },
          red: 'A file outside every zone failed the test (2026-12-03).',
        },
      ]),
      'step-02.json': JSON.stringify([
        {
          id: 'DES-MOTION-owner-judges-the-videos',
          from: [{ where: 'Design review, motion', line: 4950 }],
          requires: 'The owner judges the two motion videos.',
          state: 'owner',
          owner: 'Watches the two videos and says yes or no.',
        },
      ]),
      'step-03.json': JSON.stringify([
        {
          id: 'ENG-T6-schemas',
          from: [{ where: 'Engineering review T6', line: 5315 }],
          requires: 'A wrong key in an entry fails the build.',
          state: 'open',
          built: 'yes',
        },
        {
          id: 'ENG-T6-decision-schema',
          from: [{ where: 'Engineering review T6', line: 5315 }],
          requires: 'A decision states its question.',
          state: 'open',
          built: 'no',
        },
      ]),
      'step-04.json': JSON.stringify([
        {
          id: 'ENG-T10-lens',
          from: [{ where: 'Engineering review T10', line: 5335 }],
          requires: 'The lens test compares each tree exactly.',
          state: 'met',
          check: { file: 'tests/review/lens.spec.ts', name: 'the lens' },
          red: 'An added control failed the test (2026-12-03).',
        },
      ]),
    }),
  )

  // Act
  const status = ledgerStatus(rows)

  // Assert
  expect(status.greenThrough).toBe(2)
  expect(status.totals).toEqual({
    rows: 5,
    met: 2,
    owner: 1,
    open: 2,
    openBuilt: 1,
    openPartly: 0,
    openNotBuilt: 1,
  })
  expect(status.steps.slice(0, 5)).toEqual([
    { step: 0, met: 0, open: 0, owner: 0 },
    { step: 1, met: 1, open: 0, owner: 0 },
    { step: 2, met: 0, open: 0, owner: 1 },
    { step: 3, met: 0, open: 2, owner: 0 },
    { step: 4, met: 1, open: 0, owner: 0 },
  ])
  expect(status.firstOpen.map((row) => row.id)).toEqual([
    'ENG-T6-schemas',
    'ENG-T6-decision-schema',
  ])
})

test('counts no step green while a rule that stands through every step is open', () => {
  // Arrange
  const { rows } = parseLedger(
    filesOfEveryStep({
      'step-00.json': JSON.stringify([
        {
          id: 'DX-D8-errors-carry-a-code',
          from: [{ where: 'DX review D8', line: 128 }],
          requires:
            'Every error the project emits carries a code that does not change.',
          state: 'open',
          built: 'partly',
        },
      ]),
      'step-01.json': JSON.stringify([
        {
          id: 'ENG-T4-zones',
          from: [{ where: 'Engineering review T4', line: 5311 }],
          requires: 'Every source file is in a zone.',
          state: 'met',
          check: { file: 'zones.test.ts', name: 'every file is in a zone' },
          red: 'A file outside every zone failed the test (2026-12-03).',
        },
      ]),
    }),
  )

  // Act
  const status = ledgerStatus(rows)

  // Assert
  expect(status.greenThrough).toBe(0)
  expect(status.firstOpen.map((row) => row.id)).toEqual([
    'DX-D8-errors-carry-a-code',
  ])
})

test('counts all 21 steps green when no row is open', () => {
  // Arrange
  const { rows } = parseLedger(
    filesOfEveryStep({
      'step-21.json': JSON.stringify([
        {
          id: 'CEO-A5a-owner-publishes',
          from: [{ where: 'CEO review A5a', line: 1900 }],
          requires: 'Only the owner publishes an entry.',
          state: 'owner',
          owner: 'Writes draft: false on an entry they have reviewed.',
        },
      ]),
    }),
  )

  // Act
  const status = ledgerStatus(rows)

  // Assert
  expect(status.greenThrough).toBe(21)
  expect(status.firstOpen).toEqual([])
})

test('says in a few lines how far the plan is, step by step, and names the open rows of the first step that is not green', () => {
  // Arrange
  const { rows } = parseLedger(
    filesOfEveryStep({
      'step-01.json': JSON.stringify([
        {
          id: 'ENG-T4-zones',
          from: [{ where: 'Engineering review T4', line: 5311 }],
          requires: 'Every source file is in a zone.',
          state: 'met',
          check: { file: 'zones.test.ts', name: 'every file is in a zone' },
          red: 'A file outside every zone failed the test (2026-12-03).',
        },
      ]),
      'step-02.json': JSON.stringify([
        {
          id: 'DES-D27-footer',
          from: [{ where: 'Design review D27', line: 4800 }],
          requires: 'The footer has five columns.',
          state: 'open',
          built: 'partly',
          note: 'One line and one link so far.',
        },
        {
          id: 'DES-MOTION-owner-judges-the-videos',
          from: [{ where: 'Design review, motion', line: 4950 }],
          requires: 'The owner judges the two motion videos.',
          state: 'owner',
          owner: 'Watches the two videos and says yes or no.',
        },
      ]),
    }),
  )

  // Act
  const report = describeStatus(ledgerStatus(rows))

  // Assert
  expect(report.split('\n').slice(0, 7)).toEqual([
    'Green through step 1 of 21.',
    '3 rows: 1 met, 1 the owner’s, 1 open (0 built with a check not yet seen failing, 1 partly built, 0 not built).',
    '',
    'step  met  open  owner',
    '   0    0     0      0',
    '   1    1     0      0',
    '   2    0     1      1',
  ])
  expect(report.split('\n').slice(-3)).toEqual([
    '',
    'Open in step 2:',
    '- DES-D27-footer (partly built): The footer has five columns. One line and one link so far.',
  ])
})

test('says that no step is green while a rule that stands through every step is open', () => {
  // Arrange
  const { rows } = parseLedger(
    filesOfEveryStep({
      'step-00.json': JSON.stringify([
        {
          id: 'DX-D8-errors-carry-a-code',
          from: [{ where: 'DX review D8', line: 128 }],
          requires:
            'Every error the project emits carries a code that does not change.',
          state: 'open',
          built: 'partly',
        },
      ]),
    }),
  )

  // Act
  const report = describeStatus(ledgerStatus(rows))

  // Assert
  expect(report.split('\n')[0]).toBe('No step of 21 is green.')
  expect(report.split('\n').slice(-2)).toEqual([
    'Open among the rules that stand through every step:',
    '- DX-D8-errors-carry-a-code (partly built): Every error the project emits carries a code that does not change.',
  ])
})

test('says that no step is green while the first step has an open row', () => {
  // Arrange
  const { rows } = parseLedger(
    filesOfEveryStep({
      'step-01.json': JSON.stringify([
        {
          id: 'ENG-T4-zones',
          from: [{ where: 'Engineering review T4', line: 5311 }],
          requires: 'Every source file is in a zone.',
          state: 'open',
          built: 'no',
        },
      ]),
    }),
  )

  // Act
  const report = describeStatus(ledgerStatus(rows))

  // Assert
  expect(report.split('\n')[0]).toBe('No step of 21 is green.')
  expect(report.split('\n').slice(-2)).toEqual([
    'Open in step 1:',
    '- ENG-T4-zones (not built): Every source file is in a zone.',
  ])
})

test('reads the ledger from the files of the project’s folder', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'spec-ledger-'))
  mkdirSync(join(projectRoot, 'spec', 'ledger'), { recursive: true })
  // One file for each of the steps 0 to 21, the fifth with a row
  for (const [name, text] of Object.entries(
    filesOfEveryStep({
      'step-05.json': JSON.stringify([
        {
          id: 'CEO-I1-one-draft-at-a-time',
          from: [{ where: 'CEO review I1', line: 1868 }],
          requires: 'The review helper shows one draft at a time.',
          state: 'open',
          built: 'no',
        },
      ]),
    }),
  )) {
    writeFileSync(join(projectRoot, 'spec', 'ledger', name), text)
  }

  // Act
  const ledger = readLedger(projectRoot)

  // Assert
  expect(ledger.problems).toEqual([])
  expect(ledger.rows.map((row) => [row.step, row.id])).toEqual([
    [5, 'CEO-I1-one-draft-at-a-time'],
  ])
})

test('names the ledger’s folder when the project has none', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'spec-ledger-'))

  // Act
  const ledger = readLedger(projectRoot)

  // Assert
  expect(ledger.rows).toEqual([])
  expect(ledger.problems[0]).toBe(
    'spec/ledger/step-00.json: is missing: each of the steps 0 to 21 has a file, an empty list when it has no row.',
  )
  expect(ledger.problems.length).toBe(22)
})

test('reports the problems of a ledger that has any, and no count, as a failure', () => {
  // Arrange
  const ledger = parseLedger(
    filesOfEveryStep({
      'step-03.json': '{ "rows": [] }',
      'step-09.json': JSON.stringify([
        {
          id: 'ENG-T14-search-keywords',
          from: [{ where: 'Engineering review T14', line: 5351 }],
          requires: 'Search finds an entry by its other names.',
          state: 'done',
        },
      ]),
    }),
  )

  // Act
  const report = ledgerReport(ledger, { everyOpenRow: false })

  // Assert
  expect(report).toEqual({
    failed: true,
    text: [
      'The ledger has 2 problems, so nothing is counted:',
      '- spec/ledger/step-03.json: holds no list of rows.',
      '- spec/ledger/step-09.json, row "ENG-T14-search-keywords", state: A row’s state is "met", "open" or "owner".',
    ].join('\n'),
  })
})

test('reports the counts of a sound ledger, and on demand every open row step by step with what it lacks', () => {
  // Arrange
  const ledger = parseLedger(
    filesOfEveryStep({
      'step-05.json': JSON.stringify([
        {
          id: 'CEO-I1-one-draft-at-a-time',
          from: [{ where: 'CEO review I1', line: 1868 }],
          requires: 'The review helper shows one draft at a time.',
          state: 'open',
          built: 'no',
        },
      ]),
      'step-07.json': JSON.stringify([
        {
          id: 'ENG-T21-weekly-link-check',
          from: [{ where: 'Engineering review T21', line: 5379 }],
          requires: 'A weekly job checks every link.',
          state: 'open',
          built: 'yes',
          check: {
            file: 'scripts/fold-links.test.ts',
            name: 'folds the results of a run',
          },
          note: 'Needs a failure seen.',
        },
        {
          id: 'ENG-T22-effect-test',
          from: [{ where: 'Engineering review T22', line: 5383 }],
          requires: 'The owner runs the effect test with people.',
          state: 'owner',
          owner: 'Runs the test with five people.',
        },
      ]),
    }),
  )

  // Act
  const short = ledgerReport(ledger, { everyOpenRow: false })
  const long = ledgerReport(ledger, { everyOpenRow: true })

  // Assert
  expect(short.failed).toBe(false)
  expect(short.text.split('\n').slice(-3)).toEqual([
    '',
    'Open in step 5:',
    '- CEO-I1-one-draft-at-a-time (not built): The review helper shows one draft at a time.',
  ])
  expect(long.failed).toBe(false)
  expect(long.text.split('\n').slice(-6)).toEqual([
    '',
    'Open in step 5:',
    '- CEO-I1-one-draft-at-a-time (not built): The review helper shows one draft at a time.',
    '',
    'Open in step 7:',
    '- ENG-T21-weekly-link-check (built, its check not yet seen failing): A weekly job checks every link. Needs a failure seen.',
  ])
})

test('reads a file of the project by its path from the root, and gives nothing for a file that is not there', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'spec-ledger-'))
  mkdirSync(join(projectRoot, 'tests'))
  writeFileSync(
    join(projectRoot, 'tests', 'one.spec.ts'),
    "test('one', () => {})",
  )
  const readText = projectFileReader(projectRoot)

  // Act
  const texts = [readText('tests/one.spec.ts'), readText('tests/two.spec.ts')]

  // Assert
  expect(texts).toEqual(["test('one', () => {})", undefined])
})
