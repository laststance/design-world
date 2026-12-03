// The modules Blume serves to a build that the site imports by name. Only a build resolves them, and Blume declares
// them in the runtime folder a build generates, which a checkout that was not built does not have: tsc and
// `astro check` get their types from here instead, so both judge a fresh checkout as they judge a built one.
// blume-internals.test.ts holds the list of the files that import them, one each.

// Blume's snapshot of the site (the resolved configuration, the navigation, the routes and the words of its own
// chrome), imported by lib/blume-data.ts alone, with the type Blume's public entry exports.
declare module 'blume:data' {
  import type { BlumeData } from 'blume'

  const data: BlumeData
  export default data
}

// The style sheet of Blume's example previews, imported by specimens/SpecimenDocument.astro alone, for its effect: it
// exports nothing.
declare module 'blume:examples-theme'
