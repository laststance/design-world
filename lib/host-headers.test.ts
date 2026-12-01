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
