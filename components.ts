import { defineComponents } from 'blume'

import MobileNav from './components/MobileNav.astro'
import PageActionsMount from './components/PageActionsMount.astro'
import PageContents from './components/PageContents.astro'
import SiteFooter from './components/SiteFooter.astro'
import SiteHeader from './components/SiteHeader.astro'
import SiteNavTree from './components/SiteNavTree.astro'
import SitePagination from './components/SitePagination.astro'
import AgentAddresses from './features/agents/AgentAddresses.astro'
import Changelog from './features/changelog/Changelog.astro'
import DecisionPage from './features/decision/DecisionPage.astro'
import EntryPage from './features/entry/EntryPage.astro'
import ExhibitionPage from './features/exhibition/ExhibitionPage.astro'
import ExhibitionPiece from './features/exhibition/ExhibitionPiece.astro'
import ExhibitionsIndex from './features/exhibition/ExhibitionsIndex.astro'
import GalleryRows from './features/galleries/GalleryRows.astro'
import PickPage from './features/galleries/PickPage.astro'
import PickRows from './features/galleries/PickRows.astro'
import HomePage from './features/home/HomePage.astro'
import AreaEntries from './features/indexes/AreaEntries.astro'
import AtlasAreas from './features/indexes/AtlasAreas.astro'
import AToZ from './features/indexes/AToZ.astro'
import DecisionsIndex from './features/indexes/DecisionsIndex.astro'
import LicenceLinks from './features/licence/LicenceLinks.astro'
import SystemPage from './features/system/SystemPage.astro'
import SystemsIndex from './features/system/SystemsIndex.astro'
import VariantsIndex from './features/variants-index/VariantsIndex.astro'

// Blume's component registry, which Blume reads without running it. `layout` replaces parts of Blume's chrome;
// `mdx` adds the tags content pages use. Each tag's Markdown form is its serializer in blume.config.ts. A specimen
// (a file under specimens/) never belongs here: registered, it would be a tag every page could render.
export default defineComponents({
  layout: {
    Footer: SiteFooter,
    Header: SiteHeader,
    MobileNav,
    Pagination: SitePagination,
    Sidebar: SiteNavTree,
    TableOfContents: PageContents,
    PageFooter: PageActionsMount,
  },
  mdx: {
    EntryPage,
    DecisionPage,
    HomePage,
    AtlasAreas,
    AreaEntries,
    LicenceLinks,
    GalleryRows,
    PickRows,
    PickPage,
    AgentAddresses,
    Changelog,
    ExhibitionPage,
    ExhibitionPiece,
    ExhibitionsIndex,
    SystemPage,
    SystemsIndex,
    DecisionsIndex,
    VariantsIndex,
    AToZ,
  },
})
