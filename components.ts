import { defineComponents } from 'blume'

import MobileNav from './components/MobileNav.astro'
import SiteHeader from './components/SiteHeader.astro'
import DecisionPage from './features/decision/DecisionPage.astro'
import EntryPage from './features/entry/EntryPage.astro'
import ExhibitionPage from './features/exhibition/ExhibitionPage.astro'
import ExhibitionPiece from './features/exhibition/ExhibitionPiece.astro'
import ExhibitionsIndex from './features/exhibition/ExhibitionsIndex.astro'
import AreaEntries from './features/indexes/AreaEntries.astro'
import AtlasAreas from './features/indexes/AtlasAreas.astro'
import EntryPageDirections from './features/indexes/EntryPageDirections.astro'
import LiveContents from './features/indexes/LiveContents.astro'
import LicenceLinks from './features/licence/LicenceLinks.astro'

// Blume's component registry, which Blume reads without running it. `layout` replaces parts of Blume's chrome;
// `mdx` adds the tags content pages use. Each tag's Markdown form is its serializer in blume.config.ts. A specimen
// (a file under specimens/) never belongs here: registered, it would be a tag every page could render.
export default defineComponents({
  layout: {
    Header: SiteHeader,
    MobileNav,
  },
  mdx: {
    EntryPage,
    DecisionPage,
    EntryPageDirections,
    LiveContents,
    AtlasAreas,
    AreaEntries,
    LicenceLinks,
    ExhibitionPage,
    ExhibitionPiece,
    ExhibitionsIndex,
  },
})
