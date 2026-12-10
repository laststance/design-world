import { expect, test } from 'vitest'

import {
  meaningFileProblems,
  previewLocationOf,
  previewProblems,
  productionProblems,
  unreachablePreviewProblem,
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

/**
 * Writes a comment of Vercel's as the Vercel app writes it on a pull request: its data as base64 JSON on the first line,
 * then the table a reader sees.
 *
 * @param signature - The signature Vercel puts before the data.
 * @param project - The project's part of the data, as Vercel wrote it.
 * @returns The comment's text.
 */
function vercelCommentBody(
  signature: string,
  project: Readonly<Record<string, string>>,
): string {
  const data = Buffer.from(
    JSON.stringify({ isMonorepo: true, type: 'github', projects: [project] }),
  ).toString('base64')
  return `[vc]: #${signature}:${data}\nThe latest updates on your projects.`
}

/**
 * Makes a fake GitHub command line that answers each call it is given by the call's arguments, and refuses any other.
 *
 * @param answers - What each call prints, by its arguments joined with spaces.
 * @returns The fake.
 */
function ghAnswering(answers: Readonly<Record<string, string>>) {
  return (args: readonly string[]): string => {
    const answer = answers[args.join(' ')]
    // A call the test did not expect is a fault of the code under test
    if (answer === undefined) {
      throw new Error(`gh ${args.join(' ')} was not expected`)
    }
    return answer
  }
}

test('the live check reads the preview of each branch at the address that Vercel’s comment on its pull request names, also where the branch’s own name makes a host label over 63 characters, which Vercel shortens with a hash', () => {
  // Arrange
  const gh = ghAnswering({
    'api repos/laststance/design-world/pulls?state=all&head=laststance%3Afix%2Fread-lines-near-entries-pull-refresh':
      '[{"number":647}]',
    'api repos/laststance/design-world/issues/647/comments --paginate --slurp':
      JSON.stringify([
        [
          {
            user: { login: 'vercel[bot]' },
            body: vercelCommentBody(
              'pkSBtI5iVxMFHfEsfQYrpwmW/5Q37M+OE7kH/tGaFt4=',
              {
                name: 'design-world',
                projectId: 'prj_HQzvdktRAsfy3TZFDUcg2ViEClgJ',
                inspectorUrl:
                  'https://vercel.com/laststance/design-world/A575qCQRzqpazVsExfFAU6bjL7sy',
                previewUrl:
                  'design-world-git-fix-read-lines-near-entries-7c76f9-laststance.vercel.app',
                nextCommitStatus: 'DEPLOYED',
              },
            ),
          },
          { user: { login: 'coderabbitai[bot]' }, body: 'Walkthrough' },
        ],
      ]),
    'api repos/laststance/design-world/pulls?state=all&head=laststance%3Afix%2Fcookie-dialog-placed-before-read':
      '[{"number":706}]',
    'api repos/laststance/design-world/issues/706/comments --paginate --slurp':
      JSON.stringify([
        [
          {
            user: { login: 'vercel[bot]' },
            body: vercelCommentBody(
              'e9TlVJrgHMihGJ/L/KJ7/29m9YBO9e+6BQhgovYmJP4=',
              {
                name: 'design-world',
                projectId: 'prj_HQzvdktRAsfy3TZFDUcg2ViEClgJ',
                inspectorUrl:
                  'https://vercel.com/laststance/design-world/hP4ccLEjrfzQQkivp5wF9BRRGj6d',
                previewUrl:
                  'design-world-git-fix-cookie-dialog-placed-bef-88cb6a-laststance.vercel.app',
                nextCommitStatus: 'DEPLOYED',
              },
            ),
          },
          { user: { login: 'coderabbitai[bot]' }, body: 'Walkthrough' },
        ],
      ]),
    'api repos/laststance/design-world/pulls?state=all&head=laststance%3Afix%2Fentry-stage-faults-and-links':
      '[{"number":700}]',
    'api repos/laststance/design-world/issues/700/comments --paginate --slurp':
      JSON.stringify([
        [
          {
            user: { login: 'vercel[bot]' },
            body: vercelCommentBody(
              'tO/ZcrQOt6zIMOla7FaDDq4hZL1T2ElvoKgG7/53CUQ=',
              {
                name: 'design-world',
                projectId: 'prj_HQzvdktRAsfy3TZFDUcg2ViEClgJ',
                inspectorUrl:
                  'https://vercel.com/laststance/design-world/BAeM7REcA1S9sKpdVW8VJcvTRoSu',
                previewUrl:
                  'design-world-git-fix-entry-stage-faults-and-links-laststance.vercel.app',
                nextCommitStatus: 'DEPLOYED',
              },
            ),
          },
          { user: { login: 'ryota-murakami' }, body: 'Merged by hand.' },
        ],
      ]),
  })
  const branches = [
    'fix/read-lines-near-entries-pull-refresh',
    'fix/cookie-dialog-placed-before-read',
    'fix/entry-stage-faults-and-links',
  ]

  // Act
  const locations = branches.map((branch) =>
    previewLocationOf(gh, 'laststance/design-world', branch),
  )

  // Assert
  expect(locations).toEqual([
    {
      kind: 'found',
      address:
        'https://design-world-git-fix-read-lines-near-entries-7c76f9-laststance.vercel.app/',
    },
    {
      kind: 'found',
      address:
        'https://design-world-git-fix-cookie-dialog-placed-bef-88cb6a-laststance.vercel.app/',
    },
    {
      kind: 'found',
      address:
        'https://design-world-git-fix-entry-stage-faults-and-links-laststance.vercel.app/',
    },
  ])
})

test('a branch that no comment of Vercel’s names is read at the address Vercel’s documentation gives a branch while its host label holds 63 characters, and a longer one fails, naming the branch and the address its name makes: a comment that copies Vercel’s line is not Vercel’s, and Vercel’s comment with an empty address names nothing', () => {
  // Arrange
  const copiedLine = vercelCommentBody('copied', {
    name: 'design-world',
    previewUrl:
      'design-world-git-fix-read-lines-near-entries-7c76f9.example.org',
  })
  const gh = ghAnswering({
    'api repos/laststance/design-world/pulls?state=all&head=laststance%3AFix_The.Header':
      '[]',
    'api repos/laststance/design-world/pulls?state=all&head=laststance%3Afix%2Fa-label-of-63-characters-fit-in':
      '[]',
    'api repos/laststance/design-world/pulls?state=all&head=laststance%3Afix%2Fread-lines-near-entries-pull-refresh':
      '[{"number":647}]',
    'api repos/laststance/design-world/issues/647/comments --paginate --slurp':
      JSON.stringify([
        [{ user: { login: 'someone' }, body: copiedLine }],
        [
          { user: null, body: 'A comment of a deleted account.' },
          {
            user: { login: 'vercel[bot]' },
            body: vercelCommentBody('empty', {
              name: 'design-world',
              previewUrl: '',
            }),
          },
        ],
      ]),
  })
  const branches = [
    'Fix_The.Header',
    'fix/a-label-of-63-characters-fit-in',
    'fix/read-lines-near-entries-pull-refresh',
  ]

  // Act
  const locations = branches.map((branch) =>
    previewLocationOf(gh, 'laststance/design-world', branch),
  )

  // Assert
  expect(locations).toEqual([
    {
      kind: 'found',
      address: 'https://design-world-git-fix-the-header-laststance.vercel.app/',
    },
    {
      kind: 'found',
      address:
        'https://design-world-git-fix-a-label-of-63-characters-fit-in-laststance.vercel.app/',
    },
    {
      kind: 'not-found',
      problem:
        "No address that Vercel named was found for the preview of fix/read-lines-near-entries-pull-refresh (no pull request of the branch holds its comment), and https://design-world-git-fix-read-lines-near-entries-pull-refresh-laststance.vercel.app/, the address the branch's name makes, has a first label of 68 characters: over 63, Vercel shortens it by a rule its documentation does not give, so the preview was not read.",
    },
  ])
})

test('while GitHub does not answer, a branch whose host label fits is still read at the address Vercel’s documentation gives it, and a longer one fails with GitHub’s refusal in its sentence', () => {
  // Arrange
  const gh = (args: readonly string[]): string => {
    throw new Error(`gh ${args[0] ?? ''} failed: HTTP 503: Service Unavailable`)
  }
  const branches = [
    'fix/entry-stage-faults-and-links',
    'fix/read-lines-near-entries-pull-refresh',
  ]

  // Act
  const locations = branches.map((branch) =>
    previewLocationOf(gh, 'laststance/design-world', branch),
  )

  // Assert
  expect(locations).toEqual([
    {
      kind: 'found',
      address:
        'https://design-world-git-fix-entry-stage-faults-and-links-laststance.vercel.app/',
    },
    {
      kind: 'not-found',
      problem:
        "No address that Vercel named was found for the preview of fix/read-lines-near-entries-pull-refresh (GitHub did not answer: gh api failed: HTTP 503: Service Unavailable), and https://design-world-git-fix-read-lines-near-entries-pull-refresh-laststance.vercel.app/, the address the branch's name makes, has a first label of 68 characters: over 63, Vercel shortens it by a rule its documentation does not give, so the preview was not read.",
    },
  ])
})

test('a preview whose address gives no answer at all is reported with the branch, the address asked and the network’s reason, not a bare "fetch failed"', () => {
  // Arrange
  const cannotResolve = new TypeError('fetch failed', {
    cause: new Error(
      'getaddrinfo ENOTFOUND design-world-git-fix-read-lines-near-entries-pull-refresh-laststance.vercel.app',
    ),
  })

  // Act
  const problem = unreachablePreviewProblem(
    'fix/read-lines-near-entries-pull-refresh',
    'https://design-world-git-fix-read-lines-near-entries-pull-refresh-laststance.vercel.app/',
    cannotResolve,
  )

  // Assert
  expect(problem).toBe(
    'The preview of fix/read-lines-near-entries-pull-refresh did not answer at https://design-world-git-fix-read-lines-near-entries-pull-refresh-laststance.vercel.app/ (getaddrinfo ENOTFOUND design-world-git-fix-read-lines-near-entries-pull-refresh-laststance.vercel.app).',
  )
})
