import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { expect, onTestFinished, test } from 'vitest'

import {
  addSpecimenFrameRule,
  headersFileHasSpecimenFrameRule,
  headersFileWithSpecimenFrameRule,
  specimenRewritesOf,
  vercelConfigHasSpecimenFrameRule,
  vercelSourcesMayMatchOneAddress,
  withSpecimenFrameRule,
} from './host-headers.ts'

test("adds the specimen pages' frame-ancestors to a Vercel configuration after the rules it has, once", () => {
  // Arrange
  const config =
    '{"redirects":[],"headers":[{"source":"/(.*).md","headers":[{"key":"Content-Type","value":"text/markdown; charset=utf-8"}]}]}'

  // Act
  const once = withSpecimenFrameRule(config)
  const twice = withSpecimenFrameRule(once)

  // Assert
  expect([JSON.parse(once), twice === once]).toEqual([
    {
      redirects: [],
      headers: [
        {
          source: '/(.*).md',
          headers: [
            { key: 'Content-Type', value: 'text/markdown; charset=utf-8' },
          ],
        },
        {
          source: '/specimens/(.*)',
          headers: [
            {
              key: 'Content-Security-Policy',
              value: "frame-ancestors 'self'",
            },
          ],
        },
      ],
    },
    true,
  ])
})

test('counts a Vercel rule for the specimen pages only when it holds for every request and its policy lets the site alone frame them', () => {
  // Arrange
  const configs = [
    {
      headers: [
        {
          source: '/specimens/(.*)',
          headers: [
            { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
          ],
        },
      ],
    },
    {
      headers: [
        {
          source: '/specimens/(.*)',
          headers: [
            {
              key: 'content-security-policy',
              value: "default-src 'self'; frame-ancestors  'SELF'",
            },
          ],
        },
      ],
    },
    {
      headers: [
        {
          source: '/specimens/(.*)',
          headers: [{ key: 'Cache-Control', value: 'no-store' }],
        },
      ],
    },
    {
      headers: [
        {
          source: '/specimens/(.*)',
          headers: [
            { key: 'Content-Security-Policy', value: "default-src 'self'" },
          ],
        },
      ],
    },
    {
      headers: [
        {
          source: '/specimens/(.*)',
          headers: [
            {
              key: 'Content-Security-Policy',
              value: "frame-ancestors 'self' https://partner.example",
            },
          ],
        },
      ],
    },
    {
      headers: [
        {
          source: '/specimens/(.*)',
          has: [{ type: 'query', key: 'preview' }],
          headers: [
            { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
          ],
        },
      ],
    },
    {
      headers: [
        {
          source: '/drafts/specimens/(.*)',
          headers: [
            { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
          ],
        },
      ],
    },
    { redirects: [] },
  ]

  // Act
  const judged = configs.map((config) =>
    vercelConfigHasSpecimenFrameRule(JSON.stringify(config)),
  )

  // Assert
  expect(judged).toEqual([true, true, false, false, false, false, false, false])
})

test("puts the specimen pages' frame-ancestors into a Vercel rule for them that sends only a Cache-Control, keeping that header and the other rules", () => {
  // Arrange
  const config =
    '{"redirects":[],"headers":[{"source":"/(.*).md","headers":[{"key":"Content-Type","value":"text/markdown; charset=utf-8"}]},{"source":"/specimens/(.*)","headers":[{"key":"Cache-Control","value":"no-store"}]}]}'

  // Act
  const withRule = withSpecimenFrameRule(config)

  // Assert
  expect(JSON.parse(withRule)).toEqual({
    redirects: [],
    headers: [
      {
        source: '/(.*).md',
        headers: [
          { key: 'Content-Type', value: 'text/markdown; charset=utf-8' },
        ],
      },
      {
        source: '/specimens/(.*)',
        headers: [
          { key: 'Cache-Control', value: 'no-store' },
          { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
        ],
      },
    ],
  })
})

test("adds frame-ancestors 'self' to the policy of a Vercel rule for the specimen pages, keeping its directives, and lets no other site frame them", () => {
  // Arrange
  const configs = [
    {
      headers: [
        {
          source: '/specimens/(.*)',
          headers: [
            { key: 'Content-Security-Policy', value: "default-src 'self';" },
          ],
        },
      ],
    },
    {
      headers: [
        {
          source: '/specimens/(.*)',
          headers: [
            {
              key: 'Content-Security-Policy',
              value:
                "frame-ancestors 'self' https://partner.example; img-src 'self'",
            },
          ],
        },
      ],
    },
  ]

  // Act
  const withRules = configs.map((config) =>
    JSON.parse(withSpecimenFrameRule(JSON.stringify(config))),
  )

  // Assert
  expect(withRules).toEqual([
    {
      headers: [
        {
          source: '/specimens/(.*)',
          headers: [
            {
              key: 'Content-Security-Policy',
              value: "default-src 'self'; frame-ancestors 'self'",
            },
          ],
        },
      ],
    },
    {
      headers: [
        {
          source: '/specimens/(.*)',
          headers: [
            {
              key: 'Content-Security-Policy',
              value: "frame-ancestors 'self'; img-src 'self'",
            },
          ],
        },
      ],
    },
  ])
})

test('adds the rule for the specimen pages beside a Vercel rule of theirs that holds only for some requests', () => {
  // Arrange
  const config = JSON.stringify({
    headers: [
      {
        source: '/specimens/(.*)',
        has: [{ type: 'query', key: 'preview' }],
        headers: [
          { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
        ],
      },
    ],
  })

  // Act
  const withRule = withSpecimenFrameRule(config)

  // Assert
  expect(JSON.parse(withRule)).toEqual({
    headers: [
      {
        source: '/specimens/(.*)',
        has: [{ type: 'query', key: 'preview' }],
        headers: [
          { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
        ],
      },
      {
        source: '/specimens/(.*)',
        headers: [
          { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
        ],
      },
    ],
  })
})

test('reads a _headers file as Netlify and Cloudflare do: a rule in a comment, a header under another path, a line without its colon or a rule without the policy is not the rule', () => {
  // Arrange
  const headersFiles = [
    "/specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n",
    "  /specimens/*\n\tCONTENT-SECURITY-POLICY: default-src 'self'; frame-ancestors 'self'\n",
    "# /specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n",
    "/*.md\n  Content-Type: text/markdown; charset=utf-8\n# /specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n",
    "/drafts/specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n",
    "/specimens/*\n  # Content-Security-Policy: frame-ancestors 'self'\n",
    "/specimens/*\n  Content-Security-Policy frame-ancestors 'self'\n",
    '/specimens/*\n  Cache-Control: no-store\n',
    "/specimens/*\n  Content-Security-Policy: frame-ancestors 'self' https://partner.example\n",
  ]

  // Act
  const judged = headersFiles.map((headersFile) =>
    headersFileHasSpecimenFrameRule(headersFile),
  )

  // Assert
  expect(judged).toEqual([
    true,
    true,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
  ])
})

test('adds the rule to a _headers file whose only lines like it are a rule in a comment, or a rule for another path', () => {
  // Arrange
  const headersFiles = [
    "/*.md\n  Content-Type: text/markdown; charset=utf-8\n# /specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n",
    "/drafts/specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n",
  ]

  // Act
  const withRules = headersFiles.map((headersFile) =>
    headersFileWithSpecimenFrameRule(headersFile),
  )

  // Assert
  expect(withRules).toEqual([
    "/*.md\n  Content-Type: text/markdown; charset=utf-8\n# /specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n/specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n",
    "/drafts/specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n/specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n",
  ])
})

test("puts the specimen pages' frame-ancestors into a _headers rule for them that sends only a Cache-Control, under that header", () => {
  // Arrange
  const headersFile =
    '/specimens/*\n  Cache-Control: no-store\n/*\n  X-Powered-By: Blume\n'

  // Act
  const withRule = headersFileWithSpecimenFrameRule(headersFile)

  // Assert
  expect(withRule).toBe(
    "/specimens/*\n  Cache-Control: no-store\n  Content-Security-Policy: frame-ancestors 'self'\n/*\n  X-Powered-By: Blume\n",
  )
})

test("adds frame-ancestors 'self' to the policy of a _headers rule for the specimen pages, in that policy's own line", () => {
  // Arrange
  const headersFile =
    "/specimens/*\n    content-security-policy: default-src 'self';\n/*\n  X-Powered-By: Blume\n"

  // Act
  const withRule = headersFileWithSpecimenFrameRule(headersFile)

  // Assert
  expect(withRule).toBe(
    "/specimens/*\n    content-security-policy: default-src 'self'; frame-ancestors 'self'\n/*\n  X-Powered-By: Blume\n",
  )
})

test("adds the specimen pages' frame-ancestors to the end of a _headers file, once", () => {
  // Arrange
  const headersFile = '/*.md\n  Content-Type: text/markdown; charset=utf-8\n'

  // Act
  const once = headersFileWithSpecimenFrameRule(headersFile)
  const twice = headersFileWithSpecimenFrameRule(once)

  // Assert
  expect([once, twice === once]).toEqual([
    "/*.md\n  Content-Type: text/markdown; charset=utf-8\n/specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n",
    true,
  ])
})

test('reads a policy by the frame-ancestors a browser applies, in both host files: the first of each policy, and each comma-separated policy enforced on its own', () => {
  // Arrange
  const values = [
    "frame-ancestors 'none'; frame-ancestors 'self'",
    "frame-ancestors 'self'; frame-ancestors 'none'",
    "frame-ancestors 'self', frame-ancestors 'none'",
    "frame-ancestors 'self', default-src 'self'",
    "default-src 'self', frame-ancestors *",
  ]

  // Act
  const judged = values.map((value) => [
    vercelConfigHasSpecimenFrameRule(
      JSON.stringify({
        headers: [
          {
            source: '/specimens/(.*)',
            headers: [{ key: 'Content-Security-Policy', value }],
          },
        ],
      }),
    ),
    headersFileHasSpecimenFrameRule(
      `/specimens/*\n  Content-Security-Policy: ${value}\n`,
    ),
  ])

  // Assert
  expect(judged).toEqual([
    [false, false],
    [true, true],
    [false, false],
    [true, true],
    [false, false],
  ])
})

test('gives the site alone to the frame-ancestors a browser applies in each policy of a rule for the specimen pages, and drops a later one it would ignore', () => {
  // Arrange
  const headersFiles = [
    "/specimens/*\n  Content-Security-Policy: frame-ancestors 'none'; frame-ancestors 'self'\n",
    "/specimens/*\n  Content-Security-Policy: default-src 'self'; frame-ancestors *; FRAME-ANCESTORS 'self'\n",
    "/specimens/*\n  Content-Security-Policy: frame-ancestors 'self', frame-ancestors 'none'\n",
    "/specimens/*\n  Content-Security-Policy: default-src 'self', img-src *\n",
  ]

  // Act
  const withRules = headersFiles.map((headersFile) =>
    headersFileWithSpecimenFrameRule(headersFile),
  )

  // Assert
  expect(withRules).toEqual([
    "/specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n",
    "/specimens/*\n  Content-Security-Policy: default-src 'self'; frame-ancestors 'self'\n",
    "/specimens/*\n  Content-Security-Policy: frame-ancestors 'self', frame-ancestors 'self'\n",
    "/specimens/*\n  Content-Security-Policy: default-src 'self', img-src *; frame-ancestors 'self'\n",
  ])
})

test('reads a ! Content-Security-Policy line of _headers as Cloudflare does, with the space or without it: a later rule for the specimen pages takes their policy off, an earlier rule or one for other paths does not', () => {
  // Arrange
  const headersFiles = [
    "/specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n/specimens/*\n  ! Content-Security-Policy\n",
    "/specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n/*\n  !Content-Security-Policy\n",
    "/*\n  ! Content-Security-Policy\n/specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n",
    "/specimens/*\n  ! Content-Security-Policy\n  Content-Security-Policy: frame-ancestors 'self'\n",
    "/specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n/blume-assets/*.svg\n  ! Content-Security-Policy\n",
  ]

  // Act
  const judged = headersFiles.map((headersFile) =>
    headersFileHasSpecimenFrameRule(headersFile),
  )

  // Assert
  expect(judged).toEqual([false, false, true, true, true])
})

test('gives the specimen pages their policy after the last rule of _headers that takes it off, or in that rule itself when it is theirs', () => {
  // Arrange
  const headersFiles = [
    "/specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n/*\n  ! Content-Security-Policy\n  X-Powered-By: Blume\n",
    '/specimens/*\n  ! Content-Security-Policy\n/*\n  X-Powered-By: Blume\n',
  ]

  // Act
  const withRules = headersFiles.map((headersFile) =>
    headersFileWithSpecimenFrameRule(headersFile),
  )

  // Assert
  expect(withRules).toEqual([
    "/specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n/*\n  ! Content-Security-Policy\n  X-Powered-By: Blume\n/specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n",
    "/specimens/*\n  ! Content-Security-Policy\n  Content-Security-Policy: frame-ancestors 'self'\n/*\n  X-Powered-By: Blume\n",
  ])
})

test('counts a policy that a Vercel rule for the specimen pages and other pages sends them, before or after their own rule and under a condition too, as one that undoes the site alone framing them', () => {
  // Arrange
  const specimenRule = {
    source: '/specimens/(.*)',
    headers: [
      { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
    ],
  }
  const configs = [
    [
      specimenRule,
      {
        source: '/(.*)',
        headers: [
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
        ],
      },
    ],
    [
      {
        source: '/:path(.*)?',
        headers: [
          { key: 'Content-Security-Policy', value: "default-src 'self'" },
        ],
      },
      specimenRule,
    ],
    [
      specimenRule,
      {
        source: '/(.*)',
        has: [{ type: 'query', key: 'embed' }],
        headers: [
          { key: 'Content-Security-Policy', value: 'frame-ancestors *' },
        ],
      },
    ],
    [
      specimenRule,
      {
        source: '/specimens/drawer--push',
        headers: [
          { key: 'Content-Security-Policy', value: 'frame-ancestors *' },
        ],
      },
    ],
  ]

  // Act
  const judged = configs.map((headers) =>
    vercelConfigHasSpecimenFrameRule(JSON.stringify({ headers })),
  )

  // Assert
  expect(judged).toEqual([false, false, false, false])
})

test('leaves the site alone framing the specimen pages beside a Vercel policy for addresses that cannot be theirs, Vercel matching a source in its own case, or one that agrees', () => {
  // Arrange
  const specimenRule = {
    source: '/specimens/(.*)',
    headers: [
      { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
    ],
  }
  const configs = [
    [
      specimenRule,
      {
        source: '/blume-assets/(.*).svg',
        headers: [{ key: 'Content-Security-Policy', value: 'sandbox' }],
      },
    ],
    [
      specimenRule,
      {
        source: '/',
        headers: [
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
        ],
      },
    ],
    [
      specimenRule,
      {
        source: '/Specimens/(.*)',
        headers: [
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
        ],
      },
    ],
    [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'Content-Security-Policy',
            value: "default-src 'self'; frame-ancestors 'self'",
          },
        ],
      },
      specimenRule,
    ],
  ]

  // Act
  const judged = configs.map((headers) =>
    vercelConfigHasSpecimenFrameRule(JSON.stringify({ headers })),
  )

  // Assert
  expect(judged).toEqual([true, true, true, true])
})

test('counts every _headers rule whose path may match a specimen page, before or after their own rule, in any case or on a full address, and none whose path cannot', () => {
  // Arrange
  const headersFiles = [
    "/specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n/*\n  Content-Security-Policy: frame-ancestors 'none'\n",
    "/*\n  Content-Security-Policy: frame-ancestors 'none'\n/specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n",
    "/specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n/SPECIMENS/*\n  Content-Security-Policy: frame-ancestors *\n",
    "/specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\nhttps://design-world.example/*\n  Content-Security-Policy: frame-ancestors *\n",
    "/specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n/blume-assets/*.svg\n  Content-Security-Policy: sandbox\n",
    "/specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n/\n  Content-Security-Policy: frame-ancestors 'none'\n",
  ]

  // Act
  const judged = headersFiles.map((headersFile) =>
    headersFileHasSpecimenFrameRule(headersFile),
  )

  // Assert
  expect(judged).toEqual([false, false, false, false, true, true])
})

test('fails rather than write a Vercel configuration or a _headers file whose rule for the specimen pages and other pages sends them another policy, which no rule of their own can undo', () => {
  // Arrange
  const config = JSON.stringify({
    headers: [
      {
        source: '/specimens/(.*)',
        headers: [
          { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
        ],
      },
      {
        source: '/(.*)',
        headers: [
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
        ],
      },
    ],
  })
  const headersFile =
    "/specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n/*\n  Content-Security-Policy: frame-ancestors 'none'\n"

  // Act
  const repairVercelConfig = () => withSpecimenFrameRule(config)
  const repairHeadersFile = () => headersFileWithSpecimenFrameRule(headersFile)

  // Assert
  expect(repairVercelConfig).toThrow(
    "vercel.json: the rule for /(.*) covers the specimen pages beside other pages, and its Content-Security-Policy gives them another frame-ancestors than 'self' alone. Give that policy frame-ancestors 'self', or keep the rule off /specimens/.",
  )
  expect(repairHeadersFile).toThrow(
    "_headers: the rule for /* covers the specimen pages beside other pages, and its Content-Security-Policy gives them another frame-ancestors than 'self' alone. Give that policy frame-ancestors 'self', or keep the rule off /specimens/.",
  )
})

test('gives the site alone to the policy of a Vercel rule for some specimen pages, or for them under a condition, which no other page gets', () => {
  // Arrange
  const config = JSON.stringify({
    headers: [
      {
        source: '/specimens/(.*)',
        headers: [
          { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
        ],
      },
      {
        source: '/specimens/drawer--push',
        headers: [
          { key: 'Content-Security-Policy', value: 'frame-ancestors *' },
        ],
      },
      {
        source: '/specimens/(.*)',
        has: [{ type: 'query', key: 'embed' }],
        headers: [
          { key: 'Content-Security-Policy', value: "default-src 'self'" },
        ],
      },
    ],
  })

  // Act
  const withRule = withSpecimenFrameRule(config)

  // Assert
  expect(JSON.parse(withRule)).toEqual({
    headers: [
      {
        source: '/specimens/(.*)',
        headers: [
          { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
        ],
      },
      {
        source: '/specimens/drawer--push',
        headers: [
          { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
        ],
      },
      {
        source: '/specimens/(.*)',
        has: [{ type: 'query', key: 'embed' }],
        headers: [
          {
            key: 'Content-Security-Policy',
            value: "default-src 'self'; frame-ancestors 'self'",
          },
        ],
      },
    ],
  })
})

test('gives the site alone to the policy of a _headers rule for some specimen pages, in its own line, which no other page gets', () => {
  // Arrange
  const headersFile =
    "/specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n/specimens/drawer--push\n    Content-Security-Policy: frame-ancestors *\n"

  // Act
  const withRule = headersFileWithSpecimenFrameRule(headersFile)

  // Assert
  expect(withRule).toBe(
    "/specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n/specimens/drawer--push\n    Content-Security-Policy: frame-ancestors 'self'\n",
  )
})

test('tells two vercel.json sources apart where their literal starts part ways, a backslash making a character literal and a slash at the end of a path counting for nothing', () => {
  // Arrange
  const pairs: [string, string][] = [
    ['/(.*)', '/blog/:slug'],
    ['/blog/:slug', '/(.*)'],
    ['/blog/(.*)', '/docs/(.*)'],
    ['/', '/:path(.*)?'],
    ['/:path(.*)?', '/'],
    ['/', '/specimens/(.*)'],
    ['/old', '/old'],
    ['/old', '/new'],
    ['/old', '/old/'],
    ['/specimens', '/specimens/(.*)'],
    ['/\\(draft\\)/(.*)', '/draft/(.*)'],
  ]

  // Act
  const judged = pairs.map(([first, second]) =>
    vercelSourcesMayMatchOneAddress(first, second),
  )

  // Assert
  expect(judged).toEqual([
    true,
    true,
    false,
    true,
    true,
    false,
    true,
    false,
    true,
    true,
    false,
  ])
})

test('tells two vercel.json sources apart where their literal ends part ways, and takes no parameter for a literal end', () => {
  // Arrange
  const pairs: [string, string][] = [
    ['/(.*).md', '/(.*).txt'],
    ['/(.*).md', '/(.*).mdx'],
    ['/(.*).md', '/notes.md'],
    ['/(.*).md', '/notes.txt'],
    ['/blog/:slug', '/(.*)/edit'],
    ['/blog/:slug/edit', '/(.*)/view'],
    ['/(.*).md/', '/(.*).md'],
    ['/:path(.*)?', '/(.*).md'],
  ]

  // Act
  const judged = pairs.map(([first, second]) =>
    vercelSourcesMayMatchOneAddress(first, second),
  )

  // Assert
  expect(judged).toEqual([false, false, true, false, true, false, true, true])
})

test('fails rather than judge or repair a Vercel configuration with routes or a proxy, which these checks do not read, and names what it has', () => {
  // Arrange
  const specimenRule = {
    source: '/specimens/(.*)',
    headers: [
      { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
    ],
  }
  const withRoutes = JSON.stringify({
    headers: [specimenRule],
    routes: [
      {
        src: '/(.*)',
        headers: { 'Content-Security-Policy': "frame-ancestors 'none'" },
        continue: true,
      },
    ],
  })
  const withProxy = JSON.stringify({
    headers: [specimenRule],
    proxy: { entrypoint: 'proxy.ts' },
  })

  // Act
  const judgeWithRoutes = () => vercelConfigHasSpecimenFrameRule(withRoutes)
  const repairWithRoutes = () => withSpecimenFrameRule(withRoutes)
  const judgeWithProxy = () => vercelConfigHasSpecimenFrameRule(withProxy)

  // Assert
  expect(judgeWithRoutes).toThrow(
    'vercel.json has routes (a route matches by a regular expression and can set or take off any header), which these checks do not read, so they cannot tell what a specimen page gets. Write such rules as headers, redirects or rewrites instead.',
  )
  expect(repairWithRoutes).toThrow(
    'vercel.json has routes (a route matches by a regular expression and can set or take off any header), which these checks do not read, so they cannot tell what a specimen page gets. Write such rules as headers, redirects or rewrites instead.',
  )
  expect(judgeWithProxy).toThrow(
    'vercel.json has proxy (it runs Routing Middleware, code that can answer a request with any header), which these checks do not read, so they cannot tell what a specimen page gets. Write such rules as headers, redirects or rewrites instead.',
  )
})

test("puts the specimen pages' frame-ancestors into the vercel.json and the _headers a build has, and writes no file it lacks", () => {
  // Arrange
  const withBoth = mkdtempSync(join(tmpdir(), 'design-world-host-'))
  const withNone = mkdtempSync(join(tmpdir(), 'design-world-host-'))
  onTestFinished(() => {
    rmSync(withBoth, { recursive: true, force: true })
    rmSync(withNone, { recursive: true, force: true })
  })
  writeFileSync(join(withBoth, 'vercel.json'), '{"headers":[]}')
  writeFileSync(join(withBoth, '_headers'), '/*\n  X-Powered-By: Blume\n')

  // Act
  addSpecimenFrameRule(withBoth)
  addSpecimenFrameRule(withNone)

  // Assert
  expect([
    JSON.parse(readFileSync(join(withBoth, 'vercel.json'), 'utf8')),
    readFileSync(join(withBoth, '_headers'), 'utf8'),
    existsSync(join(withNone, 'vercel.json')),
    existsSync(join(withNone, '_headers')),
  ]).toEqual([
    {
      headers: [
        {
          source: '/specimens/(.*)',
          headers: [
            {
              key: 'Content-Security-Policy',
              value: "frame-ancestors 'self'",
            },
          ],
        },
      ],
    },
    "/*\n  X-Powered-By: Blume\n/specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n",
    false,
    false,
  ])
})

test('reads a vercel.json source as path-to-regexp does: an optional parameter is left out with the slash or dot before it, an escaped one stays, and a source it refuses may match any address', () => {
  // Arrange
  const pairs: [string, string][] = [
    ['/report.:format?', '/report'],
    ['/report.:format?', '/report.json'],
    ['/report\\.:format?', '/report'],
    ['/specimens.:format?/drawer--push', '/specimens/(.*)'],
    ['/docs/:section?/intro', '/docs/intro'],
    ['/files/:path*', '/files'],
    ['/a{-:b}?', '/a'],
    ['/files/:path+', '/folder'],
    ['/report?', '/elsewhere'],
    ['/(', '/elsewhere'],
    ['/:', '/elsewhere'],
  ]

  // Act
  const judged = pairs.map(([first, second]) =>
    vercelSourcesMayMatchOneAddress(first, second),
  )

  // Assert
  expect(judged).toEqual([
    true,
    true,
    false,
    true,
    true,
    true,
    true,
    false,
    true,
    true,
    true,
  ])
})

test('counts a Vercel rule that reaches a specimen page once its optional parameter is left out with its prefix, or that path-to-regexp cannot read, and fails rather than change its policy', () => {
  // Arrange
  const specimenRule = {
    source: '/specimens/(.*)',
    headers: [
      { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
    ],
  }
  const configs = ['/specimens.:format?/drawer--push', '/specimens/(('].map(
    (source) =>
      JSON.stringify({
        headers: [
          specimenRule,
          {
            source,
            headers: [
              {
                key: 'Content-Security-Policy',
                value: "frame-ancestors 'none'",
              },
            ],
          },
        ],
      }),
  )

  // Act
  const judged = configs.map((config) =>
    vercelConfigHasSpecimenFrameRule(config),
  )
  const repairs = configs.map((config) => {
    try {
      return withSpecimenFrameRule(config)
    } catch (error) {
      return error instanceof Error ? error.message : null
    }
  })

  // Assert
  expect([judged, repairs]).toEqual([
    [false, false],
    [
      "vercel.json: the rule for /specimens.:format?/drawer--push covers the specimen pages beside other pages, and its Content-Security-Policy gives them another frame-ancestors than 'self' alone. Give that policy frame-ancestors 'self', or keep the rule off /specimens/.",
      "vercel.json: the rule for /specimens/(( covers the specimen pages beside other pages, and its Content-Security-Policy gives them another frame-ancestors than 'self' alone. Give that policy frame-ancestors 'self', or keep the rule off /specimens/.",
    ],
  ])
})

test("leaves the site alone framing the specimen pages beside a policy for SVG files in both host files, since no address of a specimen page ends in .svg, and still counts one for HTML files, since the page is its folder's index.html", () => {
  // Arrange
  const specimenRule = {
    source: '/specimens/(.*)',
    headers: [
      { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
    ],
  }
  const vercelConfigs = ['/(.*).svg', '/(.*).html', '/(.*)/'].map((source) =>
    JSON.stringify({
      headers: [
        specimenRule,
        {
          source,
          headers: [
            {
              key: 'Content-Security-Policy',
              value: "sandbox; frame-ancestors 'none'",
            },
          ],
        },
      ],
    }),
  )
  const headersFiles = ['/*.svg', '/*.html', '/*/index.html', '/*/'].map(
    (path) =>
      `/specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n${path}\n  Content-Security-Policy: sandbox; frame-ancestors 'none'\n`,
  )

  // Act
  const judged = [
    vercelConfigs.map((config) => vercelConfigHasSpecimenFrameRule(config)),
    headersFiles.map((headersFile) =>
      headersFileHasSpecimenFrameRule(headersFile),
    ),
  ]

  // Assert
  expect(judged).toEqual([
    [true, false, false],
    [true, false, false, false],
  ])
})

test("adds the specimen pages' rule beside a policy for SVG files in both host files, instead of failing the build over a conflict that cannot be", () => {
  // Arrange
  const config = JSON.stringify({
    headers: [
      {
        source: '/(.*).svg',
        headers: [{ key: 'Content-Security-Policy', value: 'sandbox' }],
      },
    ],
  })
  const headersFile = '/*.svg\n  Content-Security-Policy: sandbox\n'

  // Act
  const repaired = [
    JSON.parse(withSpecimenFrameRule(config)),
    headersFileWithSpecimenFrameRule(headersFile),
  ]

  // Assert
  expect(repaired).toEqual([
    {
      headers: [
        {
          source: '/(.*).svg',
          headers: [{ key: 'Content-Security-Policy', value: 'sandbox' }],
        },
        {
          source: '/specimens/(.*)',
          headers: [
            {
              key: 'Content-Security-Policy',
              value: "frame-ancestors 'self'",
            },
          ],
        },
      ],
    },
    "/*.svg\n  Content-Security-Policy: sandbox\n/specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n",
  ])
})

test('reads a _headers header line whose value is a full address as Netlify does too, as a header of the rule above: a policy under it still covers every page, and the build fails rather than change it', () => {
  // Arrange
  const headersFile =
    "/*\n  Access-Control-Allow-Origin:https://example.test\n  Content-Security-Policy: frame-ancestors 'none'\n/specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n"

  // Act
  const hasRule = headersFileHasSpecimenFrameRule(headersFile)
  const repair = () => headersFileWithSpecimenFrameRule(headersFile)

  // Assert
  expect(hasRule).toBe(false)
  expect(repair).toThrow(
    "_headers: the rule for /* covers the specimen pages beside other pages, and its Content-Security-Policy gives them another frame-ancestors than 'self' alone. Give that policy frame-ancestors 'self', or keep the rule off /specimens/.",
  )
})

test('gives the specimen pages their policy right under their path when a header line whose value is a full address follows it, which Cloudflare takes for a rule of its own that ends theirs', () => {
  // Arrange
  const headersFile =
    "/specimens/*\n  Link:https://example.test\n  Content-Security-Policy: frame-ancestors 'self'\n"

  // Act
  const hasRule = headersFileHasSpecimenFrameRule(headersFile)
  const repaired = headersFileWithSpecimenFrameRule(headersFile)

  // Assert
  expect([
    hasRule,
    repaired,
    headersFileHasSpecimenFrameRule(repaired),
  ]).toEqual([
    false,
    "/specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n  Link:https://example.test\n  Content-Security-Policy: frame-ancestors 'self'\n",
    true,
  ])
})

test('fails rather than write a _headers file whose hosts read a policy line of the specimen pages as part of different rules, which no change in its place can give the site alone in both', () => {
  // Arrange
  const headersFile =
    '/other\nhttps://design-world.example/specimens/*\n  Content-Security-Policy: frame-ancestors *\n'

  // Act
  const repair = () => headersFileWithSpecimenFrameRule(headersFile)

  // Assert
  expect(repair).toThrow(
    "_headers: Netlify and Cloudflare read a policy line for the specimen pages as part of different rules, so no change in its place gives them frame-ancestors 'self' alone in both. Write each header line under the path it belongs to, with no header line whose value is a full address.",
  )
})

test('reads a list of policies by what they let in together, in both host files: one that lets in the site alone and one that also lets in a partner let in the site alone, two that each let in another site do not, nor one that leaves the site out', () => {
  // Arrange
  const values = [
    "frame-ancestors 'self', frame-ancestors 'self' https://partner.example",
    "frame-ancestors 'self' https://partner.example, frame-ancestors 'self'",
    "frame-ancestors 'self' https://a.example, frame-ancestors 'self' https://b.example",
    "frame-ancestors 'self', frame-ancestors https://partner.example",
  ]

  // Act
  const judged = values.map((value) => [
    vercelConfigHasSpecimenFrameRule(
      JSON.stringify({
        headers: [
          {
            source: '/specimens/(.*)',
            headers: [{ key: 'Content-Security-Policy', value }],
          },
        ],
      }),
    ),
    headersFileHasSpecimenFrameRule(
      `/specimens/*\n  Content-Security-Policy: ${value}\n`,
    ),
  ])

  // Assert
  expect(judged).toEqual([
    [true, true],
    [true, true],
    [false, false],
    [false, false],
  ])
})

test("adds the specimen pages' rule beside a catch-all policy whose list lets in the site alone together, in both host files, instead of failing the build over a conflict that is none", () => {
  // Arrange
  const value =
    "frame-ancestors 'self', frame-ancestors 'self' https://partner.example"
  const config = JSON.stringify({
    headers: [
      { source: '/(.*)', headers: [{ key: 'Content-Security-Policy', value }] },
    ],
  })
  const headersFile = `/*\n  Content-Security-Policy: ${value}\n`

  // Act
  const repaired = [
    JSON.parse(withSpecimenFrameRule(config)),
    headersFileWithSpecimenFrameRule(headersFile),
  ]

  // Assert
  expect(repaired).toEqual([
    {
      headers: [
        {
          source: '/(.*)',
          headers: [
            {
              key: 'Content-Security-Policy',
              value:
                "frame-ancestors 'self', frame-ancestors 'self' https://partner.example",
            },
          ],
        },
        {
          source: '/specimens/(.*)',
          headers: [
            {
              key: 'Content-Security-Policy',
              value: "frame-ancestors 'self'",
            },
          ],
        },
      ],
    },
    "/*\n  Content-Security-Policy: frame-ancestors 'self', frame-ancestors 'self' https://partner.example\n/specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n",
  ])
})

test('fails rather than judge or repair a Vercel configuration whose rewrite may serve a specimen page at another address, where Vercel gives it the headers of that address, and names the rewrite', () => {
  // Arrange
  const specimenRule = {
    source: '/specimens/(.*)',
    headers: [
      { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
    ],
  }
  const configs = [
    { source: '/demo/:id', destination: '/specimens/:id' },
    { source: '/:path*', destination: '/:path*' },
    {
      source: '/push',
      destination: 'https://design-world.example/specimens/drawer--push',
    },
    { source: '/push', destination: '/specimens/drawer--push/index.html' },
  ].map((rewrite) =>
    JSON.stringify({ headers: [specimenRule], rewrites: [rewrite] }),
  )

  // Act
  const outcomes = configs.flatMap((config) =>
    [vercelConfigHasSpecimenFrameRule, withSpecimenFrameRule].map((read) => {
      try {
        return String(read(config))
      } catch (error) {
        return error instanceof Error ? error.message : null
      }
    }),
  )

  // Assert
  expect(outcomes).toEqual([
    "vercel.json rewrites /demo/:id to /specimens/:id, which may be a specimen page: Vercel matches headers against the path a request asks for, so the page would arrive there without frame-ancestors 'self'. Keep the destinations of rewrites off /specimens/.",
    "vercel.json rewrites /demo/:id to /specimens/:id, which may be a specimen page: Vercel matches headers against the path a request asks for, so the page would arrive there without frame-ancestors 'self'. Keep the destinations of rewrites off /specimens/.",
    "vercel.json rewrites /:path* to /:path*, which may be a specimen page: Vercel matches headers against the path a request asks for, so the page would arrive there without frame-ancestors 'self'. Keep the destinations of rewrites off /specimens/.",
    "vercel.json rewrites /:path* to /:path*, which may be a specimen page: Vercel matches headers against the path a request asks for, so the page would arrive there without frame-ancestors 'self'. Keep the destinations of rewrites off /specimens/.",
    "vercel.json rewrites /push to https://design-world.example/specimens/drawer--push, which may be a specimen page: Vercel matches headers against the path a request asks for, so the page would arrive there without frame-ancestors 'self'. Keep the destinations of rewrites off /specimens/.",
    "vercel.json rewrites /push to https://design-world.example/specimens/drawer--push, which may be a specimen page: Vercel matches headers against the path a request asks for, so the page would arrive there without frame-ancestors 'self'. Keep the destinations of rewrites off /specimens/.",
    "vercel.json rewrites /push to /specimens/drawer--push/index.html, which may be a specimen page: Vercel matches headers against the path a request asks for, so the page would arrive there without frame-ancestors 'self'. Keep the destinations of rewrites off /specimens/.",
    "vercel.json rewrites /push to /specimens/drawer--push/index.html, which may be a specimen page: Vercel matches headers against the path a request asks for, so the page would arrive there without frame-ancestors 'self'. Keep the destinations of rewrites off /specimens/.",
  ])
})

test('judges a Vercel configuration whose rewrites serve no specimen page by its header rules alone: a page of the site, another folder, a service', () => {
  // Arrange
  const specimenRule = {
    source: '/specimens/(.*)',
    headers: [
      { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
    ],
  }
  const rewrites = [
    { source: '/(.*)', destination: '/index.html' },
    { source: '/docs/:path*', destination: '/help/:path*' },
    { source: '/api/:path*', destination: { service: 'backend' } },
    { source: '/s/:id', destination: '/s/:id/view?from=specimens' },
  ]

  // Act
  const hasRule = vercelConfigHasSpecimenFrameRule(
    JSON.stringify({ headers: [specimenRule], rewrites }),
  )

  // Assert
  expect(hasRule).toBe(true)
})

test('lists the rules of a _redirects file that serve a specimen page at another address: a rewrite, a forced one, a page for an error or one behind a query, and no redirect, comment or rewrite to another page', () => {
  // Arrange
  const redirectsFile = [
    '/demo/* /specimens/:splat 200',
    '/old-push /specimens/drawer--push 301',
    '/push /specimens/drawer--push 200!',
    '# /hidden /specimens/drawer--push 200',
    '/app/* /index.html 200',
    '/missing/* /specimens/drawer--push/index.html 404',
    '/store id=:id /SPECIMENS/:id 200',
    '/plain /specimens/drawer--push',
    '',
  ].join('\n')

  // Act
  const rewrites = specimenRewritesOf(redirectsFile)

  // Assert
  expect(rewrites).toEqual([
    '/demo/* /specimens/:splat 200',
    '/push /specimens/drawer--push 200!',
    '/missing/* /specimens/drawer--push/index.html 404',
    '/store id=:id /SPECIMENS/:id 200',
  ])
})

test('stops a build whose _redirects serves a specimen page at another address, naming the rule, before it writes either host file', () => {
  // Arrange
  const output = mkdtempSync(join(tmpdir(), 'design-world-host-'))
  onTestFinished(() => {
    rmSync(output, { recursive: true, force: true })
  })
  writeFileSync(join(output, 'vercel.json'), '{"headers":[]}')
  writeFileSync(join(output, '_headers'), '/*\n  X-Powered-By: Blume\n')
  writeFileSync(
    join(output, '_redirects'),
    '/push /specimens/drawer--push 200\n',
  )

  // Act
  const stop = (() => {
    try {
      addSpecimenFrameRule(output)
      return 'written'
    } catch (error) {
      return error instanceof Error ? error.message : null
    }
  })()

  // Assert
  expect([
    stop,
    readFileSync(join(output, 'vercel.json'), 'utf8'),
    readFileSync(join(output, '_headers'), 'utf8'),
  ]).toEqual([
    "_redirects serves a specimen page at another address (/push /specimens/drawer--push 200): Netlify and Cloudflare match _headers against the address a request asks for, so the page would arrive there without frame-ancestors 'self'. Keep the destinations of rewrites and proxies off /specimens/.",
    '{"headers":[]}',
    '/*\n  X-Powered-By: Blume\n',
  ])
})
