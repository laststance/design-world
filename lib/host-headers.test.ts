import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { expect, onTestFinished, test } from 'vitest'

import {
  addImmutableAssetCacheRule,
  addSpecimenFrameRule,
  assertCheckoutRootLetsOnlyTheSiteFrame,
  assertOutputCarriesTheRule,
  assertStaticBuild,
  headersFileHasImmutableAssetCacheRule,
  headersFileHasSpecimenFrameRule,
  headersFileWithImmutableAssetCacheRule,
  headersFileWithSpecimenFrameRule,
  hostRewriteFilesIn,
  nonRedirectRulesOf,
  vercelConfigHasImmutableAssetCacheRule,
  vercelConfigHasSpecimenFrameRule,
  vercelSourcesMayMatchOneAddress,
  withImmutableAssetCacheRule,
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
    "vercel.json: the rule for /(.*) covers the specimen pages beside other pages, and its Content-Security-Policy does not let the site alone frame them: each policy of it with a frame-ancestors must let the site in, by 'self' or * (these checks do not read a host name or a scheme as the site), and one of them must let in 'self' alone. Give that policy frame-ancestors 'self', or keep the rule off /specimens/.",
  )
  expect(repairHeadersFile).toThrow(
    "_headers: the rule for /* covers the specimen pages beside other pages, and its Content-Security-Policy does not let the site alone frame them: each policy of it with a frame-ancestors must let the site in, by 'self' or * (these checks do not read a host name or a scheme as the site), and one of them must let in 'self' alone. Give that policy frame-ancestors 'self', or keep the rule off /specimens/.",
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
    'vercel.json has routes (a route matches by a regular expression and can set or take off any header), which these checks do not read, so they cannot tell what a specimen page gets. Remove what they do not read, or teach lib/host-headers.ts to read it.',
  )
  expect(repairWithRoutes).toThrow(
    'vercel.json has routes (a route matches by a regular expression and can set or take off any header), which these checks do not read, so they cannot tell what a specimen page gets. Remove what they do not read, or teach lib/host-headers.ts to read it.',
  )
  expect(judgeWithProxy).toThrow(
    'vercel.json has proxy (it runs Routing Middleware, code that can answer a request with any header), which these checks do not read, so they cannot tell what a specimen page gets. Remove what they do not read, or teach lib/host-headers.ts to read it.',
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

test('stops a build Blume publishes whose output lacks vercel.json or _headers, naming what it lacks, since nothing in a build says which host it goes to; passes one with both, the rule written into both, and one in a runtime folder of its own, which Blume never publishes', () => {
  // Arrange
  const projects = mkdtempSync(join(tmpdir(), 'design-world-host-'))
  onTestFinished(() => {
    rmSync(projects, { recursive: true, force: true })
  })
  mkdirSync(join(projects, 'neither/dist'), { recursive: true })
  writeFileSync(join(projects, 'neither/dist/index.html'), '<!doctype html>\n')
  mkdirSync(join(projects, 'headers/dist'), { recursive: true })
  writeFileSync(
    join(projects, 'headers/dist/_headers'),
    '/*\n  X-Powered-By: Blume\n',
  )
  mkdirSync(join(projects, 'vercel/dist'), { recursive: true })
  writeFileSync(join(projects, 'vercel/dist/vercel.json'), '{"headers":[]}')
  mkdirSync(join(projects, 'both/dist'), { recursive: true })
  writeFileSync(
    join(projects, 'both/dist/_headers'),
    '/*\n  X-Powered-By: Blume\n',
  )
  writeFileSync(join(projects, 'both/dist/vercel.json'), '{"headers":[]}')
  mkdirSync(join(projects, 'review/.blume-review/dist'), { recursive: true })
  writeFileSync(
    join(projects, 'review/.blume-review/dist/index.html'),
    '<!doctype html>\n',
  )
  const builds: [string, string][] = [
    [join(projects, 'neither/dist'), join(projects, 'neither/.blume')],
    [join(projects, 'headers/dist'), join(projects, 'headers/.blume')],
    [join(projects, 'vercel/dist'), join(projects, 'vercel/.blume')],
    [join(projects, 'both/dist'), join(projects, 'both/.blume')],
    [
      join(projects, 'review/.blume-review/dist'),
      join(projects, 'review/.blume-review'),
    ],
  ]

  // Act
  const outcomes = builds.map(([output, runtimeFolder]) => {
    try {
      addSpecimenFrameRule(output)
      assertOutputCarriesTheRule(output, runtimeFolder)
      return 'passed'
    } catch (error) {
      return error instanceof Error ? error.message : null
    }
  })

  // Assert
  expect([
    outcomes,
    readFileSync(join(projects, 'both/dist/_headers'), 'utf8'),
    JSON.parse(readFileSync(join(projects, 'both/dist/vercel.json'), 'utf8')),
    [
      'neither/dist/vercel.json',
      'neither/dist/_headers',
      'headers/dist/vercel.json',
      'vercel/dist/_headers',
    ].filter((file) => existsSync(join(projects, file))),
  ]).toEqual([
    [
      "The build's output lacks vercel.json and _headers. Blume's default static build (deployment: { site }) writes both vercel.json and _headers, and nothing in a build's output says which host it will go to: a deploy of it to Vercel reads vercel.json, one to Netlify or Cloudflare Pages reads _headers, so each must carry the specimen pages' frame-ancestors 'self', or the host whose file is missing sends no rule and any site can frame a specimen page. A build for one host alone (a host adapter with output: \"static\") needs lib/host-headers.ts taught which host it is for.",
      "The build's output lacks vercel.json. Blume's default static build (deployment: { site }) writes both vercel.json and _headers, and nothing in a build's output says which host it will go to: a deploy of it to Vercel reads vercel.json, one to Netlify or Cloudflare Pages reads _headers, so each must carry the specimen pages' frame-ancestors 'self', or the host whose file is missing sends no rule and any site can frame a specimen page. A build for one host alone (a host adapter with output: \"static\") needs lib/host-headers.ts taught which host it is for.",
      "The build's output lacks _headers. Blume's default static build (deployment: { site }) writes both vercel.json and _headers, and nothing in a build's output says which host it will go to: a deploy of it to Vercel reads vercel.json, one to Netlify or Cloudflare Pages reads _headers, so each must carry the specimen pages' frame-ancestors 'self', or the host whose file is missing sends no rule and any site can frame a specimen page. A build for one host alone (a host adapter with output: \"static\") needs lib/host-headers.ts taught which host it is for.",
      'passed',
      'passed',
    ],
    "/*\n  X-Powered-By: Blume\n/specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n",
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
    [],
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
      "vercel.json: the rule for /specimens.:format?/drawer--push covers the specimen pages beside other pages, and its Content-Security-Policy does not let the site alone frame them: each policy of it with a frame-ancestors must let the site in, by 'self' or * (these checks do not read a host name or a scheme as the site), and one of them must let in 'self' alone. Give that policy frame-ancestors 'self', or keep the rule off /specimens/.",
      "vercel.json: the rule for /specimens/(( covers the specimen pages beside other pages, and its Content-Security-Policy does not let the site alone frame them: each policy of it with a frame-ancestors must let the site in, by 'self' or * (these checks do not read a host name or a scheme as the site), and one of them must let in 'self' alone. Give that policy frame-ancestors 'self', or keep the rule off /specimens/.",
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
    "_headers: the rule for /* covers the specimen pages beside other pages, and its Content-Security-Policy does not let the site alone frame them: each policy of it with a frame-ancestors must let the site in, by 'self' or * (these checks do not read a host name or a scheme as the site), and one of them must let in 'self' alone. Give that policy frame-ancestors 'self', or keep the rule off /specimens/.",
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

test("reads a list of policies by what they let in together also where one lets in any page (*): beside one that lets in the site alone it lets in the site alone, in both host files, and alone or beside a partner's it does not", () => {
  // Arrange
  const values = [
    "frame-ancestors 'self', frame-ancestors *",
    "frame-ancestors *, frame-ancestors 'self'",
    'frame-ancestors *',
    "frame-ancestors 'self' https://partner.example, frame-ancestors *",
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

test("adds the specimen pages' rule beside a catch-all policy whose list lets in the site alone together with one that lets in any page, in both host files, instead of failing the build", () => {
  // Arrange
  const value = "frame-ancestors 'self', frame-ancestors *"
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
              value: "frame-ancestors 'self', frame-ancestors *",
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
    "/*\n  Content-Security-Policy: frame-ancestors 'self', frame-ancestors *\n/specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n",
  ])
})

test('does not read a host name or a scheme as letting the site in, in both host files, and fails the build on a catch-all policy that needs it, saying so', () => {
  // Arrange
  const values = [
    "frame-ancestors 'self', frame-ancestors https://design-world.example",
    "frame-ancestors 'self', frame-ancestors https:",
  ]
  const config = JSON.stringify({
    headers: [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'Content-Security-Policy',
            value: "frame-ancestors 'self', frame-ancestors https:",
          },
        ],
      },
    ],
  })
  const headersFile =
    "/*\n  Content-Security-Policy: frame-ancestors 'self', frame-ancestors https:\n"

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
  const repairVercelConfig = () => withSpecimenFrameRule(config)
  const repairHeadersFile = () => headersFileWithSpecimenFrameRule(headersFile)

  // Assert
  expect(judged).toEqual([
    [false, false],
    [false, false],
  ])
  expect(repairVercelConfig).toThrow(
    "vercel.json: the rule for /(.*) covers the specimen pages beside other pages, and its Content-Security-Policy does not let the site alone frame them: each policy of it with a frame-ancestors must let the site in, by 'self' or * (these checks do not read a host name or a scheme as the site), and one of them must let in 'self' alone. Give that policy frame-ancestors 'self', or keep the rule off /specimens/.",
  )
  expect(repairHeadersFile).toThrow(
    "_headers: the rule for /* covers the specimen pages beside other pages, and its Content-Security-Policy does not let the site alone frame them: each policy of it with a frame-ancestors must let the site in, by 'self' or * (these checks do not read a host name or a scheme as the site), and one of them must let in 'self' alone. Give that policy frame-ancestors 'self', or keep the rule off /specimens/.",
  )
})

test('fails rather than judge or repair a Vercel configuration with rewrites, which these checks do not read, also one that serves a specimen page at another address, and says why', () => {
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
    'vercel.json has rewrites (a rewrite can serve a specimen page at an address its frame rule does not cover, since a host matches header rules against the address asked for), which these checks do not read, so they cannot tell what a specimen page gets. Remove what they do not read, or teach lib/host-headers.ts to read it.',
    'vercel.json has rewrites (a rewrite can serve a specimen page at an address its frame rule does not cover, since a host matches header rules against the address asked for), which these checks do not read, so they cannot tell what a specimen page gets. Remove what they do not read, or teach lib/host-headers.ts to read it.',
    'vercel.json has rewrites (a rewrite can serve a specimen page at an address its frame rule does not cover, since a host matches header rules against the address asked for), which these checks do not read, so they cannot tell what a specimen page gets. Remove what they do not read, or teach lib/host-headers.ts to read it.',
    'vercel.json has rewrites (a rewrite can serve a specimen page at an address its frame rule does not cover, since a host matches header rules against the address asked for), which these checks do not read, so they cannot tell what a specimen page gets. Remove what they do not read, or teach lib/host-headers.ts to read it.',
    'vercel.json has rewrites (a rewrite can serve a specimen page at an address its frame rule does not cover, since a host matches header rules against the address asked for), which these checks do not read, so they cannot tell what a specimen page gets. Remove what they do not read, or teach lib/host-headers.ts to read it.',
    'vercel.json has rewrites (a rewrite can serve a specimen page at an address its frame rule does not cover, since a host matches header rules against the address asked for), which these checks do not read, so they cannot tell what a specimen page gets. Remove what they do not read, or teach lib/host-headers.ts to read it.',
    'vercel.json has rewrites (a rewrite can serve a specimen page at an address its frame rule does not cover, since a host matches header rules against the address asked for), which these checks do not read, so they cannot tell what a specimen page gets. Remove what they do not read, or teach lib/host-headers.ts to read it.',
    'vercel.json has rewrites (a rewrite can serve a specimen page at an address its frame rule does not cover, since a host matches header rules against the address asked for), which these checks do not read, so they cannot tell what a specimen page gets. Remove what they do not read, or teach lib/host-headers.ts to read it.',
  ])
})

test('fails rather than judge a Vercel configuration whose rewrites serve no specimen page either, since these checks do not read where a rewrite leads: a page of the site, another folder, a service', () => {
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
  const judge = () =>
    vercelConfigHasSpecimenFrameRule(
      JSON.stringify({ headers: [specimenRule], rewrites }),
    )

  // Assert
  expect(judge).toThrow(
    'vercel.json has rewrites (a rewrite can serve a specimen page at an address its frame rule does not cover, since a host matches header rules against the address asked for), which these checks do not read, so they cannot tell what a specimen page gets. Remove what they do not read, or teach lib/host-headers.ts to read it.',
  )
})

test('fails rather than judge or repair a Vercel configuration whose rewrite leads into the specimen pages through a path that leaves its folder, to an SVG file, or to another site, saying that these checks do not read rewrites', () => {
  // Arrange
  const specimenRule = {
    source: '/specimens/(.*)',
    headers: [
      { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
    ],
  }
  const configs = [
    {
      source: '/demo',
      destination: 'https://site.example/old/../specimens/drawer--overlay',
    },
    { source: '/icons/:name', destination: '/:name.svg' },
    {
      source: '/ingest/:path*',
      destination: 'https://us.i.posthog.com/:path*',
    },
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
    'vercel.json has rewrites (a rewrite can serve a specimen page at an address its frame rule does not cover, since a host matches header rules against the address asked for), which these checks do not read, so they cannot tell what a specimen page gets. Remove what they do not read, or teach lib/host-headers.ts to read it.',
    'vercel.json has rewrites (a rewrite can serve a specimen page at an address its frame rule does not cover, since a host matches header rules against the address asked for), which these checks do not read, so they cannot tell what a specimen page gets. Remove what they do not read, or teach lib/host-headers.ts to read it.',
    'vercel.json has rewrites (a rewrite can serve a specimen page at an address its frame rule does not cover, since a host matches header rules against the address asked for), which these checks do not read, so they cannot tell what a specimen page gets. Remove what they do not read, or teach lib/host-headers.ts to read it.',
    'vercel.json has rewrites (a rewrite can serve a specimen page at an address its frame rule does not cover, since a host matches header rules against the address asked for), which these checks do not read, so they cannot tell what a specimen page gets. Remove what they do not read, or teach lib/host-headers.ts to read it.',
    'vercel.json has rewrites (a rewrite can serve a specimen page at an address its frame rule does not cover, since a host matches header rules against the address asked for), which these checks do not read, so they cannot tell what a specimen page gets. Remove what they do not read, or teach lib/host-headers.ts to read it.',
    'vercel.json has rewrites (a rewrite can serve a specimen page at an address its frame rule does not cover, since a host matches header rules against the address asked for), which these checks do not read, so they cannot tell what a specimen page gets. Remove what they do not read, or teach lib/host-headers.ts to read it.',
  ])
})

test('judges a Vercel configuration whose rewrites and routes are empty lists by its header rules alone: an empty list gives a host nothing', () => {
  // Arrange
  const config = JSON.stringify({
    headers: [
      {
        source: '/specimens/(.*)',
        headers: [
          { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
        ],
      },
    ],
    rewrites: [],
    routes: [],
  })

  // Act
  const hasRule = vercelConfigHasSpecimenFrameRule(config)

  // Assert
  expect(hasRule).toBe(true)
})

test('fails rather than judge or repair a Vercel configuration with a proxy, whatever its value, an empty list too: a proxy is no list, and only a list may be empty', () => {
  // Arrange
  const specimenRule = {
    source: '/specimens/(.*)',
    headers: [
      { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
    ],
  }
  const configs = [[], {}, null].map((proxy) =>
    JSON.stringify({ headers: [specimenRule], proxy }),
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
    'vercel.json has proxy (it runs Routing Middleware, code that can answer a request with any header), which these checks do not read, so they cannot tell what a specimen page gets. Remove what they do not read, or teach lib/host-headers.ts to read it.',
    'vercel.json has proxy (it runs Routing Middleware, code that can answer a request with any header), which these checks do not read, so they cannot tell what a specimen page gets. Remove what they do not read, or teach lib/host-headers.ts to read it.',
    'vercel.json has proxy (it runs Routing Middleware, code that can answer a request with any header), which these checks do not read, so they cannot tell what a specimen page gets. Remove what they do not read, or teach lib/host-headers.ts to read it.',
    'vercel.json has proxy (it runs Routing Middleware, code that can answer a request with any header), which these checks do not read, so they cannot tell what a specimen page gets. Remove what they do not read, or teach lib/host-headers.ts to read it.',
    'vercel.json has proxy (it runs Routing Middleware, code that can answer a request with any header), which these checks do not read, so they cannot tell what a specimen page gets. Remove what they do not read, or teach lib/host-headers.ts to read it.',
    'vercel.json has proxy (it runs Routing Middleware, code that can answer a request with any header), which these checks do not read, so they cannot tell what a specimen page gets. Remove what they do not read, or teach lib/host-headers.ts to read it.',
  ])
})

test('lists every rule of a _redirects file that is no redirect, whatever its destination: a rewrite to a specimen page or to another page, a forced one, a page for an error, one behind a query, and no redirect or comment', () => {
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
  const rules = nonRedirectRulesOf(redirectsFile)

  // Assert
  expect(rules).toEqual([
    '/demo/* /specimens/:splat 200',
    '/push /specimens/drawer--push 200!',
    '/app/* /index.html 200',
    '/missing/* /specimens/drawer--push/index.html 404',
    '/store id=:id /SPECIMENS/:id 200',
  ])
})

test('lists a _redirects rule that is no redirect whatever its other words look like, and no redirect among them: a full address in a query condition, a path that leaves its folder, an SVG file, another site', () => {
  // Arrange
  const redirectsFile = [
    '/go next=https://docs.example/intro /specimens/drawer--push 200',
    '/go next=https://docs.example/intro /specimens/drawer--push 301',
    '/demo https://site.example/old/../specimens/drawer--overlay 200',
    '/icons/:name /:name.svg 200',
    '/ingest/* https://us.i.posthog.com/:splat 200',
    '',
  ].join('\n')

  // Act
  const rules = nonRedirectRulesOf(redirectsFile)

  // Assert
  expect(rules).toEqual([
    '/go next=https://docs.example/intro /specimens/drawer--push 200',
    '/demo https://site.example/old/../specimens/drawer--overlay 200',
    '/icons/:name /:name.svg 200',
    '/ingest/* https://us.i.posthog.com/:splat 200',
  ])
})

test("lists a _redirects rule with two words a host may read as its status, whose status these checks cannot tell, even where both are a redirect's, beside a redirect with one", () => {
  // Arrange
  const redirectsFile = [
    '/push /specimens/drawer--push 301 200',
    '/push /specimens/drawer--push 200 301',
    '/push /specimens/drawer--push 301 302',
    '/old /new 302',
    '',
  ].join('\n')

  // Act
  const rules = nonRedirectRulesOf(redirectsFile)

  // Assert
  expect(rules).toEqual([
    '/push /specimens/drawer--push 301 200',
    '/push /specimens/drawer--push 200 301',
    '/push /specimens/drawer--push 301 302',
  ])
})

test('reads as the status of a _redirects rule every word a host may read as a number, so that 0200, +200, 2e2, .2e3, 0xc8 and 200abc, which a host reads as 200, are no redirect', () => {
  // Arrange
  const redirectsFile = [
    '/a /specimens/drawer--push 0200',
    '/b /specimens/drawer--push +200',
    '/c /specimens/drawer--push 2e2',
    '/d /specimens/drawer--push .2e3',
    '/e /specimens/drawer--push 0xc8',
    '/f /specimens/drawer--push 200abc',
    '',
  ].join('\n')

  // Act
  const rules = nonRedirectRulesOf(redirectsFile)

  // Assert
  expect(rules).toEqual([
    '/a /specimens/drawer--push 0200',
    '/b /specimens/drawer--push +200',
    '/c /specimens/drawer--push 2e2',
    '/d /specimens/drawer--push .2e3',
    '/e /specimens/drawer--push 0xc8',
    '/f /specimens/drawer--push 200abc',
  ])
})

test('splits a _redirects rule into words as the hosts do, at a no-break space too, so that a status after one is read', () => {
  // Arrange
  const redirectsFile = '/push /specimens/drawer--push 200\n'

  // Act
  const rules = nonRedirectRulesOf(redirectsFile)

  // Assert
  expect(rules).toEqual(['/push /specimens/drawer--push 200'])
})

test('stops a build whose _redirects has a rule that is no redirect, naming the rule and saying why, before it writes either host file', () => {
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
    '_redirects has rules other than redirects (/push /specimens/drawer--push 200), which these checks do not read: such a rule can serve a specimen page at an address its frame rule does not cover, since a host matches header rules against the address asked for. A rule is read as a redirect by its status alone: 301, 302, 303, 307 or 308, or none. Remove those rules, or teach lib/host-headers.ts to read them.',
    '{"headers":[]}',
    '/*\n  X-Powered-By: Blume\n',
  ])
})

test("finds a netlify.toml and Vercel's middleware at a project root, a link of such a name too, through which a host could rewrite an address that these checks do not read", () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-host-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true, force: true })
  })
  writeFileSync(
    join(projectRoot, 'netlify.toml'),
    '[[redirects]]\n  from = "/push"\n  to = "/specimens/drawer--push"\n  status = 200\n',
  )
  writeFileSync(
    join(projectRoot, 'middleware.ts'),
    'export default function middleware() {}\n',
  )
  writeFileSync(
    join(projectRoot, 'middleware.js'),
    'export default function middleware() {}\n',
  )
  symlinkSync(
    join(projectRoot, 'elsewhere.mjs'),
    join(projectRoot, 'middleware.mjs'),
  )
  writeFileSync(join(projectRoot, 'vercel.json'), '{"headers":[]}')

  // Act
  const files = hostRewriteFilesIn(projectRoot, 'checkout')

  // Assert
  expect(files).toEqual([
    'netlify.toml',
    'middleware.ts',
    'middleware.js',
    'middleware.mjs',
  ])
})

test("finds the folders through which Netlify and Cloudflare run code for a request at a project root, and Vercel's middleware under src/, links of such names too, which these checks do not read", () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-host-'))
  const elsewhere = mkdtempSync(join(tmpdir(), 'design-world-elsewhere-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true, force: true })
    rmSync(elsewhere, { recursive: true, force: true })
  })
  mkdirSync(join(projectRoot, 'netlify/edge-functions'), { recursive: true })
  writeFileSync(
    join(projectRoot, 'netlify/edge-functions/rewrite.ts'),
    'export default () => new URL("/specimens/drawer--push", "https://a.example")\n',
  )
  writeFileSync(
    join(elsewhere, '_middleware.js'),
    'export const onRequest = () => {}\n',
  )
  symlinkSync(elsewhere, join(projectRoot, 'functions'))
  mkdirSync(join(projectRoot, 'src'))
  writeFileSync(
    join(projectRoot, 'src/middleware.ts'),
    'export default function middleware() {}\n',
  )
  writeFileSync(
    join(projectRoot, 'src/middleware.js'),
    'export default function middleware() {}\n',
  )
  symlinkSync(
    join(projectRoot, 'src/nowhere.mjs'),
    join(projectRoot, 'src/middleware.mjs'),
  )
  writeFileSync(join(projectRoot, 'src/page.ts'), 'export {}\n')

  // Act
  const files = hostRewriteFilesIn(projectRoot, 'checkout')

  // Assert
  expect(files).toEqual([
    'netlify',
    'functions',
    'src/middleware.ts',
    'src/middleware.js',
    'src/middleware.mjs',
  ])
})

test('finds a Vercel configuration written as code at a project root, in each language Vercel reads it in, a link of such a name too, beside the vercel.json these checks read', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-host-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true, force: true })
  })
  writeFileSync(join(projectRoot, 'vercel.ts'), 'export const config = {}\n')
  writeFileSync(join(projectRoot, 'vercel.mts'), 'export const config = {}\n')
  writeFileSync(join(projectRoot, 'vercel.js'), 'export const config = {}\n')
  writeFileSync(join(projectRoot, 'vercel.mjs'), 'export const config = {}\n')
  symlinkSync(join(projectRoot, 'nowhere.cjs'), join(projectRoot, 'vercel.cjs'))
  writeFileSync(join(projectRoot, 'vercel.json'), '{"headers":[]}')

  // Act
  const files = hostRewriteFilesIn(projectRoot, 'checkout')

  // Assert
  expect(files).toEqual([
    'vercel.ts',
    'vercel.mts',
    'vercel.js',
    'vercel.mjs',
    'vercel.cjs',
  ])
})

test('stops a build whose output holds a _worker.js, as a file or as a folder, or a _routes.json, which these checks do not read, naming it before it writes either host file', () => {
  // Arrange
  const withWorkerFile = mkdtempSync(join(tmpdir(), 'design-world-host-'))
  const withWorkerFolder = mkdtempSync(join(tmpdir(), 'design-world-host-'))
  const withRoutes = mkdtempSync(join(tmpdir(), 'design-world-host-'))
  onTestFinished(() => {
    rmSync(withWorkerFile, { recursive: true, force: true })
    rmSync(withWorkerFolder, { recursive: true, force: true })
    rmSync(withRoutes, { recursive: true, force: true })
  })
  writeFileSync(join(withWorkerFile, 'vercel.json'), '{"headers":[]}')
  writeFileSync(join(withWorkerFile, '_headers'), '/*\n  X-Powered-By: Blume\n')
  writeFileSync(join(withWorkerFile, '_worker.js'), 'export default {}\n')
  writeFileSync(join(withWorkerFolder, 'vercel.json'), '{"headers":[]}')
  writeFileSync(
    join(withWorkerFolder, '_headers'),
    '/*\n  X-Powered-By: Blume\n',
  )
  mkdirSync(join(withWorkerFolder, '_worker.js'))
  writeFileSync(
    join(withWorkerFolder, '_worker.js/index.js'),
    'export default {}\n',
  )
  writeFileSync(join(withRoutes, 'vercel.json'), '{"headers":[]}')
  writeFileSync(join(withRoutes, '_headers'), '/*\n  X-Powered-By: Blume\n')
  writeFileSync(
    join(withRoutes, '_routes.json'),
    '{"version":1,"include":["/*"],"exclude":[]}\n',
  )

  // Act
  const stops = [withWorkerFile, withWorkerFolder, withRoutes].map((output) => {
    try {
      addSpecimenFrameRule(output)
      return 'written'
    } catch (error) {
      return error instanceof Error ? error.message : null
    }
  })

  // Assert
  expect([
    stops,
    [withWorkerFile, withWorkerFolder, withRoutes].map((output) => [
      readFileSync(join(output, 'vercel.json'), 'utf8'),
      readFileSync(join(output, '_headers'), 'utf8'),
    ]),
  ]).toEqual([
    [
      "The build's output holds _worker.js (a host can rewrite an address through it, and so serve a specimen page at an address its frame rule does not cover), which these checks do not read, so they cannot tell what a specimen page gets. Remove what they do not read, or teach lib/host-headers.ts to read it.",
      "The build's output holds _worker.js (a host can rewrite an address through it, and so serve a specimen page at an address its frame rule does not cover), which these checks do not read, so they cannot tell what a specimen page gets. Remove what they do not read, or teach lib/host-headers.ts to read it.",
      "The build's output holds _routes.json (a host can rewrite an address through it, and so serve a specimen page at an address its frame rule does not cover), which these checks do not read, so they cannot tell what a specimen page gets. Remove what they do not read, or teach lib/host-headers.ts to read it.",
    ],
    [
      ['{"headers":[]}', '/*\n  X-Powered-By: Blume\n'],
      ['{"headers":[]}', '/*\n  X-Powered-By: Blume\n'],
      ['{"headers":[]}', '/*\n  X-Powered-By: Blume\n'],
    ],
  ])
})

test("stops a build whose output holds Vercel's middleware, which the root guard refuses at the checkout's root and a deploy of the output as a project of its own runs, naming it before it writes either host file", () => {
  // Arrange
  const output = mkdtempSync(join(tmpdir(), 'design-world-host-'))
  onTestFinished(() => {
    rmSync(output, { recursive: true, force: true })
  })
  writeFileSync(join(output, 'vercel.json'), '{"headers":[]}')
  writeFileSync(join(output, '_headers'), '/*\n  X-Powered-By: Blume\n')
  writeFileSync(
    join(output, 'middleware.js'),
    'export default function middleware() {}\n',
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
    "The build's output holds middleware.js (a host can rewrite an address through it, and so serve a specimen page at an address its frame rule does not cover), which these checks do not read, so they cannot tell what a specimen page gets. Remove what they do not read, or teach lib/host-headers.ts to read it.",
    '{"headers":[]}',
    '/*\n  X-Powered-By: Blume\n',
  ])
})

test("finds the same names at the checkout's root and in a build's output, through which a host could rewrite an address unread, and in the output also a _worker.js and a _routes.json", () => {
  // Arrange
  const folder = mkdtempSync(join(tmpdir(), 'design-world-host-'))
  onTestFinished(() => {
    rmSync(folder, { recursive: true, force: true })
  })
  writeFileSync(join(folder, 'netlify.toml'), '[build]\n  publish = "."\n')
  writeFileSync(
    join(folder, 'middleware.js'),
    'export default function middleware() {}\n',
  )
  mkdirSync(join(folder, 'src'))
  writeFileSync(
    join(folder, 'src/middleware.ts'),
    'export default function middleware() {}\n',
  )
  writeFileSync(join(folder, '_worker.js'), 'export default {}\n')
  writeFileSync(
    join(folder, '_routes.json'),
    '{"version":1,"include":["/*"],"exclude":[]}\n',
  )

  // Act
  const atTheRoot = hostRewriteFilesIn(folder, 'checkout')
  const inTheOutput = hostRewriteFilesIn(folder, 'output')

  // Assert
  expect([atTheRoot, inTheOutput]).toEqual([
    ['netlify.toml', 'middleware.js', 'src/middleware.ts'],
    [
      'netlify.toml',
      'middleware.js',
      'src/middleware.ts',
      '_worker.js',
      '_routes.json',
    ],
  ])
})

test("finds Cloudflare's Wrangler configuration and Netlify's Frameworks API folder at the checkout's root and in a build's output, through which a host could answer for a specimen page unread", () => {
  // Arrange
  const folder = mkdtempSync(join(tmpdir(), 'design-world-host-'))
  onTestFinished(() => {
    rmSync(folder, { recursive: true, force: true })
  })
  writeFileSync(join(folder, 'wrangler.toml'), 'main = "src/worker.ts"\n')
  writeFileSync(join(folder, 'wrangler.json'), '{"main":"src/worker.ts"}\n')
  writeFileSync(
    join(folder, 'wrangler.jsonc'),
    '{ "main": "src/worker.ts", "assets": { "run_worker_first": true } }\n',
  )
  mkdirSync(join(folder, '.netlify/v1'), { recursive: true })
  writeFileSync(
    join(folder, '.netlify/v1/config.json'),
    '{"redirects":[{"from":"/demo","to":"/specimens/drawer--push","status":200}]}\n',
  )

  // Act
  const atTheRoot = hostRewriteFilesIn(folder, 'checkout')
  const inTheOutput = hostRewriteFilesIn(folder, 'output')

  // Assert
  expect([atTheRoot, inTheOutput]).toEqual([
    ['.netlify/v1', 'wrangler.toml', 'wrangler.json', 'wrangler.jsonc'],
    ['.netlify/v1', 'wrangler.toml', 'wrangler.json', 'wrangler.jsonc'],
  ])
})

test("stops a build whose output holds Netlify's Frameworks API folder or Cloudflare's Wrangler configuration, naming them before it writes either host file", () => {
  // Arrange
  const output = mkdtempSync(join(tmpdir(), 'design-world-host-'))
  onTestFinished(() => {
    rmSync(output, { recursive: true, force: true })
  })
  writeFileSync(join(output, 'vercel.json'), '{"headers":[]}')
  writeFileSync(join(output, '_headers'), '/*\n  X-Powered-By: Blume\n')
  mkdirSync(join(output, '.netlify/v1'), { recursive: true })
  writeFileSync(
    join(output, '.netlify/v1/config.json'),
    '{"redirects":[{"from":"/demo","to":"/specimens/drawer--push","status":200}]}\n',
  )
  writeFileSync(
    join(output, 'wrangler.jsonc'),
    '{ "main": "src/worker.ts", "assets": { "run_worker_first": true } }\n',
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
    "The build's output holds .netlify/v1 and wrangler.jsonc (a host can rewrite an address through it, and so serve a specimen page at an address its frame rule does not cover), which these checks do not read, so they cannot tell what a specimen page gets. Remove what they do not read, or teach lib/host-headers.ts to read it.",
    '{"headers":[]}',
    '/*\n  X-Powered-By: Blume\n',
  ])
})

test("counts a name of the list as not there where a folder on its way is a file, as a static file of the site named src or .netlify gives a build's output, instead of failing on it", () => {
  // Arrange
  const output = mkdtempSync(join(tmpdir(), 'design-world-host-'))
  onTestFinished(() => {
    rmSync(output, { recursive: true, force: true })
  })
  writeFileSync(join(output, 'src'), 'a static file of the site\n')
  writeFileSync(join(output, '.netlify'), 'another static file of the site\n')

  // Act
  const files = (() => {
    try {
      return hostRewriteFilesIn(output, 'output')
    } catch (error) {
      return error instanceof Error ? error.message : null
    }
  })()

  // Assert
  expect(files).toEqual([])
})

test('still fails on any other error of a look at a name of the list, a link on its way that leads round to itself among them, naming the path', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-host-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true, force: true })
  })
  symlinkSync('src', join(projectRoot, 'src'))

  // Act
  const look = () => hostRewriteFilesIn(projectRoot, 'checkout')

  // Assert
  expect(look).toThrow(
    `ELOOP: too many symbolic links encountered, lstat '${join(projectRoot, 'src/middleware.ts')}'`,
  )
})

test('stops a build whose checkout root holds a file through which a host could rewrite an address unread, naming it and saying what to do, as a host that builds a preview of every push before CI does reads that root', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-host-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true, force: true })
  })
  writeFileSync(
    join(projectRoot, 'vercel.json'),
    JSON.stringify({
      headers: [
        {
          source: '/specimens/(.*)',
          headers: [
            { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
          ],
        },
      ],
    }),
  )
  writeFileSync(
    join(projectRoot, 'netlify.toml'),
    '[[redirects]]\n  from = "/demo"\n  to = "/specimens/drawer--push"\n  status = 200\n',
  )

  // Act
  const check = (): void => {
    assertCheckoutRootLetsOnlyTheSiteFrame(projectRoot)
  }

  // Assert
  expect(check).toThrow(
    "The project's root holds netlify.toml (a host that builds from the checkout can rewrite an address through it, and so serve a specimen page at an address its frame rule does not cover), which these checks do not read, so they cannot tell what a specimen page gets. Remove what they do not read, or teach lib/host-headers.ts to read it.",
  )
})

test("stops a build whose checkout root has no vercel.json, or one without the specimen pages' frame rule as these checks read it, which a Git-connected Vercel project reads instead of the build's, and lets one with the rule pass", () => {
  // Arrange
  const withoutFile = mkdtempSync(join(tmpdir(), 'design-world-host-'))
  const withoutRule = mkdtempSync(join(tmpdir(), 'design-world-host-'))
  const withRule = mkdtempSync(join(tmpdir(), 'design-world-host-'))
  onTestFinished(() => {
    rmSync(withoutFile, { recursive: true, force: true })
    rmSync(withoutRule, { recursive: true, force: true })
    rmSync(withRule, { recursive: true, force: true })
  })
  writeFileSync(
    join(withoutRule, 'vercel.json'),
    JSON.stringify({
      headers: [
        {
          source: '/(.*).md',
          headers: [{ key: 'Content-Type', value: 'text/markdown' }],
        },
      ],
    }),
  )
  writeFileSync(
    join(withRule, 'vercel.json'),
    JSON.stringify({
      headers: [
        {
          source: '/specimens/(.*)',
          headers: [
            { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
          ],
        },
      ],
    }),
  )

  // Act
  const outcomes = [withoutFile, withoutRule, withRule].map((projectRoot) => {
    try {
      assertCheckoutRootLetsOnlyTheSiteFrame(projectRoot)
      return 'passed'
    } catch (error) {
      return error instanceof Error ? error.message : null
    }
  })

  // Assert
  expect(outcomes).toEqual([
    "The project's root has no vercel.json that lets only the site frame a specimen page as these checks read it, and a Git-connected Vercel project reads that file instead of the build's. Give it the rule the build writes into its own: for /specimens/(.*), Content-Security-Policy: frame-ancestors 'self', and no rule that sends the specimen pages another policy.",
    "The project's root has no vercel.json that lets only the site frame a specimen page as these checks read it, and a Git-connected Vercel project reads that file instead of the build's. Give it the rule the build writes into its own: for /specimens/(.*), Content-Security-Policy: frame-ancestors 'self', and no rule that sends the specimen pages another policy.",
    'passed',
  ])
})

test('stops a server build, whose answers come from code these checks do not read, saying what to build instead, and lets a static build pass', () => {
  // Arrange
  const builds: ('server' | 'static')[] = ['server', 'static']

  // Act
  const outcomes = builds.map((buildOutput) => {
    try {
      assertStaticBuild(buildOutput)
      return 'passed'
    } catch (error) {
      return error instanceof Error ? error.message : null
    }
  })

  // Assert
  expect(outcomes).toEqual([
    'This is a server build: these checks read only what a static build writes (its vercel.json, _headers and _redirects), and a server build answers through code they do not read (a function, a Worker, a server of its own), which no host file reaches. Build the site static (deployment: { site }, or a host adapter with output: "static"), or teach lib/host-headers.ts to read that build.',
    'passed',
  ])
})

test('adds immutable caching for /_astro bundles to vercel.json and _headers once, and reports when present', () => {
  // Arrange
  const folder = mkdtempSync(join(tmpdir(), 'design-world-cache-'))
  onTestFinished(() => {
    rmSync(folder, { recursive: true, force: true })
  })
  writeFileSync(join(folder, 'vercel.json'), '{"headers":[]}\n')
  writeFileSync(join(folder, '_headers'), '/*\n  X-Powered-By: Blume\n')

  // Act
  addImmutableAssetCacheRule(folder)
  const firstVercel = readFileSync(join(folder, 'vercel.json'), 'utf8')
  const firstHeaders = readFileSync(join(folder, '_headers'), 'utf8')
  const secondVercel = withImmutableAssetCacheRule(firstVercel)
  const secondHeaders = headersFileWithImmutableAssetCacheRule(firstHeaders)

  // Assert
  expect(vercelConfigHasImmutableAssetCacheRule(firstVercel)).toBe(true)
  expect(headersFileHasImmutableAssetCacheRule(firstHeaders)).toBe(true)
  expect(secondVercel).toBe(firstVercel)
  expect(secondHeaders).toBe(firstHeaders)
  expect(JSON.parse(firstVercel)).toEqual({
    headers: [
      {
        source: '/_astro/(.*)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
    ],
  })
  expect(firstHeaders).toBe(
    '/*\n  X-Powered-By: Blume\n/_astro/*\n  Cache-Control: public, max-age=31536000, immutable\n',
  )
})

test('rejects a _headers file that grows past Cloudflare Pages 100-rule limit while accepting 100 rules', () => {
  // Arrange
  const filler = (count: number): string =>
    Array.from(
      { length: count },
      (_, index) => `/r-${index}\n  X-Test: ${index}`,
    ).join('\n')
  const exactly100 = `${filler(99)}\n/specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n`
  const over100 = `${filler(100)}\n/specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n`
  const fullWithoutSpecimens = `${filler(100)}\n`
  const fullWithoutCache = `${filler(100)}\n`

  // Act
  const checks = [
    headersFileHasSpecimenFrameRule(exactly100),
    headersFileHasSpecimenFrameRule(over100),
  ]
  const addFrameOverLimit = (): string =>
    headersFileWithSpecimenFrameRule(fullWithoutSpecimens)
  const addCacheOverLimit = (): string =>
    headersFileWithImmutableAssetCacheRule(fullWithoutCache)

  // Assert
  expect(checks).toEqual([true, false])
  expect(addFrameOverLimit).toThrow("over Cloudflare's 100-rule limit")
  expect(addCacheOverLimit).toThrow("over Cloudflare's 100-rule limit")
})
