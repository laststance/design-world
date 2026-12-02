// Blume serves its snapshot of the site (the resolved configuration, the navigation, the routes and the words of its
// own chrome) as the module `blume:data`, which only a build resolves. Blume declares the module in the runtime folder
// a build generates, which plain tsc never reads (a checkout that was not built has none): lib/blume-data.ts, the one
// file that imports the module, gets its type from here, as the type Blume's public entry exports.
declare module 'blume:data' {
  import type { BlumeData } from 'blume'

  const data: BlumeData
  export default data
}
