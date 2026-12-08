import { expect, test } from 'vitest'

import {
  meaningFileProblems,
  previewAddress,
  previewProblems,
  productionProblems,
} from './live-site.ts'
import type { LiveAnswer, LiveBinaryAnswer } from './live-site.ts'

/** What the production site answers for its home page while all is well. */
const HOME: LiveAnswer = {
  status: 200,
  location: null,
  policy: null,
  body: '<!doctype html><html lang="en"><head><title>Design World</title></head><body></body></html>',
}

/** What the production site answers for a specimen page nobody has published: the 404 page, with the frame rule. */
const SPECIMEN: LiveAnswer = {
  status: 404,
  location: null,
  policy: "frame-ancestors 'self'",
  body: '<title>Page not found - Design World</title>',
}

/** What the production site answers for a gzipped search meaning file while all is well. */
const GZIP_MEANING: LiveBinaryAnswer = {
  status: 200,
  bytes: new Uint8Array([0x1f, 0x8b, 0x08, 0x00, 0x00]),
}

test('a production site that answers its home page, its licence page and its search meaning files, has no page at an address nobody wrote, and lets the site alone frame a specimen page has no problem', () => {
  // Arrange
  const answers = {
    home: HOME,
    licence: { ...HOME, body: '<title>Licence - Design World</title>' },
    missing: { ...HOME, status: 404 },
    specimen: SPECIMEN,
    meaning: GZIP_MEANING,
    japaneseMeaning: GZIP_MEANING,
  }

  // Act
  const problems = productionProblems(answers)

  // Assert
  expect(problems).toEqual([])
})

test('a production site that is down, serves another site, answers a missing page with 200, sends a specimen page without the frame rule, or breaks a meaning file is reported, each with what it answered', () => {
  // Arrange
  const answers = {
    home: { ...HOME, status: 500 },
    licence: { ...HOME, body: '<title>Another site</title>' },
    missing: HOME,
    specimen: { ...SPECIMEN, policy: null },
    meaning: { status: 404, bytes: new Uint8Array(0) },
    japaneseMeaning: {
      status: 200,
      bytes: new TextEncoder().encode('<html>not gzip</html>'),
    },
  }

  // Act
  const problems = productionProblems(answers)

  // Assert
  expect(problems).toEqual([
    'The home page answered 500, not 200 with the title "Design World".',
    'The licence page answered 200 without the title "Licence - Design World".',
    'An address nobody wrote answered 200, not 404.',
    "A specimen page came without `frame-ancestors 'self'` in its Content-Security-Policy (it had none): the stage would be blank, or another site could frame the specimen.",
    '/search-meaning.bin.gz answered 404, not 200.',
    '/search-meaning-ja.bin.gz did not start with gzip magic bytes (1f 8b) or DWSM2/DWSM1.',
  ])
})

test('accepts a deployed meaning file with gzip magic bytes or an unzipped DWSM header, and rejects a wrong status, an empty body, a body over budget, or non-gzip bytes', () => {
  // Arrange
  const gzipped = GZIP_MEANING
  const unzippedV2: LiveBinaryAnswer = {
    status: 200,
    bytes: new TextEncoder().encode('DWSM2\nrest'),
  }
  const unzippedV1: LiveBinaryAnswer = {
    status: 200,
    bytes: new TextEncoder().encode('DWSM1\nrest'),
  }
  const wrongStatus: LiveBinaryAnswer = {
    status: 404,
    bytes: new Uint8Array([0x1f, 0x8b, 0x08]),
  }
  const emptyBody: LiveBinaryAnswer = {
    status: 200,
    bytes: new Uint8Array(0),
  }
  const oversizedBytes = new Uint8Array(4_600_001)
  oversizedBytes[0] = 0x1f
  oversizedBytes[1] = 0x8b
  const overBudget: LiveBinaryAnswer = {
    status: 200,
    bytes: oversizedBytes,
  }
  const notGzip: LiveBinaryAnswer = {
    status: 200,
    bytes: new TextEncoder().encode('<!doctype html>'),
  }

  // Act
  const results = {
    gzipped: meaningFileProblems('/search-meaning.bin.gz', gzipped, 4_600_000),
    unzippedV2: meaningFileProblems(
      '/search-meaning.bin.gz',
      unzippedV2,
      4_600_000,
    ),
    unzippedV1: meaningFileProblems(
      '/search-meaning.bin.gz',
      unzippedV1,
      4_600_000,
    ),
    wrongStatus: meaningFileProblems(
      '/search-meaning.bin.gz',
      wrongStatus,
      4_600_000,
    ),
    emptyBody: meaningFileProblems(
      '/search-meaning.bin.gz',
      emptyBody,
      4_600_000,
    ),
    overBudget: meaningFileProblems(
      '/search-meaning.bin.gz',
      overBudget,
      4_600_000,
    ),
    notGzip: meaningFileProblems('/search-meaning.bin.gz', notGzip, 4_600_000),
  }

  // Assert
  expect(results).toEqual({
    gzipped: [],
    unzippedV2: [],
    unzippedV1: [],
    wrongStatus: ['/search-meaning.bin.gz answered 404, not 200.'],
    emptyBody: ['/search-meaning.bin.gz answered with an empty body.'],
    overBudget: [
      '/search-meaning.bin.gz weighed 4600001 bytes, over the 4600000-byte budget.',
    ],
    notGzip: [
      '/search-meaning.bin.gz did not start with gzip magic bytes (1f 8b) or DWSM2/DWSM1.',
    ],
  })
})

test('a preview that sends a reader without a sign-in to Vercel’s sign-in has no problem, and one that answers with the site itself is reported: a preview is for the owner’s team alone', () => {
  // Arrange
  const address =
    'https://design-world-git-feat-step-6-milestone-one-laststance.vercel.app/'
  const answers: LiveAnswer[] = [
    {
      status: 302,
      location:
        'https://vercel.com/sso-api?url=https%3A%2F%2Fdesign-world-git-feat-step-6-milestone-one-laststance.vercel.app%2F&nonce=2653eb5d',
      policy: null,
      body: 'Protected by Vercel Authentication',
    },
    {
      status: 401,
      location: null,
      policy: null,
      body: 'Authentication Required',
    },
    HOME,
    { status: 302, location: 'https://example.org/', policy: null, body: '' },
  ]

  // Act
  const problems = answers.map((answer) => previewProblems(address, answer))

  // Assert
  expect(problems).toEqual([
    [],
    [],
    [
      'https://design-world-git-feat-step-6-milestone-one-laststance.vercel.app/ answered 200 to a reader who is not signed in: a preview is for the owner’s Vercel team alone. Turn on Vercel Authentication for the project’s previews (Settings, Deployment Protection).',
    ],
    [
      'https://design-world-git-feat-step-6-milestone-one-laststance.vercel.app/ answered 302 to https://example.org/ to a reader who is not signed in: a preview is for the owner’s Vercel team alone. Turn on Vercel Authentication for the project’s previews (Settings, Deployment Protection).',
    ],
  ])
})

test('the preview of a branch is at the address Vercel gives the branch: its name in lowercase, every other character a hyphen, between the project and the team', () => {
  // Arrange
  const branches = ['feat/step-6-milestone-one', 'Fix_The.Header', 'main']

  // Act
  const addresses = branches.map((branch) => previewAddress(branch))

  // Assert
  expect(addresses).toEqual([
    'https://design-world-git-feat-step-6-milestone-one-laststance.vercel.app/',
    'https://design-world-git-fix-the-header-laststance.vercel.app/',
    'https://design-world-git-main-laststance.vercel.app/',
  ])
})
