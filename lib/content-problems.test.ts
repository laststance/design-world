import { expect, test } from 'vitest'
import { z } from 'zod'

import {
  CONTENT_PROBLEMS,
  describeProblems,
  keyFromPath,
  problemAnchor,
  problemOf,
  problemsFromIssues,
  RETIRED_CONTENT_PROBLEMS,
} from './content-problems.ts'

test('keeps every code with the meaning it was given: none is renumbered or reused, and a code whose rule is gone stays on record as retired', () => {
  // Arrange
  const live = CONTENT_PROBLEMS
  const retired = RETIRED_CONTENT_PROBLEMS

  // Act
  const codes = {
    live: Object.fromEntries(Object.entries(live)),
    retired: Object.fromEntries(Object.entries(retired)),
  }
  const codesInBothLists = Object.keys(live).filter((code) =>
    Object.hasOwn(retired, code),
  )

  // Assert
  expect(codes).toEqual({
    live: {
      DW1001: 'A file or a folder of the content is a link',
      DW1002: 'The frontmatter of a page is not YAML',
      DW1003: 'A variant file is not JSON',
      DW1101: 'A key is missing',
      DW1102: 'A file has a key it cannot have',
      DW1103: 'A value does not fit its key',
      DW1104: 'A check is written twice',
      DW1106: 'A variant id does not start with its entry id',
      DW1107: 'A variant that is no trial says whether it was chosen',
      DW1108: 'A find or a trial lacks the hash of its source',
      DW1109: 'A variant made for this site has the hash of a source',
      DW1112: 'The Used for of an entry breaks its writing rule',
      DW1201: 'An entry is not at content/atlas/<area>/<entry-id>.mdx',
      DW1202: 'An entry names another area than its folder',
      DW1203: 'A page whose address comes from its file sets a slug',
      DW1204: 'The search keywords of an entry differ from the derived ones',
      DW1205: 'Two entries have one id',
      DW1206: 'Two entries have one title',
      DW1207: 'An entry names itself as a near entry',
      DW1208: 'A near entry does not exist',
      DW1209: 'An other name of an entry is the name of another entry',
      DW1210: 'Two entries hold one other name or kind',
      DW1211: 'A kind of an entry is the name of another entry',
      DW1301: 'A variant file is not at variants/<entry-id>/<variant-id>.json',
      DW1302: 'A variant id differs from its file name',
      DW1303: 'A variant names another entry than its folder',
      DW1304: 'The entry of a variant does not exist',
      DW1305: 'Two variants of an entry claim one position',
      DW1308: 'The specimen file of a variant does not exist',
      DW1309:
        'The added day of a variant is not a day its file could have entered main',
      DW1401: 'An index page the site links to is missing',
      DW1403: 'A page in the Atlas is no entry',
      DW1405: 'A page says it is a draft',
      DW1601: 'A decision is not at content/decisions/<slug>.mdx',
      DW1602: 'A decision names a variant that does not exist',
      DW1603: 'A decision names a variant twice',
      DW1605: "A page in the decisions' folder is no decision",
      DW1606: 'Two decisions have one title',
      DW1801: 'A pick is not at content/galleries/picks/<slug>.mdx',
      DW1802: 'The galleries are not on content/galleries/index.mdx',
      DW1803: 'Two galleries have one id or one name',
      DW1804: 'A pick names a gallery that does not exist',
      DW1805: "An address of a pick is not on its gallery's site",
      DW1806: 'Two picks have one title',
      DW1807:
        "A page in the galleries' folder is no galleries page and no pick",
      DW1808: 'A pick gives one address twice',
      DW2201: 'A line of CHANGELOG.md is not in the format of a version',
      DW2202:
        'A version of CHANGELOG.md lacks a field or a section, or has one twice',
      DW2203: 'A number or a date of CHANGELOG.md is not valid',
      DW2204: 'The versions of CHANGELOG.md are repeated or out of order',
      DW2205:
        'A version of CHANGELOG.md names an area that does not exist, or one twice',
      DW2206: 'The numbers of a version of CHANGELOG.md do not add up',
      DW3101: 'A title is not in sentence case',
      DW3102: 'A text holds a curly quotation mark',
      DW3103: "A sentence of the site's own has an American spelling",
      DW3401: 'A Japanese name of an entry is no name',
      DW3402: 'A Japanese name of an entry is written twice',
      DW3403: 'The address of a Japanese name is no https address',
      DW1901: 'An exhibition is not at content/exhibitions/<slug>.mdx',
      DW1902: "A page in the exhibitions' folder is no exhibition",
      DW1903: 'Two exhibitions have one title',
      DW1904: 'An exhibition names an entry that does not exist',
      DW1905:
        'A piece id does not start with its exhibition, or two pieces share it',
      DW1906: 'The specimen file of a piece does not exist',
      DW1907: 'The index page of the exhibitions is missing',
      DW1701: 'A system is not at content/systems/<slug>.mdx',
      DW1702: "A page in the systems' folder is no system",
      DW1703: 'Two systems have one title',
    },
    retired: {
      DW1004: 'A source file is not YAML',
      DW1005: 'The list of checked variants is not JSON',
      DW1105: 'A lastSeen is later than tomorrow',
      DW1110: 'A use has the day of a review or its hash without the other',
      DW1111:
        'A variant is checked without the hash of its review, or a draft with one',
      DW1306: 'A checked variant is not on the list of checked variants',
      DW1307: 'An id on the list of checked variants names no variant',
      DW1402: 'An index page is a draft',
      DW1404: 'A page does not say whether it is a draft',
      DW1501: 'A source file is not at content/sources/<id>.yaml',
      DW1502: 'A use names a source that does not exist',
      DW1503: 'Two source files have one address',
      DW1604:
        'A published decision compares a variant that production does not show',
      DW2001: 'The review helper was started without a terminal',
      DW2002: 'The review helper was given an argument it does not know',
      DW2003: 'A variant to take down does not exist',
      DW2004: 'A variant to take down is not published',
    },
  })
  expect(codesInBothLists).toEqual([])
})

test('a failed command lists each problem with its file, its key and its code, then names the place that explains each code, once', () => {
  // Arrange
  const problems = [
    {
      code: 'DW1304',
      file: 'variants/popover/popover--anchored.json',
      key: 'entry',
      message: 'no entry "popover" exists.',
    },
    {
      code: 'DW1101',
      file: 'content/atlas/components/drawer.mdx',
      key: 'usedFor',
      message: 'is missing: add it (expected string).',
    },
    {
      code: 'DW1101',
      file: 'content/atlas/components/modal.mdx',
      key: 'usedFor',
      message: 'is missing: add it (expected string).',
    },
  ] as const

  // Act
  const message = describeProblems(problems)

  // Assert
  expect(message).toBe(
    [
      'The content has 3 problems:',
      '- variants/popover/popover--anchored.json, entry: no entry "popover" exists. (DW1304)',
      '- content/atlas/components/drawer.mdx, usedFor: is missing: add it (expected string). (DW1101)',
      '- content/atlas/components/modal.mdx, usedFor: is missing: add it (expected string). (DW1101)',
      'ERRORS.md explains each code under a heading of its own: ERRORS.md#dw1101, ERRORS.md#dw1304',
    ].join('\n'),
  )
})

test('the place that explains a code is the heading of its name in ERRORS.md, in lower case as an address writes it', () => {
  // Arrange
  const code = 'DW1208'

  // Act
  const anchor = problemAnchor(code)

  // Assert
  expect(anchor).toBe('ERRORS.md#dw1208')
})

test('a key inside a list is written the way a reader finds it in the file', () => {
  // Arrange
  const path = ['notTheSameAs', 0, 'entry']

  // Act
  const key = keyFromPath(path)

  // Assert
  expect(key).toBe('notTheSameAs[0].entry')
})

test('a problem with the file as a whole says so, where it has no key to name', () => {
  // Arrange
  const path: PropertyKey[] = []

  // Act
  const key = keyFromPath(path)

  // Assert
  expect(key).toBe('(whole file)')
})

test('a key the file does not have is reported as missing, with what belongs there', () => {
  // Arrange
  const schema = z.strictObject({
    usedFor: z.string(),
    platform: z.enum(['web', 'desktop']),
  })
  const data = {}

  // Act
  const problems = problemsFromIssues(
    'variants/drawer/drawer--push.json',
    schema.safeParse(data).error?.issues ?? [],
    data,
  )

  // Assert
  expect(problems).toEqual([
    {
      code: 'DW1101',
      file: 'variants/drawer/drawer--push.json',
      key: 'usedFor',
      message: 'is missing: add it (expected string).',
    },
    {
      code: 'DW1101',
      file: 'variants/drawer/drawer--push.json',
      key: 'platform',
      message: 'is missing: add it (expected one of "web"|"desktop").',
    },
  ])
})

test('a missing key whose schema says what to write is reported in the schema’s own words', () => {
  // Arrange
  const schema = z.strictObject({
    draft: z.boolean({ error: 'does not say whether the entry is published.' }),
  })
  const data = {}

  // Act
  const problems = problemsFromIssues(
    'content/atlas/components/drawer.mdx',
    schema.safeParse(data).error?.issues ?? [],
    data,
  )

  // Assert
  expect(problems).toEqual([
    {
      code: 'DW1101',
      file: 'content/atlas/components/drawer.mdx',
      key: 'draft',
      message: 'does not say whether the entry is published.',
    },
  ])
})

test('a key the file cannot have is reported by its own name, one problem for each', () => {
  // Arrange
  const schema = z.strictObject({ read: z.array(z.strictObject({})) })
  const data = { read: [{ author: 'A. Writer', year: 2026 }] }

  // Act
  const problems = problemsFromIssues(
    'content/atlas/components/drawer.mdx',
    schema.safeParse(data).error?.issues ?? [],
    data,
  )

  // Assert
  expect(problems).toEqual([
    {
      code: 'DW1102',
      file: 'content/atlas/components/drawer.mdx',
      key: 'read[0].author',
      message:
        'is not a key this file can have: remove it, or declare it in lib/schemas.ts.',
    },
    {
      code: 'DW1102',
      file: 'content/atlas/components/drawer.mdx',
      key: 'read[0].year',
      message:
        'is not a key this file can have: remove it, or declare it in lib/schemas.ts.',
    },
  ])
})

test('a value that does not fit its key is quoted before what the schema says of it', () => {
  // Arrange
  const schema = z.strictObject({
    notTheSameAs: z.array(z.strictObject({ entry: z.string() })),
  })
  const data = { notTheSameAs: [{ entry: 7 }] }

  // Act
  const problems = problemsFromIssues(
    'content/atlas/components/drawer.mdx',
    schema.safeParse(data).error?.issues ?? [],
    data,
  )

  // Assert
  expect(problems).toEqual([
    {
      code: 'DW1103',
      file: 'content/atlas/components/drawer.mdx',
      key: 'notTheSameAs[0].entry',
      message: 'is 7: Invalid input: expected string, received number',
    },
  ])
})

test('a long value is quoted up to eighty characters, so that a problem stays on one line of a terminal', () => {
  // Arrange
  const schema = z.strictObject({ checks: z.array(z.string()).max(1) })
  const data = {
    checks: [
      'Escape closes the drawer.',
      'Focus returns to the control that opened the drawer.',
      'The drawer has a visible close button with an accessible name.',
    ],
  }

  // Act
  const problems = problemsFromIssues(
    'content/atlas/components/drawer.mdx',
    schema.safeParse(data).error?.issues ?? [],
    data,
  )

  // Assert
  expect(problems).toEqual([
    {
      code: 'DW1103',
      file: 'content/atlas/components/drawer.mdx',
      key: 'checks',
      message:
        'is ["Escape closes the drawer.","Focus returns to the control that opened the draw…: Too big: expected array to have <=1 items',
    },
  ])
})

test('a rule of a schema that names its own problem keeps its code and its whole message', () => {
  // Arrange
  const schema = z
    .strictObject({ id: z.string(), entry: z.string() })
    .superRefine((variant, context) => {
      // The rule under test: an id that does not begin with its entry
      if (!variant.id.startsWith(variant.entry)) {
        context.addIssue({
          code: 'custom',
          path: ['id'],
          message: `is "${variant.id}", but its entry is "${variant.entry}".`,
          params: problemOf('DW1106'),
        })
      }
    })
  const data = { id: 'modal--push', entry: 'drawer' }

  // Act
  const problems = problemsFromIssues(
    'variants/drawer/modal--push.json',
    schema.safeParse(data).error?.issues ?? [],
    data,
  )

  // Assert
  expect(problems).toEqual([
    {
      code: 'DW1106',
      file: 'variants/drawer/modal--push.json',
      key: 'id',
      message: 'is "modal--push", but its entry is "drawer".',
    },
  ])
})

test('a rule that names no problem of its own, or one the project does not know, is a value that does not fit', () => {
  // Arrange
  const schema = z.strictObject({
    title: z.string().refine((title) => title !== 'Untitled', {
      error: 'Give the page a title of its own.',
      params: { problem: 'DW9999' },
    }),
  })
  const data = { title: 'Untitled' }

  // Act
  const problems = problemsFromIssues(
    'content/about.mdx',
    schema.safeParse(data).error?.issues ?? [],
    data,
  )

  // Assert
  expect(problems).toEqual([
    {
      code: 'DW1103',
      file: 'content/about.mdx',
      key: 'title',
      message: 'is "Untitled": Give the page a title of its own.',
    },
  ])
})

test('a file whose data is no object at all is quoted whole', () => {
  // Arrange
  const schema = z.strictObject({ id: z.string() })
  const data = ['drawer--overlay']

  // Act
  const problems = problemsFromIssues(
    'variants/drawer/drawer--overlay.json',
    schema.safeParse(data).error?.issues ?? [],
    data,
  )

  // Assert
  expect(problems).toEqual([
    {
      code: 'DW1103',
      file: 'variants/drawer/drawer--overlay.json',
      key: '(whole file)',
      message:
        'is ["drawer--overlay"]: Invalid input: expected object, received array',
    },
  ])
})
