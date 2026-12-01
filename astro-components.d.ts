// components.ts imports the site's .astro components to register them with Blume. Only Astro's own checker reads
// .astro files (`pnpm check`, which type-checks each component); for plain tsc an .astro module is a component of
// no particular type, which is all Blume's registry takes (its ComponentReference is `unknown`).
declare module '*.astro' {
  const component: unknown
  export default component
}
