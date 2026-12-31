# Design World

The site runs on Blume 2.3.2 (Astro 7). Its purpose, the first section below, decides every judgement.
`README.md` lists the commands, the one build and the content model. `DESIGN.md` holds the design values and rules.
`ERRORS.md` explains each content problem code. `PRODUCT_GOAL.md` holds the purpose in full (2026-12-11) and the goal
the owner set on 2026-12-04. `PR_CYCLE.md` is the procedure every pull request follows.

## The purpose: decide by it

**Design World is where you find the name of a design or a UI part that you have seen and cannot name.** A person
describes the thing in their own words, or sees it running, and learns its name.

The purpose is the principle of every judgement, the owner's and every agent's. Before a feature, an issue, a rule, a
check or a review finding is taken on, ask: **what does this do for a person who is looking for a name?** It may help
them find the name from everyday words, in English or in Japanese; know the thing by sight; trust that the name is the
real one; or hand the name to a coding agent. Work that does one of these is done well. Work that does none of them is
not needed here, however good a practice it is elsewhere, and it is declined with the purpose as the reason. The
owner's own example (2026-12-11): this is no public-service site, so ARIA attributes and accessibility conformance for
their own sake are not needed.

What the agents take from it:

- Needed: a search that finds an entry from a description in everyday words; every name a thing goes by, its Japanese
  names among them; a specimen that looks and acts like the thing, so that a person knows it at a glance; pages that
  are quick and clear on a phone and on a laptop; a copy of each page that an agent can read.
- A name is never invented: the purpose is the real name, so an entry's name is a word that a source holds.
- What a visitor with a mouse, a finger or a keyboard sees and feels counts. What only a screen reader or an audit
  tool would notice does not.

`PRODUCT_GOAL.md` ("The purpose") holds the whole text and the owner's words.

## Never

- **Never open the deployed site to check anything. A design review always runs on a local build.** The owner,
  2026-12-31: this project's checks sent so many requests to Vercel that the bill was five times the usual one. No
  review, QA, script, workflow, test, `curl`, browser or subagent asks a `vercel.app` address of this project for a page
  or a file, not once and not to confirm a deploy. Build the commit and serve it on this machine (`pnpm build:e2e`, then
  `pnpm preview --host 127.0.0.1 --port <your own port>`, or the project skill `verify`), and give that address to
  every reviewer. A script or a runner that opens pages takes a port and never an address (`lib/this-machine.ts`), and
  `deployed-site.test.ts` fails when a workflow, a script, a skill or a browser test names the host. What a local build
  cannot show (what the host itself answers) goes unchecked: tell the owner so, and do not look. A skill whose own steps
  look at the live site (`/gstack-ship` after a release, `/canary`, `/benchmark`) skips that step here.
- What is written is published. The site has no drafts and no owner gate: nothing waits for the owner to approve,
  choose or review (`PRODUCT_GOAL.md`). A page that says `draft: true` fails the build (DW1405). Never add a step that
  waits for the owner.
- The limits of `PRODUCT_GOAL.md` bind every agent:
  - Other people's material stays out. Every specimen is written for this site, with no real product name, text,
    picture or personal data. Names and definitions are never invented: an entry's name is a word that a source holds.
  - The owner's source folders (the captures, the trials and the inspiration folders the goal names) never go into the
    repository, a pull request or a build. A variant made from one names it by `sourceHash` only.
  - A check that serves the purpose is never weakened, silenced or skipped (fallow at its defaults, no baseline, no
    suppression, no skipped test). A check that does not serve the purpose is removed whole, in a pull request whose
    issue names the purpose as the reason.
  - No purchase and no paid plan.
  - Each page loads the code of its own specimen only.
- Never commit, move, change or delete `reference/` (third-party screenshots, 7.6 GB) or `.gstack/` (private scratch).
  One file there is tracked: `.gstack/pregate.json`, the policy of gstack's pre-gate (which root files and folders
  `/gstack-ship` expects, and which findings of its secret scan are known to be harmless).
- Never commit, move, change or delete `Web UI/`, the owner's found designs (their captures, recordings and the owner's
  notes beside them, 132 MB). The owner copied them into the main checkout's root on 2026-12-06 and told every worker to
  read that copy: it stands there only, in no worktree, and git ignores it (`.gitignore`), so that ESLint, fallow,
  Prettier and Tailwind's scanner leave it out as they leave `reference/` out.
  None of it goes into a commit, a pull request or a build: a variant made from a capture names it by `sourceHash` only.
  Never run `git add` in the main checkout.
- Never run a command that walks `reference/`. Name folders in every glob (Vitest, `tsconfig.json`), or exclude it as
  the scripts do (Prettier's `'!reference/**'`, ESLint's ignores read from `.gitignore`). Git, fallow and Tailwind's
  scanner skip what `.gitignore` lists. On every build Blume globs the project root for `*.tsx`, `*.jsx`, `*.md` and
  `*.mdx` (to detect React and math) and no setting of its own excludes a folder: `scripts/patches/` patches it to leave
  `reference/` out (`patchedDependencies` in `pnpm-workspace.yaml`). An upgrade of Blume needs the patch made anew;
  `scripts/blume-patch.test.ts` fails without it.
- The same patch holds a second change, to Blume's search (`src/search/orama-index.ts`): Japanese keywords were not
  indexed at all, the little words of a question ranked pages by their first letters, Orama scored an entry's keyword
  list by its last keyword alone (an entry whose last keyword was a little word outranked the rest for every word of
  its keywords), a finished word matched every longer word that begins with it ("line" and "linear-gradient"), and a
  page that held one word of a question many times outranked a page that held most of its words. The patch indexes
  the keywords as one string each, matches a finished word as that word (a plural folds to its singular) and the word
  still being typed by its first letters, counts the length of a field at 0.25 (`LENGTH_NORMALIZATION`; Orama's
  default of 0.75 let an entry with few keywords outrank the entry a question was about), and ranks again by the
  share of the question's weight a page holds, a term weighing what its rarity in the index gives it. It also indexes
  each English word as the name of the group of words that stand for it (`SYNONYM_GROUPS` in `src/search/words.ts`:
  "photo" and "picture"), and asks a question typed in Japanese in English as well, through `JAPANESE_VOCABULARY` (the
  text of a page is English, and its Japanese phrases are short lines; the vocabulary holds the words people say
  instead of a name too, 2,035 rows: the last 59 are the words of the names that Japanese pages write). A group never holds two parts a reader tells apart (tag, badge, chip); a new
  keyword of the vocabulary is written as the question holds it. Four rules came in round 3 (2026-12-06). The share
  of the question's weight a page holds counts squared (`COVERAGE_POWER`): a page that holds most of what a question
  says outranks one that holds half of it many times. An American spelling folds to the British one
  (`foldSpelling`, the pairs of `lib/writing-rules.ts`, which `scripts/blume-search-patch.test.ts` holds together), on
  the index and on the query, so a question in either spelling finds the other. A lone little word still being typed
  ("an", "for") matches by its first letters (`isDroppedLittleWord`), while a sentence of little words, or a little
  word with a space after it, finds nothing; the dialog's marks read the same rule and mark no little word of a text.
  A page whose title is the whole question (a list page too, whatever its boost) comes first, and so does a page one
  of whose Japanese keywords is the whole question (`japaneseNameOf` in `src/search/words.ts` folds the width, the
  spaces, the middle dot and every mark, so "ドラッグ・アンド・ドロップ" and "ドラッグアンドドロップ" are one name; an
  entry's `namesJa` put its names among its keywords, and a phrase of `describedAsJa` is too long to equal a query). What
  was tried and
  left out because it did not help: the best single phrase in place of the bag of words, leaving a page's
  Not-the-same-as, Read and See lines or its checks out of the index, weighing the fields of the entry's name above
  its text, dropping the words most entries hold from the keywords, 282 more synonym groups, other field weights and
  lengths. The dialog's marks stay on the query's own words. Round 5 (2026-12-06) took the lever from the rules to
  the words: an entry holds up to twenty phrases of each language, the second ten bringing words that neither the first
  ten nor any other field of the entry hold (another noun, another verb, the moment one meets the thing, what one types
  when the name is gone), and the read questions' top-three rate rose from 86.7% to 88.6% (the search file grew by
  13.6%, 661,915 to 768,511 bytes gzipped). With the lists doubled, a field length of 0.10, 0.40, 0.55 or 0.75 and a
  keyword weight of 2 or 4 each moved that rate by under 0.5 point, so none was changed. Round 6 (2026-12-06) folds an
  English verb form to its stem (`foldInflection`, `ableFormsOf` and `stemsOf` of `src/search/words.ts`; `NOT_INFLECTED`
  lists the words that only end like a verb form): the index holds the stem of each English word as one more term of
  its page, the query asks the stems of its words, and a page that holds only a stem of a word of the question counts
  for 0.4 of that word (`STEM_SHARE`) in the share of the question's weight, so that "hovering" meets "hovered",
  "dragging" "drag", "collapsed" "collapse" and "scrollable" "scroll" while a page that holds the very word still
  outranks a page that holds another form of it. It is a rule of endings and no dictionary, the same on the index and
  the query, so a word it gets wrong still meets itself, and the dialog's marks read the same forms (`types.ts`). 36 of
  the 101 English read questions that missed the first three held a word whose form was absent from the right entry
  while another form of its stem was present (35.6 %; the bar was 10 %). On the content of 2026-12-06 the read
  questions rose from 1624 to 1632 of 1835 in the first three (English 801 to 805, Japanese 823 to 827, no group
  lower); the Orama index in Node grew by 7.1 % (17.2 to 18.4 MB, 3.78 to 3.89 MB gzipped) and the search file stayed
  as it was. Tried on the content of the day before and left out: the folds of -er, -or and -tion (neutral, and four
  questions lost), one folded stem in place of the word on the index and the query (the reviewers' set lost three),
  the stems as plain extra terms with no part credit (14 lost), the stems asked on the query side alone, a credit of
  1 for a stem (a group lost), and a list of nouns that end like a verb form. The index is built faster since the round
  (2026-12-06, #325): each distinct word is folded once (`termsOfWord`, in the order `addWordTerms` adds its terms), each
  text is tokenized once for the two sets of a page's terms (`termsOfPages`), and `foldLatin` leaves ASCII text as it is.
  The index is the same: 88,872 token lists (every text of the index, every question and every start of one) are equal in
  order, and the first 48 answers of the 1,835 read questions are equal place by place. On the catalog's 461 entries the
  build took 712 ms and takes 448 ms (the real index 838 ms and 545 ms; the first build of a fresh process 640 ms and
  520 ms), and most of what is left is Orama's own insertion (about four fifths). The reader's browser pays that build
  when the dialog first opens, and it grows with each entry. An upgrade of Blume needs it made anew;
  `lib/blume-search.test.ts` and `scripts/blume-search-patch.test.ts` fail without it.
- Round 7 (2026-12-06, issues #204 and #304) adds a meaning layer beside the words: a static table of word vectors
  (`minishlab/potion-multilingual-128M`, Model2Vec, MIT, distilled from BAAI/bge-m3, MIT; its notices, with the corpus its card names
  (allenai/c4, ODC-BY), are served at `/search-meaning-licence.txt` and linked as a row of `/licence`), cut to the 12,641 pieces that the catalog's text uses, in int8 (`features/search-meaning/data/`,
  3.5 MB; `pnpm meaning:make` makes it, in 7 s and 1 GB, the same bytes on every run, from a model fetched once into a
  cache outside the repository, from one fixed revision of the model's repository and checked against the hash in
  `lib/search-meaning-model-files.ts`). The committed table is made from the catalog of its day: a remake today keeps
  12,642 pieces and not 12,641 (#306 added "pictured"), and only the entries' vectors, which the build makes, follow the
  catalog at once. The build, not
  the maker, embeds each entry from that table and the catalog into three vectors (names, definition and Used for; title
  and English phrases; Japanese phrases: `lib/search-meaning-entry-texts.ts`), so that a change of an entry needs no run
  of the maker, and writes the file `search-meaning.bin.gz` (3,345,214 bytes over the wire, gzipped by the build because
  Vercel's CDN compresses text types only; `features/search-meaning/`, the route injected by `blume.config.ts`). The
  dialog fetches it when it first opens, once the index is built, and no page asks for it before (`tests/site/search-meaning.spec.ts`
  counts the requests): the words answer at once, and when the file is in the list on screen is answered again in one step
  only while the focus is in the field, the reader has not moved in it (a `pointermove` that moved counts; the `mouseenter`
  of a row that slid under a pointer at rest does not, since its `movementX` is 0) and the question was asked less than a
  second ago (`REFINE_WINDOW_MS`), the four guards of `DESIGN.md` "Search". The patch holds the tokenizer (a Unigram Viterbi, equal to the model's own on 142
  sentences of the catalog, English and Japanese: `features/search-meaning/tokenizer.test.ts`), the mean, and the fusion
  (`src/search/meaning.ts`): a page's value is 0.6 of its words' value (over the largest of the question) and 0.4 of the
  entry's closeness in meaning (the mean and the best of its three cosines, from 0 at the 20th best entry to 1 at the
  best), and the pages that the question names stay first (the tiers of "Names"). It reorders the pages the words found
  and lists no other: the first design also brought in the entries that no word found, and none of the 1,835 read
  questions had its entry in the first twelve that way, while 824 such rows stood in the first twelve ("drawer" listed a
  window and a data table below the pages that hold the word), so they were taken out, which moved no read question and
  gained one in the first twelve. A page that is no entry (a decision, a pick, a system, an exhibition) has no vector, so the
  fusion can only move it down: asked by its own description, 3 of 22 such pages fell by one or two places (1 to 2, 1 to 2,
  1 to 3) and none rose, and no question set measures them (a review of #350 counted 3 of 29; #353). A question the words find nothing for finds nothing ("the a of an" stays a miss). The
  file is read by Node as by the browser (`lib/search-meaning.ts`), so `pnpm search:dev` ranks as a reader's browser does
  (`--words` ranks by the words alone). Read sets, first three, on the content of 2026-12-06 (461 entries): 1634 to 1678 of
  1835 (89.0 % to 91.4 %), English 806 to 835 of 902, Japanese 828 to 843 of 933, no group lower (dev 453 to 464, fresh 322
  to 325, spent 353 to 365, meaning 376 to 390, reviewers 104 to 108, names 26 to 26); first one 1323 to 1397, first twelve
  1764 to 1774. The held half, asked once: 333 to 332 of 376 (English 167 to 169, Japanese 166 to 163; first one 272 to
  284, first twelve 358 to 359): the layer's gain in the first three did not show on questions that were never read,
  where it lifts the right entry to the first place more often (+12) and no more into the first three. The search proof of
  #52 (180 questions, frozen): 165 of 180 on `main` at 32ba30b, 167 on `main` at ae00cfeb with the words alone, 172 (95.56 %;
  English 85 of 90, Japanese 87 of 90) with the layer: 171 are needed, so the margin is one question. A page weighs what
  it weighed (`/`: 26 requests and 190,669 bytes, 190,924 with the layer's code; a component page 57 requests and 317,087
  bytes, 317,092); the dialog's script, which a page loads when the dialog opens, grew from 23,788 to 25,811 bytes
  gzipped, and the file is read about 40 ms after the index is built. Tried on the read sets and left out: the words'
  weight of 0.65 and 0.70 (1674 each; 0.60, 1678, is taken); five or seven bags, the best of the bags alone, and the
  phrases' own vectors (19,800 rows, about 7 questions, 5 MB); the table's whole 500,353 pieces (1664 against 1665) and
  float in place of int8 (the same, within one question); lower-casing the text before the tokenizer (1675 against 1677);
  the entries that no word found (above). An upgrade of Blume needs the layer made anew; `lib/search-meaning.test.ts`,
  `lib/blume-search.test.ts`, `scripts/blume-search-patch.test.ts` and `tests/site/search-meaning.spec.ts` fail without it.
- Round 8 (2026-12-06, issue #361) kept nothing, and says why. The read questions (1,774 once the proof's near repeats
  were pruned) were split once by `sha256("round8:<entry id>")`: a first byte that is even sends the entry's questions to
  a half that is read and tuned on (A, 857), an odd one to a half that is only scored (B, 917). Round 7 gives A 788 and B
  833 (English 411 of 444, Japanese 422 of 473). Of A's 69 misses the words' pool of 200 held the entry 67 times; 41
  stood 4th to 12th (behind a `notTheSameAs` sibling 20, an entry of the same area 16, another 5) and 26 further down
  (8, 9 and 9). Either signal alone puts the entry in the first three for 849 of B against the fusion's 833, so no
  fusion of these two signals can gain more than 16 there, and the meaning alone puts it there for 690. Some sixty
  variants moved B by 3 or less, or lowered it (A and B, B first): the words' share at 0.5 and 0.4 (826, 802), the words'
  value to the power 0.9, 0.8, 0.75, 0.7, 0.65, 0.5 and 0.33 (834, 834, 835, 836, 834, 834, 823; 0.7 was first kept and
  then taken out: one of sixty variants at 3 of 917 is the noise of the choice, and with it the proof gave 169), the
  words' rank in place of their value (826), the meaning's foot at the 10th or the 40th entry (827, 832), a share for
  each language (825 to 834), a weight for each bag and each language fitted on A (834), a share that follows the words'
  confidence (827 to 835), the coverage power at 1.5 and 3 (833, 827), a text-only share of 0.3 and 0.7 (832, 830),
  other field weights (831 to 833), a pool of 500 (833), a second coverage by the rarity of a term among the first 10, 20
  or 40 pages (826 to 829), Japanese questions without their all-hiragana pairs or their lone Han characters (827, 821),
  a Japanese pair's weight of 0.5 or 1.5 in the coverage (828, 831), the meaning of the vocabulary's English beside a
  Japanese question's (825 to 832), the bags centred (830, 832), each entry's bags minus its siblings' or its nearest
  entries' (811 to 830), each phrase's own vector, best or best three (810 to 829), the siblings' differences in a bag
  or a fourth bag (836 with English lower, 825), the "Not the same as" lines left out or moved to the entry they describe
  (829 to 833), and a penalty for the entries that stand in the first three for many other entries' phrases (807 to
  834). Half of the Japanese vocabulary dropped costs 7 of the 1,774, so more rows are no lever either. The misses
  gather on the entries whose meaning stands nearest another entry's: the third most alike (a cosine of 0.825 or more to
  its nearest) misses 12.4 % of its questions, the other two thirds 7.6 % and 6.0 %. Four fresh writers, who saw the
  entry pages and never a question, rewrote 141 of those 154 entries: they replaced the phrases all of whose words the
  entry held elsewhere (283 English, 85 Japanese) with phrases that tell the entry from its nearest, and filled the lists
  to twenty (101 more). A rose to 790, B fell to 826 (English 413, Japanese 413: the Japanese questions of entries the
  writers had not touched lost 6), so the phrases were taken back. The proof, asked once on the search as it is, counts
  only: 170 of 180 (English 85, Japanese 85), as #358 measured. From round 8 on a change is kept only when B rises by 9
  or more (a point of 917) and no language falls.
- Round 9 (2026-12-07, issue #361) kept nothing either: neither of the two levers that round 8 left reached the bar of
  B 842 (833 and 9) with no language lower, so the proof was not asked again and stays at 170. Lever 1, a stronger
  meaning signal, measured offline (each model's own tokenizer and mean in Python, the questions read through the table
  cut to the catalog's pieces as the site's file holds it, the same three bags, the share of each language chosen on A;
  sizes are the cut table and the entries' vectors in int8, gzipped). Today's `potion-multilingual-128M` gives B 685
  there by the meaning alone (English 355, Japanese 330; 690 on the site) and 831 fused (411, 420; 833 on the site),
  3.1 MB. English: `minishlab/potion-retrieval-32M` (MIT; alone 378, fused 405, 4.0 MB), `minishlab/potion-base-32M`
  (MIT; 400, 414, 3.7 MB; 413 at 256 numbers, 2.0 MB), `sentence-transformers/static-retrieval-mrl-en-v1` (Apache-2.0;
  361, 407, 7.6 MB; 340 and 402 at 256), `sentence-transformers/static-similarity-mrl-multilingual-v1` (Apache-2.0;
  387, 416, 8.7 MB; 379 and 417 at 256, 2.2 MB). Japanese: the same multilingual model (339, 415 at 1,024 numbers; 420
  at 512, 4.4 MB) and `hotchpotch/static-embedding-japanese` (MIT; 383 alone, 424 fused with its Japanese bag alone,
  7.8 MB; 422 at 512, 3.9 MB; 418 at 256, 2.0 MB). The best pair, the multilingual similarity model at 256 numbers for
  English and the Japanese model at 1,024 for Japanese, gives B 841 (417, 424) for about 10 MB against today's 3.3; an
  average of either with today's model gives 840 for about 13 MB. Read through the whole tables, not cut, the averages
  reached 844 and 845, which a file of the catalog's pieces cannot give. The meaning alone gained up to 45 for
  English and 53 for Japanese, and the fusion kept 6 and 4 of them (against 831 in the same measure): the words already
  find what the better meaning finds. A sentence encoder run at build time embeds the entries but not a reader's question, so it cannot help, and a
  model in the browser stays out of bounds for its weight. Lever 2, phrases added and none replaced: with the cap raised
  to thirty for the trial, four fresh writers, who saw each entry's page and the pages of its `notTheSameAs` entries and
  its three nearest by meaning and never a question, added up to ten phrases of each language (1,540 English, 1,540
  Japanese) to the 154 entries nearest another entry by meaning (a cosine of 0.829 or more), saying what tells each from
  its neighbours. A 788 to 787 (English 385 to 381, Japanese 403 to 406), B 833 to 816 (English 411 to 409, Japanese
  422 to 407); a field length of 0.5 or 0.75 (B 818, 821) or a coverage power of 2.5 (817) did not mend it. The loss is
  in the words (alone, B 806 to 791; the meaning of the new phrases with the old words gives 832): a third of the
  entries holding half as many phrases again draws the questions of the other two thirds (the Japanese questions of
  untouched entries in B lost 16 and gained none). The phrases and the cap were taken back. What the evidence leaves:
  phrases added to every entry alike, as round 5 added its second ten, so that no third outweighs the rest, or a words'
  coverage that a page's number of phrases does not tilt; a meaning model alone is worth at most 8 of B at three times
  the file.
- Round 10 (2026-12-07, issue #361) kept nothing, and stopped at its pilot. The lever was phrases added evenly to every
  live entry, up to ten more of each language (the cap raised to thirty for the trial), by fresh writers who saw each
  entry's page and its `notTheSameAs` entries' pages and never a question, each new phrase checked by a script to bring a
  content word (a pair of characters with a kanji or katakana in Japanese) that no field of the entry held, and to be no
  name of the entry or of a neighbour. A pilot of 60 entries (`sha256("round10:<id>")`, 30 of A's and 30 of B's) was to
  decide before the other 401 were written: 59 got ten of each language (text-truncation none, two writers crossed on it),
  with no phrase the check flagged. A 788 to 786, B 833 to 821 (English 411 to 408, Japanese 422 to 413; dev 438 to 436,
  fresh 320 to 315, spent 353 to 345, meaning 381 to 382, reviewers and names as they were). B's questions of the 30
  pilot entries went from 100 to 99 of 109, the rest of B from 733 to 722 of 808 (Japanese 374 to 365), so the rule of the
  pilot (its B entries do not rise and the rest of B falls) stopped the round. Both signals lost: the words alone on B 806
  to 797, the meaning alone 690 to 676 (English 356 to 350, Japanese 334 to 326). An entry with thirty phrases matches more
  questions in the words (its keyword field's median grew to 1,739 characters against 1,079) and its bags' means lie
  nearer more questions in the meaning, and the ten new phrases did not lift its own questions. The search file grew
  from 787,637 to 818,194 bytes gzipped for the 60 entries (3.9 %, about 30 % if all 461 had theirs); the index build was
  timed at 611 to 775 ms on the base and 976 to 1,142 ms on the pilot on a loaded machine, not alternated, so no number of
  the build is claimed. Round 5's second ten gained 1.9 points when every entry had ten; a third ten does not gain on the
  entries that get it, so writing it for all 461 was not done. The proof was not asked again and stays at 170.
- Round 11 (2026-12-07, issue #407) kept nothing. Round 8's split and bar held, and on `main` of that day the base was A
  788 (English 385, Japanese 403) and B 833 (411, 422). Three levers of different kinds each missed the bar, so the
  round stopped by its rule and the proof was not asked. The first kept a family together: after the fusion, a row near
  the top was followed at once by its best-ranked `notTheSameAs` sibling that the words found in the first twelve. With
  the first row's sibling pulled up, A was 786 and B 834 (413, 421). The settings best on A pulled a sibling only when it
  held 0.8 or 0.7 of its anchor's value (A 790), and gave B 830 and 829. A pull lifts a sibling into the first three as
  often as it pushes a right entry out of third place (on A, 5 to 10 lifted against 7 to 25 pushed out). The second was a
  late interaction over the table the dialog already fetches. Each piece of the question is matched with the closest
  piece of each of the entry's three texts (the cosine of the table's rows), weighted by the piece's norm, and averaged.
  Alone it puts the entry in the first three for B 768 against the bags' 690 (A 733 against 645), the strongest meaning
  signal measured so far. Fused beside the words and the bags at 0.55, 0.25 and 0.20, chosen on A among some twenty
  shares and ten ways of weighting, cutting and thresholding, it gave A 799 (391, 408) and B 840 (418, 422). The third
  was a listwise linear reranker of the fusion's first 30 pages over nine features: the words' value and place, each
  bag's cosine and each bag's late interaction scaled as the meaning is, and whether the page is an entry, with a second
  weight vector for Japanese. It was fitted only on questions written for it. Four fresh writers, who saw each entry's
  title, its area and the names to avoid and never a question, wrote 1,844. The proof's own guards (`flagOf`) dropped 470
  that copied a run of the entry's texts and 68 that the vocabulary turns into a name, and a script dropped 57 that
  nearly repeated a question of the proof or the held half and printed only their count. That left 1,249 (English 602,
  Japanese 647, 450 entries). The rule of the choice among 50 settings was written down before any was scored: the best
  of a two-fold cross-validation on those questions (1,104 to 1,137 of 1,249), with no look at A or B. It gave A 801
  (395, 406) and B 841 (422, 419). English rose on every set (training +20, A +10, B +11) and Japanese did not hold
  (+13, +3, -3), so B rose by 8 with Japanese lower. A reader would have paid the entries' pieces in the meaning file
  (192,183 bytes gzipped, 5.7 % of its 3,345,214) and the late interaction on each question (a median of 58 ms on the
  development machine under a load average near 30, which claims nothing for a reader's device). What the evidence
  leaves: the late interaction is a better meaning signal than the bags, and a reranker over it lifts English questions
  on three sets of questions it was not fitted on; neither moves B by 9 with Japanese held.
- Round 12 (2026-12-07, issue #410) kept round 11's reranker for English questions. The one candidate was written down
  before anything was scored: the reranker with its weights as fitted reorders the first 30 rows of a question that
  holds no Japanese character, and a question that holds one is ranked as before (that choice came from B's Japanese
  count, so B could not judge it). It was judged once on a new set C, `lib/search-round12-questions.json`: four fresh
  writers, from each entry's title, area and names to avoid, wrote 1,844 questions; the proof's guards dropped 553, and
  a script dropped 462 near a question of the proof, the held half, A, B or round 11's training set, printing counts
  only; 829 stayed (English 382, Japanese 447, 414 entries). The bar, also written before: English up by 1 % of C's
  English questions (wins minus losses) and every Japanese row as before. English rose from 316 to 331 (+20, -5; first
  one 229 to 255), Japanese stayed at 391 with every row in place, and the harness agreed with `searchRoutes` on every
  place. Built into the patch (`rerankFused` in `src/search/meaning.ts`, called by `queryOramaFused`), it gives A 798
  (English 395) and B 844 (English 422) exactly as the fit did. The meaning file holds each entry's three texts as their
  distinct pieces (its second form, `DWSM2`) and weighs 3,538,261 bytes (193,047 more); in Chromium on the development
  machine at rest an English question's reorder takes a median of 52 ms (p90 65 ms), a Japanese question nothing more.
  The proof, asked once: 170 of 180 (English 85, Japanese 85), as before. The held half, asked once: 326 of 360
  (English 169 of 178, Japanese 157 of 182). C is a read set from now on: the next round must write its own.
- Round 13 (2026-12-08, issue #417) gave a question that holds a Japanese character a reranker of its own. Round 7's
  fusion, the order a Japanese question had, missed 39 of A's 442 Japanese questions and 56 of C's 447, most within the
  first 30 rows, and the meaning was the weak side (the entry beyond the 30th by the meaning alone for a third of the
  misses). Measured on A, C and round 11's training set T (1,536 Japanese questions; B unread): a second table,
  `hotchpotch/static-embedding-japanese` (MIT), fused with no fitting moved A and C by -5 to +7; whole words of
  `Intl.Segmenter('ja')` beside the pairs lowered A and C in every form (so the engines' segmenters were not compared); a
  reranker over 50 rows gained nothing over 30; the English words the vocabulary gives a question, as features, gained
  nothing. A reranker over round 11's features and the second table's cosine and late interaction of each text gave a
  three-fold cross-validation over the entries of T, A and C a paired gain of +26 at 512 numbers (+27 at 1,024, +23 at
  256, +18 without the table). The candidate was written down at 00:39:16 JST, before the set that judged it existed:
  those weights, fitted at L2 10 on the 1,536 questions, at 512 numbers, a page that is no entry keeping its place (its
  weight was taught by 10 rows of 1,536), English as round 12 ranks it; the bar, Japanese wins minus losses of at least
  1 % of the new set's Japanese questions and every English row in place. The set D: four fresh writers (opus), from
  each entry's title, area and names to avoid, wrote 1,844 questions; the proof's guards dropped 530, and a script
  dropped 499 near a question of the proof, the held half, A, B, C or T, printing counts only; 815 stayed (English 389,
  Japanese 426, 406 entries). Scored once: Japanese 374 to 386 (+15, -3; first one 310 to 322), English 348 with every
  row in place, the harness agreeing with `searchRoutes` on every place. Built into the patch (`rerankFused` with
  `RERANK_WEIGHTS_JAPANESE`; the dialog's client fetches `/search-meaning-ja.bin.gz` the first time a question holds a
  Japanese character, `holdsJapanese`), it gives every Japanese question of A, C, T and D the harness's place and every
  English question round 12's. The Japanese table is cut by `pnpm meaning:make` (`JAPANESE_MODEL` in
  `lib/search-meaning-model-files.ts`, a fixed revision and the files' hashes) into `features/search-meaning/data-ja/`,
  and its file weighs 4,215,004 bytes gzipped, fetched only for a question that holds a Japanese character
  (`tests/site/search-meaning.spec.ts` counts the requests). In Chromium on the development machine (load average 5 to 7) a Japanese question's reorder takes a median of 135 ms (p90 157 ms) and its whole answer 170 ms (p90 197 ms), an
  English one's reorder 60 ms (p90 69 ms) as before. The proof, asked once: 172 of 180 (95.6 %; English 85 of 90,
  Japanese 87 of 90), over the 171 it needs. D is a read set
  from now on (`lib/search-round13-questions.json`, 814 questions: one of D's that the development set's guard catches
  and the proof's `flagOf` did not is left out); the next round must write its own.
- Round 14 (2026-12-09, issues #413, #353, #196):
  - **#413 (late-interaction speed):** replaced the JS late-interaction loop in `src/search/meaning.ts` with a 766-byte
    inline WebAssembly Fixed-Width SIMD kernel (`i32x4.dot_i16x8_s` + branchless `f32x4.pmax`, scalar JS fallback for
    non-SIMD or `dim % 16 !== 0`), keeping weights, 30 rows, and languages unchanged and producing 0 differences across
    all 3,777 development questions and the 180-question proof. Chromium CDP A/B benchmark (rolldown-minified bundles, 5
    alternated rounds): EN reorder median 60.3 -> 3.0 ms (1x), 291.1 -> 12.5 ms (4x), 481.3 -> 19.2 ms (6x; p90 22.7
    ms); JA reorder median 113.9 -> 6.1 ms (1x), 478.1 -> 24.6 ms (4x), 864.6 -> 39.2 ms (6x; p90 44.7 ms).
  - **#353 (non-entry page meaning scores):** exposed published non-entry pages via `shownPages(catalog)` and embedded
    them in `search-meaning.bin.gz` (`pageBagTexts`, +21 KB gzipped, keeping `search-meaning-ja.bin.gz` entries-only),
    scaling scores over Atlas entries alone (`ENTRY_ROUTE`, clamped to `[0, 1]`) so entry-vs-entry rankings stay intact
    while non-entry pages no longer drop (0 of 47 descriptions dropped, 0 of 37 natural non-entry page queries in
    `lib/search-pages-questions.json` dropped; guarded in CI by `pnpm search:pages:check`).
  - **#196 (fresh held-aside split):** moved round 4's spent held half (`en-k*`/`ja-k*`, 360 questions) to
    `lib/search-round4-spent-questions.json` and wrote blind fresh questions (title and area only, 1 EN + 1 JA) for all
    464 live entries split by `sha256("round14:" + id)`: 214 entries (428 questions, `en-e*`/`ja-e*`) in
    `lib/search-round14-questions.json` and 250 entries (500 questions, `en-v*`/`ja-v*`) untouched in
    `lib/search-held-questions.json` (0 copy/name breaches, 0 proof near-repeats).
- Round 15 (2026-12-11, issues #506 and #532) measured three changes of the ranking on round 8's two halves
  (`pnpm search:dev --halves`: the six sets read on 2026-12-06, split by `sha256("round8:<entry id>")`, A 857 and B 917
  questions, round 8's totals), in the fused order, first three. `main` (a85e496c) gives A 806 (English 393 of 415,
  Japanese 413 of 442) and B 845 (English 422 of 444, Japanese 423 of 473). The round adds a rule beside round 8's bar.
  The bar (B up by 9, no language lower) judges a change meant to raise B's kind of question, the descriptions. A change
  made for another kind of query is judged by B as a guard (no B row crosses the first three, no language falls) and by
  a set of the queries it was made for, built from the catalog and never from a question file.
  - **The title-prefix tier of #463** (`ecab6b4d`): without it A and B are the same (806 and 845, no B row moves). Its
    own set is `pnpm search:dev --prefixes`: the first letters of the first word of each entry's title (425 names: the
    first five letters of a word of four or more, or all but its last). The entry stands first 281 times with the tier
    and 228 without, and a page that is no entry stands first 3 times with it and 32 without ("drawe" lists the
    exhibition of twelve easing curves first, "toolt" and "avata" a system's page). Kept.
  - **The page meaning scores of #451** (`b6948184`): with the meaning file cut to the entries (the file of before #451,
    row for row) A and B are the same (806 and 845). With the scores 3 B rows have their entry a place or more lower,
    none across the first three, and no B row changes the order of its entries in the first twelve.
    `pnpm search:pages:check` lowers 0 of its 37 pages with them and 36 without. Kept. Without them the prefix set gives
    283 with the tier and 250 without, and no page that is no entry first either way: the scores lift such a page over
    the entry for a name typed in part, and the tier holds the entry first.
  - **A misspelt word as a change of the ranking** (a word of five letters or more that no page holds, replaced before
    the search by the nearest word of a page's title or "Also called" names within two edits): it rewrites 17 questions,
    all English, and gives A 806 and B 844 (English 421), so it fails even the guard and ranks nothing. The search's
    result gains `suggestion` instead, the same rewrite offered as "Did you mean" (`suggestSpelling` of `orama-index.ts`,
    asked by `buildResult` of `types.ts` only when no page matched). No question of A or B finds nothing, so it moves no
    row (A 806 and B 845 with it). Ten of #532's eleven misspellings get the name they miss; "modle" gets "mode", one
    edit away, before "modal", two. "progres bar" finds pages (Progress bar sixth), so it gets none. (#808 changed the
    order of the offer, not the ranking: all eleven get their name, "modle" gets "modal"; below.)
  - The proof, asked once: 173 of 180 (English 86, Japanese 87), every rank as `main` had it. An upgrade of Blume needs
    the suggestion made anew; `lib/blume-search.test.ts` and `scripts/blume-search-patch.test.ts` fail without it.
- Round 16 (2026-12-12, issues #828 and #827) put the design systems' names into the search. An entry's Markdown copy,
  the text the search indexes, lists "In design systems" as the page does (each system's name of the thing, linked to
  its page) and, for an entry read in every system, "no equivalent" for each system without the thing (`entryMarkdown`).
  Made for another kind of query than the description sets, it was judged by round 15's rule: B as a guard, and a set
  built from the catalog, `pnpm search:dev --system-names` (`systemNameQueries` of `lib/system-names.ts`: each name a
  design system gives a live entry, 239, one left out that leads to two entries). With the 71 readings (54 of them
  read in this round) on `main`'s index (e0b662e0) the entry stood first for 189 of them and in the first three for 205, and a page that is
  no entry first for 6; with the names in the copy 203, 223 and 2 (of the 118 names the entry did not go by already, 73
  and 89 to 84 and 102). B stayed at 846 of 918 (English 421, Japanese 425), one row moving from 18th to 17th; A went
  from 799 to 798 (English 391 to 390: one question from 3rd to 4th); first one and first twelve as they were in both.
  The proof 173 of 180 with every rank as `main` had it, the names 26 of 26, the pages 0 of 37 lowered, the held set
  477 of 498 before and after. The search file grew from 2,641,150 to 2,656,743 bytes (850,472 to 854,038 gzipped);
  the meaning files stayed byte for byte. The cheaper carrier (the names as keywords of the entry) was not needed.
- Round 17 (2026-12-12, issue #842) gave a design system's name of an entry a tier of the names: a question that is,
  whole, one of the names of the entry's part "In design systems" (`systemsPartOf` of `src/search/words.ts`, its lines
  "Atlassian Design System: Flag", a line "no equivalent" naming nothing), folded as a title is, puts the entry at tier
  1.5 of `rerankByCoverage`, below its title or Japanese name (3) and its "Also called" names (2), above a page whose
  title holds the word (1). "Flag" had Toast 15th of 17 under pages that hold the verb. Judged by round 15's rule: the
  system-name set went from 203 first and 223 in the first three of 239 (a page that is no entry first 2) to 230, 239
  and 0 (of the 118 the entry did not go by already, 84 and 102 to 109 and 118); no question of A or B moved (A 798 of
  851, English 390, Japanese 408; B 846 of 918, English 421, Japanese 425); the proof 173 of 180 with every rank as
  `main` had it, the names 26 of 26, the pages 0 of 37 lowered, the prefixes 281 and 3, the held set 477 of 498. The
  search file stayed byte for byte (2,656,743 bytes, 854,038 gzipped); the dialog's client grew by 199 bytes (26
  gzipped). An upgrade of Blume needs it made anew; `lib/blume-search.test.ts` and `scripts/blume-search-patch.test.ts`
  fail without it.
- The same patch also changes what a reader sees of a search, and none of how it ranks (the little words, the plural
  fold and the separator moved from `orama-index.ts` to `src/search/words.ts`, which the dialog's marks read too):
  the dialog's `highlight` marks whole words the way the index matches them, its windows of text begin and end
  between words, and a row's excerpt is cut from the one line of the page's text that holds the match, never across
  the end of a part of the entry (`excerptFor`; `components/layout/search/types.ts`); `Search.astro` gets a `close` slot, a `miss` slot (shown in
  place of the results, the query written into `data-blume-search-miss-query`) and `data-blume-search-hints` on the
  key hints; the plain text of a page (`dist/cli/chunk-zfx9pmyc.js`) ends each block with a line break, which the
  preview shows. The site fills the slots in `components/SiteHeader.astro` (`SearchClose.astro`,
  `SearchMissPanel.astro`) and draws the dialog in `components/search-dialog.css` (`DESIGN.md`, "Search"). An upgrade
  of Blume needs the additions made anew; `scripts/blume-search-patch.test.ts`, `lib/blume-search.test.ts`,
  `blume-internals.test.ts` and `tests/site/search-dialog.spec.ts` fail without them. A new list of links in the dialog
  asks `isLive`, as every list does. Since #485, #536 and #639 (2026-12-11) the dialog also reads from the `miss` slot
  (`SearchMissPanel.astro`, since `SiteHeader.astro` gives no other) a failure part with "Try again", the "Did you mean"
  of a misspelt query and a JSON script (`data-blume-search-site`: its words while the search loads, three examples
  before typing, the link that ends every list); its message line is a status that stays in the page, and so is the
  unseen status that says the miss or failure panel's line (`data-blume-search-miss-status`, written from the shown
  part's `data-blume-search-miss-line`; the panel itself is no live region, #741); Enter opens a row
  only from the field or a row; and the client and the index's download start on the hover or the focus of the search
  button, while the index is built, and the meaning file fetched, when the dialog opens. Since #843 (2026-12-12) the
  preview opens on the page's first line, the definition, and goes on to the part that holds the match from the label
  that heads it, the lines between left out when that part stands far down (`previewWindow` of `types.ts`, which
  `Search.astro` and `previewWindowOf` of `lib/blume-search.ts` call); a row's line is no line of a design system's name
  while another part holds the match (`excerptFor`); and the list's box is no Tab stop of its own (`tabindex="-1"`),
  which Firefox made of a box that scrolls. Since #807 and #808
  (2026-12-11), and still none of how it ranks: `buildResult` lists every page of the pool that the chips count, each
  hit's marked title, text and excerpt made when first read (`hitOf`), and the dialog draws the first twelve rows with
  the answer and the rest once they are on screen (`appendHitRows`, `afterPaint`), a refine's whole list in one step,
  and the list is one Tab stop, its current row (`tabindex` 0 in `selectIndex`, -1 in `bindRow`);
  `withoutAgentLines` leaves out every line of a label and an address alone, and such a label and address at a line's
  end (an entry's "Address" and "Data", a decision's "Layout of this article", the Variants index's "JSON index" and
  the "Data" ending each of its lines); the preview's window opens as before and holds `PREVIEW_LENGTH` (3,000
  characters: `matchSnippet` takes a length beside its radius); and `suggestSpelling`, when a nearest name keeps the
  typed word's shape (its length and its consonants in order), offers first a name of that shape, of those the one
  that names the most pages (`keepsShape`, `namedPages` of `orama-index.ts`), and otherwise the fewest edits as before.
  Proof, names, pages and round 8's halves gave the counts of `main` (173 of 180, 26 of 26, 0 lowered, A 799 and B 846).
- The home page, the Atlas index and every area index carry `search: boost: 0.5` in their frontmatter, so that a
  question lands on an entry and not on a list of entries (`list-pages-search.test.ts` fails on one without it). A
  new area's index page takes the same two lines.
- Two more patches stand in `scripts/patches/`. Astro's router: a navigation that a newer one called off before its page
  came changes nothing (no swap, no history entry of its own), and a transition the browser skips is no error. An
  upgrade of Astro needs that patch made anew; `tests/walk/moves.spec.ts` fails without it. Astro's React renderer:
  React reports a root that a page swap unmounts while it still hydrates as error #424, and the patch has nothing
  reported for such a root. An upgrade of `@astrojs/react` needs that patch made anew;
  `scripts/react-renderer-patch.test.ts` and `tests/walk/moves.spec.ts` fail without it.
- The same Blume patch holds a fifth change, to the page tree (`src/components/layout/NavTree.astro`): in the `group`
  display Blume put a link to the group's own page inside the group's `<summary>`, a control inside a control and two
  stops of the keyboard for one row on every page. The patch keeps the summary link-free and shows the group's own page
  as the first row inside the group, "Overview". An upgrade of Blume needs it made anew;
  `scripts/blume-page-tree-patch.test.ts` and `tests/site/page-tree.spec.ts` fail without it.
- The same Blume patch holds a sixth change, to the social cards (`DESIGN.md`, "Social cards"). `truncate` of
  `src/og/card.ts` cuts a card's sentence at the last whole word, where Blume cut inside a word (#427). Blume keeps the
  cards in `node_modules/.cache/blume/og`, which Vercel restores between builds, under a key that held Blume's version
  and not the patch, so production kept the old cards (#494): the patch gives the key `getOgCardVersion`
  (`dist/cli/chunk-yt2pprya.js`, used by the build in `dist/cli/chunk-tpfvcprg.js`), Blume's version and a digest of
  every file of `src/` (the card's code in `src/og/` and what it imports), so that a patch of how a card is drawn draws
  every card again; a patch of another file of `src/` does too, which costs a build a few seconds. An upgrade of Blume
  needs it made anew; `scripts/blume-patch.test.ts` and `social-cards.test.ts` fail without it.
- The same Blume patch holds a seventh change, to Blume's `:hover` rules: each stands inside `@media (hover: hover)`, so
  that a tap on a touch screen leaves nothing lit, as `DESIGN.md` ("Feedback: hover, press and focus") holds the site's
  own rules. It wraps the theme's rules (`src/theme/entry.ts` and its copy in
  `dist/cli/chunk-tpfvcprg.js`: the heading anchor, the code block's expand button, the lines of a block with focused
  lines), the twoslash styles (`guardHoverRules` in `src/theme/twoslash.ts` and in the same chunk), the tooltip
  (`src/components/content/Tooltip.astro`), the page actions' menu (`src/components/layout/PageActions.astro`), the
  narration player (`src/components/layout/NarrationPlayer.astro`) and the assistant's links
  (`src/components/islands/assistant.tsx`). An upgrade of Blume needs it made anew; `scripts/blume-patch.test.ts` fails
  without it.
- The same Blume patch holds an eighth change, an option of its own: `agents.omitFrontmatter` names the front matter
  keys that the agent-facing Markdown leaves out (the `.md` mirror, so "Copy page", the JSON API's `markdown` and the
  MCP server's `get_page`; the `.mdx` mirror stays the source as written). `blume.config.ts` names `search`,
  `describedAs` and `describedAsJa` (#539): 7 to 11 KB of an entry's copy that only the search reads, and the search
  index reads them from the pages themselves. It stands in `src/ai/markdown.ts`, `src/core/schema.ts`,
  `src/core/config-input.ts`, their copies in `dist/cli/chunk-9cegneh7.js` and `dist/types/`. An upgrade of Blume needs
  it made anew; `scripts/blume-patch.test.ts` and `tests/site/agents.spec.ts` fail without it.
- The same Blume patch holds a ninth change, to the page's lede (`src/astro/templates.ts` and its copy in
  `dist/cli/chunk-2bdj8dre.js`): each run of a page's `description` between two spaces that holds a word joined by
  hyphens stands in a `<span class="whole-word">`, which `features/entry/entry-page.css` draws as a box that moves to
  the next line whole on an entry page (`WHOLE_WORD` of `lib/code-spans.ts` is the same pattern), so that a phone never
  breaks a CSS name of a definition at its hyphen (#1103). An upgrade of Blume needs it made anew;
  `scripts/blume-patch.test.ts` and `tests/site/frame-fit.spec.ts` fail without it.
- The MCP server (#474) is a Vercel Function beside the static build, at `/api/mcp` (`api/mcp.ts`), with four read-only
  tools: `search` (the search dialog's own ranking, `searchOf` of `lib/blume-search.ts`), `list_pages`, `get_page` and
  `get_variant` (`features/agents/mcp-server.ts`). It reads the deployment's own files (`/api/docs/pages.json`, the
  `.md` copies, the search index and the meaning files, the variants' JSON and the registry items) from the origin it
  is asked at, and keeps no copy of the catalog. Vercel compiles a function's own TypeScript but not the TypeScript
  Blume ships in its package, so every build bundles the server with rolldown into `api/_mcp-server.mjs`
  (`features/agents/mcp-bundle.ts`, git-ignored), which `api/mcp.ts` re-exports with `maxDuration` 30 s; Vercel runs the
  build command before it gathers a function's files. A rewrite from `/mcp` is not made: `lib/host-headers.ts` refuses
  every rewrite, and reads the functions of `api/` instead (`vercelFunctionAddressesIn`: each answers under `/api/`,
  never at a specimen page's address). `pnpm preview` serves no function, so the end-to-end suite reads the page For
  agents and the registry's files, and the unit tests call the server through the SDK's own client.
- The registry (#474): one shadcn "universal" item (`registry:item`, every file with its `target` under
  `components/design-world/`) for each shown variant at `/r/<variant-id>.json`, and `/r/registry.json` lists them
  (`features/registry/`, two prerendered routes). A React variant carries its specimen and every module it imports, its
  relative imports written without `.ts` or `.tsx`; a static one its `.html` file. An item names only the packages of
  `ALLOWED_PACKAGES` (`react`, `react-dom`, `@base-ui/react`, at `^` the site's versions): a specimen that imports
  another package, or a file that is no TypeScript module, fails the build with its name. Adding a package to the list
  is a change the owner reviews (design decision P4). `registry-item.test.ts` lands every item as the shadcn command line
  lands a universal item; the journey test's record (`tests/agents/journey-test.md`) holds a run of the real command.
- The licences are the owner's choice (2026-12-02): code under MIT (`LICENSE`), content under CC BY 4.0
  (`LICENSE-CONTENT`). `content/licence.mdx` (`/licence`), the footer's line (`LICENCE_LINE` in `lib/site.ts`),
  `package.json` and the README say the same, and `licence.test.ts` fails when one of them does not. Never change a
  licence.

## The PR cycle

- Every pull request follows `PR_CYCLE.md`. It runs a chain of skills, in this order (its table says when each runs):
  `/spec` files the GitHub issue; the plan reviews (`/plan-eng-review` always, `/plan-ceo-review`, `/plan-devex-review`
  and `/plan-design-review` where their rule holds); `/pstack:poteto-mode` implements it (the Skill tool does not run
  it: read its `SKILL.md` in the `pstack` plugin and follow it); the reviews of the local build (`/design-review` when the
  branch changes what a page shows, which `pnpm qa:plan` says, `/devex-review`, `/open-code-review-delegate` in one fresh
  subagent, `/qa`, and last the CodeRabbit CLI on the branch's commits, `coderabbit review`, in the branch's worktree,
  with an included review and never `--use-credits`); `/gstack-ship` opens the pull request, which closes the issue
  (`Closes #n`). The CodeRabbit bot reviews no pull request on its own (`.coderabbit.yaml`). Then: merge, the closing of
  every finding, and a version's round and gate. A fix for a review finding follows the same steps, and its issue names
  the finding's id. The procedure lives there, not here.
- Every review reads a local build of the commit, never the deployed site ("Never", above). A merge to `main` is the production deploy, and nothing judges the deployed
  pages after it: a pull request's reviews run before its merge, a version's round opens a local build of its commit,
  and Page QA (`pnpm qa:pages`, `.github/workflows/page-qa.yml`) opens every page of a local build once a week and by
  hand. Nothing asks the host after a deploy. Ahead of the merge, CI is the gate (the owner, 2026-12-10): every pull request runs E2E (the
  Chromium project) and Walk beside the quick checks, and merges only when every job of its CI is green and its diff is
  read. A branch rule on `main` holds it: the checks of the table in `PR_CYCLE.md`, step 6 (`README.md` holds the same
  table, and `ci-workflows.test.ts` holds both to the workflows' job names) and no bypass for an administrator; it is on
  since 2026-12-11 00:35 JST. A pull request merges through the merge queue of `main` (`gh pr merge <n> --auto`; #625),
  which runs every workflow of a required check on the merge group, the commit that becomes `main`, and none again on
  the push that merges it (#728), so no branch is brought up to date by hand (`README.md`, "The merge queue"). A required job renamed, added or removed changes
  both tables and the rule (step 6 says in which order). No check is removed or weakened but a check that does not
  serve the purpose, which leaves whole as "Never" says, and `main` must be all green when a version is tagged
  (`pnpm qa:release`), E2E's whole run of the five projects among them (the daily run, or a run by hand of all five).
- Nobody answers a question in any skill of the chain: take the recommended option, write the choice down, and never
  take a destructive or irreversible option on your own.
- The ship step leaves the version and the changelog alone (there is no `VERSION`, and a version's row in `CHANGELOG.md`
  is written once, at its release), and never makes a `TODOS.md`: follow-up work and deferred findings go into GitHub
  issues. A new root file or top-level folder is added to `.gstack/pregate.json` in the same pull request.
- A review finding that is a class of fault changes `DESIGN.md` in the pull request that fixes it: a token, a rule or a
  pattern, and a test where it can be measured (`PR_CYCLE.md`, step 7; `DESIGN.md`, "Rules"). What `DESIGN.md` lacks
  comes back in the next pull request.

## Layout

- `content/`: Blume's content root. `index.mdx` is the home page (body `<HomePage />`, which `pages/_front-doors/index.astro` renders at
  the whole width, as `pages/_front-doors/atlas.astro` renders the Atlas index's `<AtlasAreas />`: the two front doors,
  mounted at `/` and `/atlas` by the integration of `blume.config.ts`, so that Blume draws their social cards from their
  own sentences; `DESIGN.md`, "The opening of a front door") and `licence.mdx` the licence page. `about.mdx`
  (Principles, `/about`), `agents.mdx` (For agents, `/agents`) and `changelog.mdx` (`/changelog`) are the pages of the
  About section, written by hand and live in every build (`ABOUT_PAGES` in `lib/site.ts`). `CHANGELOG.md` at the root
  holds the versions of the site (format in its opening lines, codes DW2201 to DW2206). `atlas/index.mdx`
  is the Atlas index. `atlas/<area>/index.mdx` is the index of one of the 14 areas (`AREA_IDS` in `lib/schemas.ts`):
  body `<AreaEntries area="<area>" />`. `atlas/<area>/<entry-id>.mdx` is an entry (`type: term`, body
  `<EntryPage />`). `decisions/<slug>.mdx` is a decision (`type: decision`, body the article inside `<DecisionPage>`).
  A page names its sources whole in its own `read` and `see` lists. There are no source files.
- `variants/<entry-id>/<variant-id>.json`: one file per variant. Beside it stand its still (`<variant-id>.png`), the
  still for a phone's stage (`<variant-id>.narrow.png`) and its accessibility tree (`<variant-id>.aria.yml`), all
  written by `pnpm specimens:record`. The `specimen` key of the file names the variant's specimen under `specimens/`.
- `content/galleries/`: the Galleries page and the picks. `index.mdx` (`type: galleries`) holds the twelve galleries in its
  frontmatter, with the body `<GalleryRows />` and `<PickRows />`. `picks/<slug>.mdx` is a pick (`type: pick`,
  `mode: center`, body `<PickPage />`). The site holds a link and its own words for each gallery, never another site's
  picture, logo or sentence. A pick names the parts of its screen, and the page lists the entries that carry the names,
  found through the catalog (`partsOf`).
- `components.ts`: Blume's component registry. `layout` replaces Blume's `Header`, `MobileNav` and `Footer`. `mdx` adds the tags
  the content uses (`EntryPage`, `DecisionPage`, `HomePage`, `AtlasAreas`, `AreaEntries`,
  `LicenceLinks`, `GalleryRows`, `PickRows`, `PickPage`). A file under `specimens/` never goes in it (`component-registry.test.ts` fails if one does).
- `components/`: the site's chrome. `SiteHeader.astro` is the top bar, and its script installs what every page shares, the
  picture of a long page that leaves among it (`leaving-parts.ts`, #900), and the rule that keeps every box stuck under
  the bar from being drawn behind it at the page's end: a row of links (the section track, the decision page's band)
  holds whole at the bar's foot, a column (Blume's column "On this page", the page tree, the decision page's column) is
  cut at the bar's foot line by line, nothing hidden (`stuck-contents.ts`, `DESIGN.md` "The frame", #1065, #1067). `MobileNav.astro` is the full-screen menu below
  64rem, the width at which Blume's drawer becomes the sidebar: use that width, never 1024px, for what goes with it.
  `SiteFooter.astro` is the footer of every page (columns of links, then the licence line; `footer-view.ts`; `DESIGN.md`,
  "The footer"). `SiteLayout.astro` is the shell of a page under `pages/`: Blume's `RootLayout` with the site's `Header`,
  `MobileNav` and `Footer`. Every page has this one top bar and no other (`tests/site/shell.spec.ts`), so a new page under `pages/`
  stands in `SiteLayout`. It has two frames (`site-frame.ts`): `beside-the-page-tree` and `whole-width`. A page of
  the second frame writes its own first heading and has no second `<header>`. The search dialog is Blume's, in the
  top bar: `search-dialog.ts` words it and lists its live areas (`liveAreas`, so `isLive`), `search-dialog.css` draws
  it, `SearchMissPanel.astro` and `SearchClose.astro` fill the two slots the patch gives it.
  - The page tree is Blume's navigation with every group a `<details>` (`navigation.sidebar.display: 'group'` in
    `blume.config.ts`; DESIGN.md, "The page tree"): `page-tree.css` draws its rows, `tree-covers.ts` writes the covers
    under its stuck names, `menu-toggle.ts` opens the menu at its top, and `content/atlas/meta.ts` hands Blume the areas in `AREA_IDS` order (the Atlas is open only where the page is in it, as every group is). A page names the
    base of the group fragments (`navFragmentBaseOf`, in `SiteLayout.astro` too), or Blume's shared cache of rendered
    groups would fill with the whole tree. `PageContents.astro` and `PageActionsMount.astro` (`layout.TableOfContents` and
    `layout.PageFooter` in `components.ts`) leave out the empty "On this page" disclosure of a page with no headings and
    give its actions the end of the page.
  - The top bar's controls are all pills (`pill`, and `pill pill-bare` for the name and the sections), and a mouse's
    targets are 40px (`--hit-mouse`, DESIGN.md, "Hit areas"): a new control of the frame takes the pill, a new row or
    link of the frame takes the token or the stretched `::after` of `theme.css`, and `tests/site/pointer-targets.spec.ts`
    measures it.
- `features/<feature>/`: a feature's own components, logic and tests.
  - `entry/`: the entry page. `stage/` holds the first screen's island (`EntryStage.tsx`) and its logic.
    `variant-address-line.ts` holds the inline head line.
  - `exhibition/`: the exhibitions' index and pages (`ExhibitionsIndex.astro`, `ExhibitionPage.astro`,
    `ExhibitionPiece.astro`, `exhibition-view.ts`, `exhibition-pages.ts`, `exhibition-markdown.ts`,
    `exhibition-contents.ts`, `exhibition-page.css`). `content/exhibitions/<slug>.mdx` (`type: exhibition`) is an
    exhibition: its `pieces` are live demonstrations that run in the article, `entries` the Atlas entries it touches
    (linked through the catalog) and `read` its sources. `pages/exhibitions/` holds the two routes and
    `_PieceWithHost.astro`, which puts the island of a piece in its figure (only `pages/` may import the specimens' public
    files). The Exhibitions section is live while the catalog holds an exhibition (`isLive`).
  - `decision/`: the decision page (`DecisionPage.astro`, `decision-view.ts`, `decision-markdown.ts`,
    `decision-pages.ts`, `article-sections.ts`), and the page decisions (`article-layouts.ts`: `PAGE_DECISIONS`, the one
    table that names a decision whose own article is set in each variant's layout).
  - `indexes/`: the derived lists of the home page and the indexes, and their Markdown copies; also the Decisions index
    (`DecisionsIndex.astro`, `decisions-index.ts`) and the A to Z index (`AToZ.astro`, `a-to-z.ts`), which open with
    `page-opening/page-opening.css` at the left (`index-page.css` holds the rest every index page of the whole width shares).
  - `home/`: the home page's body (`HomePage.astro`, `home-view.ts`): the opening (with the search field of
    `page-opening/`), the stage "Try the parts" (`HomeParts.astro`, `home-parts-view.ts`, `home-parts.ts`: six native
    controls named from their entries, framework-free, nothing from `specimens/`; `DESIGN.md`, "Home's parts"), the areas
    under "Atlas", the decisions, and the worked example and the panel for agents (`home-view.ts`). The Atlas index's body
    is `indexes/AtlasAreas.astro` (one tile for each area and one for Systems, `atlas-view.ts`; the reading paths,
    `reading-paths.ts`). Both
    stand at the whole width, open with `page-opening/` and have one white main action (`DESIGN.md`, "The opening of a
    front door"). `not-found/`: the "Page not found" page's body (a search field that presses Blume's search button, and
    a pill for each live section).
  - `variants-index/`: the Variants index. The tiles are the page's own HTML (`VariantsIndex.astro`); the one island is
    `VariantFilters.tsx`, which keeps the filters in the address (`variants-filters.ts`, `variants-address.ts`) and hides
    the tiles that do not match (`variants-tiles.ts`). React runs in this folder as in the other islands'. An inline line
    right after the island (`EARLY_PRESS_LINE` of `variants-filter-line.ts`) keeps a press on the server's controls made
    before the island has come (#882); the functions it carries read only names of their own module.
  - `variant-files/`: the JSON file and the still of each variant (two prerendered routes).
  - `galleries/`: the Galleries page's two lists and the pick page (`gallery-lists.ts`, `pick-view.ts`,
    `gallery-markdown.ts`, `GalleryRows.astro`, `PickRows.astro`, `PickPage.astro`).
  - `licence/`: the licence page's links. `page-actions/`: "Copy page" and "Report a problem".
  - `search-meaning/`: the meaning layer's files (`meaning-file.ts` packs the committed table in `data/` with the entries'
    vectors, and the Japanese table in `data-ja/` the same way; `meaning-endpoint.ts` and `meaning-ja-endpoint.ts` are
    the prerendered routes `/search-meaning.bin.gz` and `/search-meaning-ja.bin.gz`, entry points of `.fallowrc.json`),
    the model's licence (`data/LICENSE-MODEL.txt`), the tokenizer's proof against the model's own and the budget of the
    file (`tokenizer.test.ts`, `meaning-budget.test.ts`). The maker's modules are in `lib/search-meaning-*.ts`
    (`lib/search-meaning.ts` is the one file that imports the layer of Blume's patch) and `scripts/make-search-meaning.ts`.
  - `agents/`: the list of addresses of "For agents" (`agent-addresses.ts`, written from the catalog), and the MCP
    server, its function and its bundle step (`mcp-server.ts`, `mcp-function.ts`, `mcp-bundle.ts`). `registry/`: the
    registry's items and index (`registry-item.ts`, `registry-addresses.ts`, the two endpoints). `changelog/`:
    the changelog page's rows and filter (`changelog-view.ts`, `changelog-filter.ts`, `changelog-markdown.ts`).
  - A link inside a sentence is no 44px target on a touch screen (`tests/site/touch.spec.ts` fails on one), so a page's
    links stand as rows or controls.
- `specimens/`: the running variants (React, Base UI, Tailwind). `specimens/<entry-id>/` holds an entry's specimens,
  `specimens/shared/` the fake application and the sample data. A variant file names its file in `specimen`
  (`"drawer/Push.tsx"`, or `"badge/dot.html"` for a static specimen). `StaticSpecimen.tsx` renders an `.html` file:
  markup with an optional `<style>` and no script. `registry-module.ts` builds the registry module the host imports
  (`virtual:design-world/specimen-registry`) from the variants' `specimen` keys: no list is kept by hand. `SpecimenHost.tsx`
  is the one island that runs a specimen. `SpecimenBoundary.tsx` shows what a specimen that cannot load leaves.
  `SpecimenDocument.astro` is the bare document of a specimen page; opened on its own (never framed) it ends with a pill
  that links its entry (#492, `DESIGN.md`, "Specimens"). `frame-bridge.ts` is the specimen's side of the frame
  protocol (same origin, no security boundary: only a specimen goes in the frame). `escape-key.ts` says what an Escape is.
  A drawer that stands in the layout (Push, Inline) is a plain panel (`drawer/PanelParts.tsx`, `row-panel.ts`): Base
  UI's portal would keep Tab going round it.
- `specimens/exhibitions/<slug>/` holds the pieces of an exhibition, which run in the article itself and not through
  `SpecimenHost.tsx`: a variant is framed in a document of its own on its entry's stage, and a piece shares the page's
  scrolling and Tab order. `ExhibitionPieceHost.tsx` (a public file of the zone) runs one by its id from the registry
  `virtual:design-world/piece-registry`, which `registry-module.ts` builds from the exhibitions' files, each piece a
  chunk of its own. A piece's `.tsx` file is named in `dynamicallyLoaded` like a specimen. A piece takes the site's own
  tokens (the `pill`, the focus mark, 16px sentences, 44px targets) and moves only under `prefers-reduced-motion:
no-preference`.
- `specimens/replay/`: the Replay button and the Speed choice that a specimen which plays once shares (`ReplayControls.tsx`,
  `ReplayPanel.tsx`, `replay-model.ts`): arc motion and bounce use them (`DESIGN.md`, "Specimens").
- `specimens/` and fallow: only `pages/` imports from `specimens/`, and only its public files (`SpecimenHost.tsx`,
  `SpecimenDocument.astro`, `specimen-pages.ts`). `registry-module.ts` and `specimen-styles.ts` are a zone of their own,
  which `blume.config.ts` reads too. Nothing imports a React specimen but the generated module, so `.fallowrc.json`
  names each `.tsx` specimen in `dynamicallyLoaded`. A file of `specimens/` re-exports nothing.
- `specimens/specimen-styles.ts` lists what Tailwind must not read for classes (the tests, the scripts, the test files,
  the documents at the root: `ROOT_DOCUMENTS`, the two modules of the code rules, `code-rules.ts` and
  `code-rules-worker.ts`, and `.claude/`, whose skills name classes in prose) and gives Blume's two generated style sheets an `@source not` for each.
  A new document at the root goes in `ROOT_DOCUMENTS`. Every specimen is part of every build, so no specimen is left out.
- `fonts/albert-sans/`: the site's own build of the four faces of Albert Sans that `blume.config.ts` serves, with
  `OFL.txt` (the licence a copy keeps). Albert Sans has no `tnum` feature, so a `1` was half as wide as a `0` in a
  table and `font-variant-numeric: tabular-nums` did nothing. `make-tabular-figures.py` (fonttools and brotli in a
  virtual environment outside the project; its docstring says how) copies Fontsource's four faces from `node_modules`,
  adds ten tabular digits and a `tnum` feature to each, and writes them again, the same bytes on every run.
  `lib/tabular-figures.test.ts` fails when a face loses `tnum` (its reader is `lib/woff2-font.ts`), and
  `tests/site/numerals.spec.ts` measures the digits in a browser. The `@fontsource/albert-sans` package stays: the
  script reads it. The specimens' documents serve these four files as well (`SpecimenDocument.astro`, one `@font-face`
  each), so that `tabular-nums` draws digits of one width in a specimen (`tests/site/specimen-faces.spec.ts` measures it
  on every specimen page). A new face goes through the script, never in as Fontsource has it (`site-assets.test.ts` names
  the four files).
- `pages/`: `404.astro` (the "Page not found" page, in `SiteLayout`), `decisions/index.astro` (the Decisions index),
  `variants/index.astro` (the Variants index), `atlas/a-z.astro` (the A to Z index), `decisions/[slug].astro` (the
  decision route, one page for each decision), `decisions/[slug]/[variant].astro` (each later layout of a page
  decision, unlisted) and `_specimens/[id].astro` (the specimen page of each variant, mounted by the integration in
  `blume.config.ts` at `/specimens/<variant-id>`; `SPECIMEN_ROUTE` in `specimens/specimen-styles.ts` is its path). The
  `_` keeps Blume from mounting it on its own. `.fallowrc.json` has `pages/**/*.astro` as an entry point.
- `scripts/`: `record-specimens.ts` (`pnpm specimens:record`) builds, serves the build on port 8823 with
  `own-build-server.ts` and writes each variant's stills and tree, in the steps of `putInPlace`
  (`specimen-recording.ts`); it never removes a file, and every file it writes can be made again from the code.
  `check-content.ts` (`pnpm check`) runs Blume's check and fails on any diagnostic and any warning.
  `fix-keywords.ts` with `entry-keywords.ts` (`pnpm keywords:fix`) writes the derived search keywords into the entries.
  `fix-writing.ts` with `lib/writing-fixes.ts` (`pnpm writing:fix`) writes the three rules of the site's words into every
  page and variant file: sentence case for a title, straight marks, British spelling (below, "The site's words").
  `make-namethatui-runs.ts` (`pnpm namethatui:runs`, logic in `lib/namethatui-runs.ts`) fetches NameThatUI's index and
  the page of each of its 115 names and writes `lib/namethatui-runs.json`: for each name, the first 16 hex digits of the
  SHA-256 of every run of six words of its page, never a sentence. `lib/namethatui-runs.test.ts` fails when an entry's
  own words (definition, Used for, checks, phrases, differences, what to look for in a source, its variants' titles and
  reasons) hold a run of the page of a name it is tied to: its inventory row (`entriesCalled` of the row's names), or a
  page it cites (`PRODUCT_GOAL.md`, "文は写さない"), or a run of eight words or more of any of the 115 pages (#547).
  It also fails when a file of the entry's specimens (`specimens/<entry-id>/`, its tests aside) holds a run of six words
  of such a page in what it shows, its strings or its comments (`specimenTextsOf`, no parser; #529).
  Write an entry and its specimens from the facts, never from NameThatUI's sentence.
  `make-vocab-design-runs.ts` (`pnpm vocab:runs`, logic in `lib/vocab-design-runs.ts`, the fetch shared with the
  NameThatUI script in `fetch-slowly.ts`) fetches every vocab.design page a live entry is tied to (a page it cites, or
  the page of an inventory row that names it: `tiedVocabPagesOf`, #606) and writes `lib/vocab-design-runs.json` the same
  way; `lib/vocab-design-runs.test.ts` fails when an entry's own words hold a run of a vocab.design page the entry is
  tied to, and when a tied page has no hashes (run the script after citing a new page). Both scripts take `--check`,
  which fetches the same pages, writes nothing and fails on a page whose runs differ from the committed file, naming it
  (a page behind a wall of `BOT_WALL_HOSTS` is named as not read): the weekly Source links workflow runs them so.
  `changelog-draft.ts` (`pnpm changelog:draft`, git through `changelog-git.ts`) prints the next version's section of
  `CHANGELOG.md`: the counts of the catalog and the names added since the last tag.
  `search-dev-set.ts` (`pnpm search:dev`, after `pnpm build`) ranks the development questions with the search box's own
  engine and prints the top-3 rate (by language, by area and by group, a group being a file) and the misses
  (`--halves`, `--prefixes` and `--system-names` rank the sets of rounds 8, 15 and 16, from counts alone). The
  questions are in eleven files of `lib/`:
  `search-dev-questions.json` (the first set, tuned on), `search-fresh-questions.json` (one English and one Japanese
  question for each of 183 entries, written by subagents that saw only the title and the area),
  `search-spent-questions.json` (round 3's held half: asked at the end of round 3, so read like the others since),
  `search-meaning-questions.json` (round 4: the same kind of questions for 216 of the 404 entries of that day, the half
  that a hash of the entry id, `sha256("round4:<id>")`, sends to reading),
  `search-round4-spent-questions.json` (round 4's held half, 188 entries, asked in rounds 4, 7 and 12 and moved to read
  sets in #196), `search-reviewers-questions.json` (what four
  reviewers typed into the deployed box), `search-names-questions.json` (the Japanese names of plain parts that a
  reviewer typed alone, katakana and nothing else: they are names, so the test that no question is only a name of its
  entry reads the English names), `search-round12-questions.json` (round 12's set C: two questions of each language
  for each entry, written from its title and area alone, which judged the reranker once before it was read),
  `search-round13-questions.json` (round 13's set D, made the same way, which judged the Japanese reranker once),
  `search-round14-questions.json` (round 14's read half across all 464 live entries, 214 entries split by
  `sha256("round14:<id>")`) and `search-held-questions.json` (round 14's untouched held half, 250 entries, 249 since #557
  merged Input placeholder into Placeholder: a script that prints no question's words pointed the merged entry's
  questions to Placeholder, and dropped those of a set where Placeholder had its own or that repeated its words:
  `pnpm search:dev --held` prints counts alone, is asked once at the end of a piece of work and its file is never read
  while tuning). Separately, `lib/search-pages-questions.json` holds 37 natural questions covering every kind of
  non-entry page (`pnpm search:pages:check` verifies the meaning layer lowers 0 of them). No question repeats four words or eight Japanese characters
  of any text of its entry, its sources and its variants, or is only a name of it (`lib/search-dev-set.test.ts`). The
  sets are read while tuning the ranking: never add a question's words to an entry, never let a rule name one entry, and
  write the phrases of an entry (`describedAs`, up to twenty of each language) without opening any of the question files,
  the nine above and `lib/search-questions.json`, the search proof's frozen questions (below), which nobody who tunes
  the search or writes an entry's phrases ever opens. 75 questions that nearly repeated a proof question were taken out
  of the sets on 2026-12-06 (#357): the first set is 223 English and 235 Japanese, the fresh set 181 and 181, the spent
  set 197 and 201, the meaning set 208 and 215, the held set 178 and 183, the reviewers' group 50 and 58, so an entry no
  longer has a question in each language in every set (the read sets are 1,775 questions, 1622 of them in the first three,
  91.4 % as before).
  - The search proof (`PRODUCT_GOAL.md`, "Proof"; `README.md`, "The search proof"): `lib/search-questions.json` holds the
    questions (an entry, a language and the words), `lib/search-results.json` what the search gave (for each question
    the rank of its entry and the three pages first, never a word of the question, and the SHA-256 of the questions that
    were ranked), `pnpm search:proof` builds and writes it, and `lib/search-proof.test.ts` holds it: the questions are
    frozen by a hash (a question reworded, added, removed or moved fails until the hash is changed on purpose, which
    takes a new measure and the reason in the pull request; `readQuestions` says so), the results must carry that hash,
    and the 95 % test reads the committed results. Because that test reads a file, the pull-request check "Search proof"
    (the second job of `build.yml`, after Build: `pnpm search:proof:check`) ranks the questions again from the build's
    files with the code the dialog runs (`readBuiltSearch` and `searchRoutes` of `lib/blume-search.ts`, also what
    `pnpm search:dev` uses) and fails when the committed results differ from the fresh ranking, naming each difference
    by an id, a rank and the pages, or when the rate is under 95 in 100; `tests/site/search-proof.spec.ts` still types
    the questions into the real box, in Chromium, on `main`. The proof's copy check holds every question against the
    texts the development sets read (and `namesJa`) and a name check flags a question that is a name of its entry, holds
    its title or another name as whole words, holds a Japanese name after the search's own fold, or holds Japanese
    words that the site's vocabulary turns into a name (`lib/search-proof-guards.ts`; `pnpm search:proof:flags --out
<folder>` writes, outside the repository, the ids with the rule that flagged them and a brief of an entry's title,
    its area's title and the language for a writer who has never seen the entry). The 22 questions that the widened checks flagged were replaced on 2026-12-06 by a writer who saw only each entry's title,
    its area and the language, in four rounds (the third and fourth for `pointer:ja`, whose brief gained an `avoid` list of
    names, vocabulary keys and synonym words); none is flagged now, and `FLAGGED_AND_AWAITING_REPLACEMENT` of
    `lib/search-proof.test.ts` is empty (`README.md`, "The search proof", tells the story). Measured once after the hash
    was set: 170 of 180, under the 171 needed, so the test of the 95 % rate is red, which is the proof's state: whoever
    tunes the search starts from that number and never reads the proof's questions. No development question may nearly repeat a
    proof question (a run of four words or eight characters, or 0.6 of the shorter question's content words or
    character pairs): `pnpm search:dev:prune` removes them from the development sets, never from the proof, and the
    test fails on a pair. A script that runs the proof or its checks prints ids, ranks and pages, never a question's
    words; whoever tunes the search never reads the proof's questions or writes one.
    `check-source-links.ts` (`pnpm sources:links`; pure logic in `lib/source-links.ts`,
    run weekly and on demand by `.github/workflows/source-links.yml`) checks every distinct external `read`, `see`,
    `galleries` and `findIn` URL across entries, decisions, systems, exhibitions, galleries and picks with retries,
    counting a bot wall's challenge (Cloudflare's `403` with `cf-mitigated: challenge`, AWS WAF's
    `x-amzn-waf-action: challenge`) as not read, which passes only on a host that `BOT_WALL_HOSTS` names with the day a
    run met its wall and which the log names one line each, and fails on any other host, as plain `403` responses do
    (#468), and it fails on a live entry with fewer than two sources under Read that the run read
    (`entriesShortOfReadSources`, #822), naming the entry's file and each source with its verdict; the same workflow
    then runs
    `pnpm names:check` (`scripts/check-japanese-names.ts`), which opens the page of every `namesJa`, one at a time with a
    pause (`scripts/fetch-slowly.ts`; `--cache <folder>` keeps the pages outside the repository for a run made again).
    `pnpm search:names:check` (`scripts/search-dev-set.ts --names-only`) runs right after `pnpm search:proof:check` in
    `build.yml`'s `search-proof` job and fails if any of the 26 Japanese names in `lib/search-names-questions.json` does
    not put its entry at rank 1, followed by `pnpm search:pages:check` (`scripts/search-dev-set.ts --pages-only`), which
    fails if the meaning layer lowers any non-entry page in `lib/search-pages-questions.json` below its words-only rank.
    `.fallowrc.json` names each script as an entry point, one by one.
  - The PR cycle's scripts. `qa-pages.ts` (`pnpm qa:pages`, after `pnpm build:e2e`; its rules in `page-qa.ts`) is Page
    QA: it serves this checkout's `dist/` on its own port (8825) and opens every address of the hosted build's sitemap
    and every specimen page in three engines in four windows (390 px touch, 768 px touch, 768 px mouse, 1280 px mouse:
    `QA_WINDOWS`), failing on an answer that is not 200, overflow, or a console or page error; `.github/workflows/page-qa.yml`
    runs it once a week and by hand, never on a deploy. It asks the deployed site for nothing: `--origin` takes a server
    of this machine alone and refuses the deployed site with the bill (`originProblem`), and a page's request to the
    deployed site is aborted and fails the page (`deployedSiteRequestProblem`). Page QA runs no axe. `qa-plan.ts`
    (`pnpm qa:plan [--base <commit>]`, its rules in `page-plan.ts`) plans the review of a branch: whether its changed
    files change what a page shows (`changesWhatAPageShows` of `pull-request-qa.ts`, with `pageRenderingLibFiles`, which
    finds the files of `lib/` a page is rendered from by their imports) and the pages to open on a local build
    (`changedPages`, and `fixedSample` for a file that shapes pages and names none). `qa-release.ts`
    (`pnpm qa:release`, its rules in `release-gate.ts`) fails while a workflow of `.github/workflows/` is not green on
    `main` (`REQUIRED_WORKFLOWS`: the eight of the merge queue by their runs of `main`'s head, since no push runs them,
    #728; E2E's whole run of the five projects counts on its own, the schedule's or a run by hand, a green one once its
    jobs say that each project ran and a red one whatever it ran, Page QA and Source links 7 days old at most), while an
    issue is open, while a `fixedBy` of the version's file is no merged pull request, and while the version's file lacks a page
    of its round (`versionRoundPages`: every page that is no entry, each area's first and last entry and one in ten of
    the others, drawn by `sha256("v<N>:<address>")`, with their specimen pages, read from the sitemap of the checkout's
    local hosted build; `pnpm qa:release <N> --round` lists them) or `main`'s head does not follow the round's commit,
    Page QA's newest run and a green whole run of E2E with the version's record alone between them (`PR_CYCLE.md`,
    step 8, #510, #1080); it says that
    it cannot see `pnpm verify`. Each GitHub call goes through `github-cli.ts` as a function the tests replace.
- `lib/`: pure TypeScript shared across features.
  - `catalog.ts` is the one reader of content and the one builder of addresses. No other module reads content or builds
    a site address. `catalog-boundary.test.ts` lists the few modules that do, each with its reason: add one there only
    for a reason of that kind.
  - `schemas.ts` holds the Zod schemas (`blume.config.ts` and the catalog both use them). `content-problems.ts` holds
    the codes of the content problems: a code never changes and never gets a second meaning. A new kind of problem
    gets a new number that neither `CONTENT_PROBLEMS` nor `RETIRED_CONTENT_PROBLEMS` holds, and a heading that is the
    code alone in `ERRORS.md` (`errors-document.test.ts`). A schema rule names its code with `problemOf`.
  - `site.ts` holds the site name, the repository, `SITE_URL` and the sections. Whether a section, a page of one or an
    area is live is one question, `isLive(catalog, address)` of the catalog (`PLACE_HOLDS_SOMETHING` has one line for
    each section and page that is no area). Every list asks it, and so does a new navigation list, chip or list of
    links, never the entries themselves. `variantsNewestFirst` and `decisionsNewestFirst` order the two indexes by the
    `added` day of a variant (the day its file first entered `main`) and the `date` of a decision, the newest first; a
    day's variants stand by entry title and then the entry's own order, a day's decisions by title. Both keys are
    required (`DW1101`): a file with no day fails the build, so none can stand outside the order.
  - `blume-data.ts` is the one file that imports `blume:data`. Each internal of Blume the site uses is imported by one
    file, and `blume-internals.test.ts` holds the list. A new import of `blume/…` or `blume:…` goes behind one file and
    into that list.
  - `blume-command.ts` tells a command of Blume that ends (a build, a check) from `dev`: the catalog is read once for the
    first, and again at each change for the dev server.
  - `page-overflow.ts` is `readPageOverflow`, the one measure of how far a page reaches past its window, which runs in the
    page: `page.evaluate` takes it in `tests/site/phone-overflow.spec.ts` and in `scripts/qa-pages.ts`, so it uses
    nothing outside itself.
  - `css-names.ts` says which words are CSS names, from the complete source `@webref/css` (a development dependency that
    no page loads): `content-names.test.ts` reads every sentence the pages draw with it, and the specimens' sweep every
    broken word (`DESIGN.md`, "Type"). A CSS name a sentence writes in words stands in backticks (#1072).
  - `head-line.ts` turns a function's source into an inline head line. `page-moves-line.ts` is the head line that marks
    where a move inside the site stands. `page-moves.ts` reads its marks.
  - `host-headers.ts` puts the specimen pages' `frame-ancestors 'self'` into the host files Blume writes into a build
    (`vercel.json`, `_headers`) and reads each file as its host does. A build Blume publishes stops unless it holds both
    files, and it stops on a rewrite, a function or a proxy the rule would not cover (`host-headers.test.ts` holds the
    names). Those names list the ways the hosts' documentation names today, and a new way needs its name added.
  - `section-llms.ts` writes `<section>/llms-full.txt` for each live section and gives llms.txt the sentence that names
    them.
  - `changelog.ts` reads `CHANGELOG.md` (one reader, with its own codes DW2201 to DW2206; `blume.config.ts` reads it
    at load, so a wrong line fails every command), and `changelog-draft.ts` makes the next version's section from the
    catalog.
  - `source-ledger.ts` is the one reader of `source-ledger.json`, the ledger of destinations of the owner's tried ideas,
    found designs and public `laststance/mui-storybook` items (`PRODUCT_GOAL.md`, "載せるもの 2"): one row for each
    distinct file hash (into a variant, into a check of an entry, or not brought in with a reason from a fixed list),
    one for each session (its hash, its manifest's hash, the entry it became) and one for each of the 52 `muiStorybook`
    items (30 layouts, 8 design tokens, 4 page examples, 10 documents). A capture of the found designs is a file with a row of its own and no session.
    It holds hashes, ids and numbers only: never a path, a file name or a sentence of the owner's.
    `pnpm sources:ledger` (`scripts/check-source-ledger.ts`, the walk in `scripts/source-ledger-walk.ts`) runs on the
    owner's machine, walks the sessions and the found designs (the copy in `Web UI/` of the main checkout, else
    `~/Pictures/Web UI`: the same hashes) and fails on a file, a capture or a session with no row, naming a capture by
    the first characters of its hash; CI runs `lib/source-ledger.test.ts` (every row's
    variant, entry and check exists, every `sourceHash` of a variant has a row) and `copied-files.test.ts` (no tracked
    file has a hash the ledger records). A variant of a trial or of a found design names the file that stands for its idea, or its
    session, by `sourceHash`, and a new idea's file gets its row before the variant is written.
  - `inventory.ts` is the one reader of `inventory.json`, the list of the world's interface names in the order of how
    many sources hold them (`PRODUCT_GOAL.md`, "載せるもの 3"), together with `unreadableSources` recording candidate
    galleries whose pages refused scripts or held no English taxonomy. A row has a name, its other spellings, one of the goal's
    thirteen categories and the pages of the sources that hold it: names and addresses only, never a definition or a
    sentence of a source. A row's destination is never stored: `destinationOf` finds the one live entry of the thing
    the row names (#809, #738), of the entries whose title or other name matches a name of the row (an all-caps acronym
    such as `CART` matches only an all-caps name, never an ordinary word like `Cart`, and code such as `<em>` only code,
    never the unit Em): a row that names a CSS property keeps only a thing of its kind or an entry that writes the
    property's name ("white-space" never leads to Whitespace), and of several entries the row leads to the one its own
    name names, its title first, or to none. `entriesCalled` lists every entry a spelling names, which the tests read for
    "a live entry no row names", and so does the NameThatUI copy check (#829), which holds an entry to every page whose
    row's names name it. A design system's names lead through the same join, except the pages read as another
    thing, or as a thing the join missed (#827), in `lib/system-page-readings.ts` (each with the entry of what the page
    shows, or none, and `alsoShows` for the other things it shows), and the system page, the entry page's "In design
    systems", the entry's Markdown copy and `pnpm search:dev --system-names` all read `systemNamesOf` of
    `lib/system-names.ts`. An entry says a system has no equivalent only once it was looked for in every system the
    inventory reads whole (`ENTRIES_READ_IN_EVERY_SYSTEM`, `systemsWithNoEquivalentOf`).
    `inventory.test.ts` counts the
    file (rows, rows of each category, rows with a destination) and fails on a row twice, on a name two rows share, on a
    live entry no row names and on a NameThatUI name that is no row. The file stands among the paths Tailwind leaves out
    (`sourcesLeftOutOfStyles`): its names (`container`, `table`) would write rules. A new row is a new line of the file
    made from the sources, never a name thought up.
  - `scripts/build-inventory.py` writes `inventory.json` (`python3 -I scripts/build-inventory.py`, after `pnpm install`:
    Refero's three lists and the Dribbble tags the picks cite are read in headless Chromium, with no sign-in). It keeps
    every page it fetches and the record of its run (what it dropped and why, the joins it refused) in a work folder
    outside the repository (`--work`, `~/.cache/design-world/inventory` by default), and writes the same rows again from
    that cache (the day and the check of the unreadable galleries are live). It keeps only names a source gives to an
    interface thing or a moment a reader meets: no DOM event, no media feature, none of MDN's elements of the page's
    head, its scripts, web components or obsolete ones, no abstract ARIA role, of MDN's attributes only the ones that
    name a state or a part a reader meets, a gallery's heading without its marketing words ("Tooltip Design" is
    Tooltip), and a name MDN writes as code is one row with another
    source's name that folds alike only when both name one kind of thing (`<address>` and Mobbin's Address screen are
    two rows; `inventory.test.ts` lists each such pair). The file's `capturesAndTrials` says why the owner's captures
    and trials are no source of their own: their names are the rows of the entries `source-ledger.json` sends them to.
  - The colour maths of the colour specimens, each with its unit test and each the one place that does it: `colour-vision.ts`
    (sRGB, OKLab and the Machado simulation of deuteranopia and protanopia, with the OKLab distance), `palette-search.ts`
    (the seeded search that chooses a categorical palette), `oklch-gamut.ts` (OKLCH to sRGB, the largest chroma sRGB can
    show at a lightness and a hue, and the CSS Color 4 mapping), `spectral-locus.ts` (the CIE table and the smooth outline of
    visible colours) and `banding-levels.ts` (the levels of the banding specimen). A static specimen's printed numbers are
    written from them, and its own `*.test.ts` proves the literals equal their output (`DESIGN.md`, "Specimens").
  - `review-record.ts` is the one reader of `reviews/v<N>.json`, the file a version gets at its release: the round's
    date and commit, the four reviews' counts, and every finding with its status (`open`, `fixed`, `fixed-with-rule`,
    `declined`) and its closing fields. It holds the Zod schema of that file, and fails on a wrong shape, an id used twice, a `fixed-with-rule` whose `DESIGN.md` heading or
    test file is missing, a `declined` with no reason, and an `open` finding in a version `CHANGELOG.md` lists
    (`review-record.test.ts`). The folder stands among the paths Tailwind leaves out, as the inventory does. No file is
    written for a version that has not been released.
- Root: `blume.config.ts` (with the integration that injects the variant files' routes, the specimen route and the two
  head lines, serves the specimen host its registry, and hands Tailwind the paths to leave out), `components.ts`,
  `theme.css`, `astro-components.d.ts`, `vercel.json` (the specimen pages' `frame-ancestors 'self'` beside the header
  rules Blume writes: a Git-connected Vercel project reads this file, and `tests/site/host-files.spec.ts` fails when it
  lacks a rule the build writes; and `git.deploymentEnabled`, which lets Vercel deploy `main` alone: nobody opened a
  preview (#793), and a deployed preview of a merge group's commit would leave `main` with no production build, #699),
  `DESIGN.md` with `design-document.test.ts`, `style-sheets.ts` with
  `style-tokens.test.ts`, and the root guard tests (`package-scripts.test.ts`, `build-dependencies.test.ts`,
  `blume-config.test.ts`, `content-errors.test.ts`, `ci-workflows.test.ts`, `fallow-config.test.ts`, and the others
  beside them), `PR_CYCLE.md` with `pr-cycle-document.test.ts` (a new root document goes in `ROOT_DOCUMENTS`),
  `.github/pull_request_template.md` (the cycle's checklist) and `.github/workflows/page-qa.yml` (the Page QA workflow:
  once a week and by hand it builds the commit once and runs `pnpm qa:pages` on the build in three engines, split in
  shares; it asks the deployed site for nothing).
- Every source file must be in a zone of `.fallowrc.json` (`coverage.requireAllFiles` fails on any file outside one): a
  new folder needs a zone and a rule before fallow passes.

## Styles

- `theme.css` holds the tokens, and `DESIGN.md` lists each with its value (`design-document.test.ts` fails when the
  two differ): the palette, the radii by role (`--r-media`, `--r-card`, `--r-panel`, `--r-pill`), `--header-height`
  (the top bar, what sticks under it and where a heading stops all follow it), the sizes of type (`--type-*`), the
  spacing scale (`--space-*`), the durations and delays (`--dur-*`, `--delay-*`), and the measure (`--measure`).
- Running text stops at `--measure` (at most 75 characters to a line); rules, rows and blocks go to the column's right
  edge. Text to read on an entry page is 17px only (16px is Geist Mono's): `tests/site/entry-layout.spec.ts` counts the
  characters of each line and lists the sizes of type.
- In the site's own style sheets a margin, a padding or a gap takes its lengths from the spacing scale, a font size
  is a step of the type scale, and a time of a transition or an animation is a duration or a delay of the theme: none
  is written out (`style-tokens.test.ts`). A heading set at a step of the type scale takes that step's line height
  and tracking from `DESIGN.md`'s type table. A value the scale lacks gets a token and a row in `DESIGN.md`, not a
  number in a rule.
- A control is a pill by the one rule of `theme.css` (the class `pill`; the three controls Blume renders, its search
  button, "Copy page" and "Skip to content", are named in that rule): no other rule gives a control the pill's radius,
  and a page has one white control at most, its main action.
- Every transition and animation stands under `@media (prefers-reduced-motion: no-preference)`; the theme's block for
  `reduce` only stops motion.
- Blume's article styles are `.prose :where(...)` rules that ignore `not-prose`: styles of the site's own parts
  inside an article carry their root (`[data-entry-page] ...`) to outrank them.
- The specimens are no part of this: each runs in a document of its own, on Tailwind's classes.

## Content and builds

- The site is deployed on Vercel, at https://design-world-two.vercel.app: the project `design-world` of the team
  `laststance` (`--scope laststance`), connected to this repository. A merge to `main` is the production deploy, and a push
  to any other branch gets no deployment (`vercel.json`, #793). No review, script or
  workflow opens the deployed site: each request to it is billed ("Never", above). Its settings are in Vercel's dashboard (README,
  "Hosting"), and no check of the repository reads them. `vercel link` writes `.vercel/` and `.env.local` (a token),
  which git ignores: never commit them, and never run `vercel deploy` from the checkout, which walks `reference/`.
  Vercel takes the Node.js release from `engines` in `package.json`, which names the major of `.node-version`
  (`node-version.test.ts`).
- There is one build. `pnpm build` is `blume build`, into `dist/`. It holds every page, variant and specimen the content
  has. `pnpm build:hosted` is the same build with a base address, moved to `.hosted-build/dist`: only a build with a
  base address writes a sitemap and the social cards. `pnpm test:e2e` (`pnpm build:e2e`) and `pnpm walk` make the builds they read.
- `blume.config.ts` loads the catalog when Blume loads the configuration: a wrong file fails every command at once,
  naming the file and the key, with its code from `ERRORS.md`. It leaves out the index pages that would list nothing
  (`content.exclude`, from `unpublishedIndexPages`).
- An entry's frontmatter names no variant. The order of an entry's variants is `position` in the variants' files.
- A file under `content/` or `variants/` is a file, never a link: a link would publish a file of the machine that
  builds the site (DW1001).
- A page's Markdown copy (`<page>.md`) comes from Blume. Each of the site's tags has a serializer in `blume.config.ts`
  (`agents.markdownComponents`) so that no copy carries a component tag. A serializer gets the page's frontmatter only,
  so the entry's copy finds the entry by its title, which the catalog keeps unique (DW1206).
- Entry search keywords are the words `deriveSearchKeywords` gets from `otherNames`, `kinds` (the kinds or values of the
  thing its sources name, shown under "Kinds" and never under "Also called": `DESIGN.md`, "The site's words"), `namesJa` (the names that Japanese
  pages write for the entry, each with the address of a page that holds it: DW3401 to DW3403), `describedAs` (two to
  twenty phrases) and `describedAsJa` (two to twenty). The build fails when `search.keywords` differ (DW1204);
  `pnpm keywords:fix` writes them with single quotes matching Prettier, so `pnpm format:check` stays clean. A Japanese name is
  never made up: the page at its `url` holds it, and the page's own title or text says it is the name of the thing. The
  name stands in the page's title, its first heading, its lead or the section its address's fragment names, on a page
  that is no redirect and no list of meanings (`pnpm names:check`, `lib/japanese-name-check.ts`, #513), and an entry with
  none names the pages searched and the reason in `lib/japanese-names-searched.json` (`lib/japanese-names.test.ts`, #502).
- The words of the site follow three rules (`DESIGN.md`, "The site's words"), which the catalog holds every page and
  variant file to: a title in sentence case (DW3101, `PROPER_NAMES` in `lib/writing-rules.ts` for a proper name), the
  straight marks `'` and `"` and never `’ “ ”` (DW3102, in the chrome's code too: `site-marks.test.ts`), and British
  spelling in the site's own sentences (DW3103; a name, a CSS name and a quoted term keep their source's spelling).
  `pnpm writing:fix` writes the fix of all three.
- After changing a specimen, run `pnpm specimens:record`, look at the stills and commit what it writes.
  `tests/site/lens.spec.ts` fails on any difference of the tree. `tests/site/stills.spec.ts` fails on a difference in
  what it compares: the computed styles, sizes and places of the specimen's elements, exactly, with the fingerprints
  in `tests/site/still-looks.json`, and the picture beyond a tolerance for letters. `specimen-files.test.ts` fails on a
  missing file.
- `tests/site/specimen-keyboard.spec.ts` Tabs through every specimen page in a laptop (1280x720) and a phone (390x844)
  window. Each real stop must change what the viewport shows when it takes the focus, lie inside the viewport, and show
  at its own centre, and a Tab must not scroll the page for a stop that lay in view already. No box round a stop may
  scroll with no `tabindex` of its own: Firefox stops on such a box before the controls in it (`DESIGN.md`, "A box of a
  specimen that scrolls is no Tab stop of its own"). A copy of a state held on
  by a class (`.is-focus`) is a picture, never a Tab stop: it is `inert`, as a bad example, such as a button with no
  ring, is a picture (`aria-hidden`, nothing focusable). A check box hidden with `.vh` fills its
  container (`.sp input.vh`), because a browser scrolls to the box and not to what draws it, and `SpecimenDocument.astro`
  gives every scroller a `scroll-padding` of 64px so that a browser reveals a focused control whole. The 64px holds in
  every engine: no engine has a larger band of its own since #433 took out the one Firefox had (a band of 240px made
  Chromium and WebKit scroll the page on a Tab for a stop in view). Two specimens with a stop taller than a
  laptop's window (a table's region, a phone's screen) set `html { scroll-padding-block: 64px }` in their own style, the
  same 64px (`DESIGN.md`, "Specimens"). `AppScreen`'s `main` is
  `tabIndex={-1}`: Firefox makes a scrolling box a Tab stop of its own, which a positioned child of a specimen lies over
  (the stop shows nothing and is covered), and every control inside the area takes the focus and scrolls into view.
- The rules of the specimens (`DESIGN.md`, "Specimens: feedback, motion and states") each have a test.
  `specimen-rules.test.ts` reads every static specimen and every specimen source: `:hover` under `(hover: hover)`, a
  held-on `.is-focus` copy that is `inert`, no layout property animated unless the specimen says it is its subject
  (`data-layout-motion`). `tests/site/specimen-feedback.spec.ts` moves a mouse over every control of every specimen page
  and compares the pictures at rest, hovered and pressed; `tests/site/specimen-controls.spec.ts` measures an icon
  beside words. A new specimen that repeats one of these faults fails them: fix the specimen, never the test.
- The entry's first screen holds the stage, Used for and all of the checks (the one place a page says them: there is no
  Check section and no caption under the stage). The stage and the side column stand beside each other only where the
  frame (`.first-screen-frame`, a container) is 1156px wide, and the stage is never drawn under 0.85 of its window
  (`MIN_FRAME_SCALE`). The facts (other names, near entries) and the page's actions stand under the first screen, so
  that the stage starts at 560px or above on a 390 by 844 phone for every entry (`entry-layout.spec.ts`).
- The entry's first screen is rendered on the server for every variant at once. CSS shows the one that the `<html>`
  attribute `data-entry-variant` names. An inline head line sets it from `?variant=` before the first paint
  (`markVariantFromAddress`), and the stage's own store reads it. The other head line (`markPageMoves`) marks `<html>`
  with where a move inside the site stands: whether another page was asked for, and the path of the page on screen.
  Read the marks through `lib/page-moves.ts`; never follow the router from an island. Keep both head lines free of
  branches and comments (they are generated from those functions); each statement keeps its own line
  (`lib/head-line.ts`). A third line stands right after the first screen and has the first one select the address's tab.
  Back or Forward calls off a switch still on its way (`historyMovesSoFar` in `variant-address.ts`).
- An element that takes part in a view transition takes no press while it runs. Name only what has to be a picture
  (the content the reader leaves, "you are here", a shared title's words, the stage's view), and never a control; move
  the rest as itself (`live-switch.ts`). `tests/walk/press.spec.ts` looks at every control. A browser runs one view
  transition at a time: while another page is on its way the stage switches at once (`variant-switch.ts`,
  `isPageAsked`).

## Testing

- Unit tests: `pnpm test:unit`, Vitest with V8 coverage. Files are `*.test.ts` (or `*.test.tsx` in `features/` and
  `specimens/`) beside the code they test. DOM tests run in happy-dom (`// @vitest-environment happy-dom`). The run
  writes `coverage/coverage-final.json`, which `pnpm health` scores from: a component with branches needs a test, or
  its CRAP score fails `pnpm health`.
- A root guard test that parses the code of the project's files (`catalog-boundary.test.ts`, `astro-files.test.ts`)
  parses only the files whose text can hold what it looks for: `mayHold` of `text-words.ts` takes the rule's words, and
  the test shows with one wrong file of each kind that the words leave out none. The parser is the cost, several times
  higher under coverage, and the specimens are nearly all of the files: a test that parses every file takes longer with
  each entry batch and no test of the unit suite may take over 2 s in CI. Never answer a slow scan with a longer
  timeout. A file's tests read the content once (`catalogOnce`, as `lib/japanese-names.test.ts` does, or the memoized
  `loadCatalog` of `features/indexes/index-markdown.test.ts`): each call of `loadCatalog` outside a Blume command reads
  every file again. A scan of every file whose rules can find something in nearly all of them (`code-rules.test.ts`:
  the docstrings, the comments before the branches, the test rules) runs in a worker thread, `code-rules-worker.ts`,
  which measures no coverage: V8's coverage makes the TypeScript parser five times slower (6.4 s against 1.3 s for the
  2,200 files), and the rules (`code-rules.ts`) hold the proof, with one wrong file of each kind, that each is still
  found. Any other scan whose cost is the code of another package (TypeScript's parser, happy-dom's) or the rows of the
  stills runs in a worker thread through `lib/findings-without-coverage.ts` (`findingsWithoutCoverage` for one call,
  `startScanThread` at the top of a file whose thread must load a large package while the tests before it run): the
  scan is a module that Node loads as it is (`lib/browser-launch-scan.ts`, `lib/held-copies-scan.ts`,
  `lib/english-first-scan.ts`, `lib/check-box-buttons-scan.ts`, `features/indexes/area-cover-scan.ts`), that opens no
  file (the test reads the files and hands it their texts or bytes), and a proof beside its test calls it once through
  the worker and once in the test's own thread, which covers its lines (#567, #649). What two tests of a file read, the
  file reads once (`staticSpecimensOnce` of `specimen-rules.test.ts`, `tableOnce` of `meaning-budget.test.ts`).
- End-to-end tests: `pnpm test:e2e` makes the hosted build and the build (`pnpm build:e2e`), then runs Playwright
  (`pnpm test:e2e:built`) in five projects, all of them in parallel (`fullyParallel`): `chromium` (Desktop Chrome),
  `firefox` (Desktop Firefox), `webkit` (Desktop Safari), `iphone` (iPhone 15) and `ipad` (iPad Pro 11)
  (`playwright.config.ts`, specs in `tests/site/`). One project: `pnpm test:e2e:built --project=firefox` (after the
  builds). CI (`.github/workflows/e2e.yml`: Chromium alone on every pull request to `main` and every merge group, never on a push (#728), all five
  projects on a daily schedule and on demand, each kind of run in a concurrency group of its own) makes the builds once
  in a `build` job (named `E2E build`), then runs each project as a matrix of jobs (`fail-fast: false`, one blob report
  for each): the shard reporter (`tests/site/shard-reporter.ts`) deals the project's tests out to its jobs one by one
  (`E2E_SHARD=3/13`), and a slower build asks for more jobs of a project (raise its `total`, add its jobs), never for a
  longer limit (the 18 minutes of a job's tests, a limit of their own step after the browser's install, which has 10 of
  its own, Walk's three browsers 30: #717). The Chromium project runs in 48 jobs (#861: in 36 the slowest took 17.1
  of its 18 minutes; #1082: in 40 the slowest of five daily runs took 13.6, past two thirds of the 18), which start
  beside a pull request's 26 other jobs, 74 against the 60 the account runs at once (GitHub Team since 2026-12-10; 20
  under GitHub Free), so 14 wait at most for the quick checks to end. Each job runs
  2 workers on the runner's 4 cores (`E2E_WORKERS: '2'`, which `workers` of `playwright.config.ts` reads; 4 workers
  failed six tests on their own time limits and wall-clock windows and 3 failed one, #637), and
  installs Chromium's headless shell alone (`playwright install --only-shell`): a test never names a `channel` or runs
  headed, which would need the full browser (`ci-workflows.test.ts`). The other four projects take 2 workers, half the
  cores, in 43 (Firefox), 57 (WebKit), 38 (iPhone) and 30 (iPad) jobs, so that each project's slowest test step stays
  under two thirds of its 18 minutes (#624, #1082). Each job that installs a browser with its system libraries (E2E, Walk,
  Page QA) first moves every apt list but Ubuntu's own (`ubuntu.sources`) out of apt's reach: `--with-deps`
  updates every list of the image, and a 403 from packages.microsoft.com, which no library comes from, failed two
  installs on 2026-12-11; a failed install is tried again whole, update included, up to three times, since in another
  job the update fetched no list of Ubuntu's archive and ended without an error (#750). A try whose download crawls never
  fails, so each try but the last stops at 150 s, and `sudo pkill -x apt-get` stops the `apt-get` that Playwright started
  with `sudo`: the try's `timeout` cannot reach it, as the runner's user or as root, since no process group holds the
  whole try, and in a diag run it went on holding dpkg's lock through the next two tries. apt gives up on a download that
  sends nothing for 15 s and goes to the next mirror, and after the pause that follows a stopped try, dpkg sets up what
  the try left unpacked (#1005). That premise, that a second try on the same runner goes faster, was false: on the ten
  runners that ran into the limit on 2026-12-14 and 2026-12-15 Ubuntu's archive sent its packages at 55 to 340 kB/s
  through every try, while its lists came at 7 to 11 MB/s and GitHub's cache at 42 to 65 MB/s. So each such job restores
  from GitHub's cache the packages that the daily run of E2E kept for each browser it installs (`~/browser-packages`, key
  `browser-packages-ubuntu-24.04-<browser>-`, the newest entry) and puts them into apt's own cache before the first try:
  apt still chooses each version from the archive's lists and takes that version's file from there when its size is
  the list's (the archive never issues a second file under a version), so the cache changes where the bytes come from
  and never which package apt installs; a restore whose segment is not done within a minute is a miss. One job of each browser in a run of the schedule or by hand
  keeps them again when they changed, named by their files; no pull request or merge group writes the cache (#1050). A
  `parallel` group starts its one step that uses an action last: the runner writes the
  event's file (`GITHUB_EVENT_PATH`) anew as each step starts, and an install that started beside the download emptied
  it while the download's action read it (#751). `ci-workflows.test.ts` holds both. README, "How the run is split", holds
  the measurement (issue #621). A `report` job merges the blobs of each project into an HTML report of its own, one
  merge after another, each in a process of its own (the folders of the artifact `playwright-report`): one merge of a
  whole run of the five projects held every step of its 50,024 tests at once, each with the lines of its code that the
  HTML reporter writes beside it: its heap reached 4,239 MB against Node's default limit of 4,288 MB on the runner and
  it ended out of memory, where Chromium's merge alone peaks at 1,253 MB (#1127). The report job
  fails the run when the build or a job failed or was called off: it is the check `Report` that the branch rule of
  `main` requires for the whole workflow. The scripts clear `SITE_URL` and `VERCEL` for every build the tests
  read, which would otherwise give the files a host's addresses (`package-scripts.test.ts`). The build is served by
  `blume preview` on 127.0.0.1:8821: the suite adds `--host 127.0.0.1 --port 8821` to `pnpm preview`; run by hand, it
  serves at http://localhost:4321, which answers on `localhost` and not on `127.0.0.1`. Nothing else may hold the port
  when the tests start: Playwright starts its own server. On a Mac its listen queue holds 128 connections
  (`kern.ipc.somaxconn`), and macOS resets each connection past it (`connect ECONNRESET`): a test that asks the server
  for many files asks through the page (`fetch`), whose browser holds at most six connections to the server, never
  through Playwright's request context side by side, which opens a connection for each request in flight (`answersTo`
  of `links.spec.ts`: 16 workers asking 16 paths each failed 151 parts of the sweep, #904). The recording uses port
  8823 and the walker port 8824. Before acting on an island, wait for it to hydrate (the stage's `data-phase`, or an
  `astro-island` without `ssr`).
  An `astro-island` without `ssr` says only that React has the work (`@astrojs/react` hydrates in `startTransition`),
  not that it has rendered or run an effect: a test that reads what an island does to the page's own HTML waits for
  that island's own mark (the Variants index takes its head line's marks off `<html>` in the moment it shows its list,
  `islandShowsItsList` of `tests/site/variants-show-more.ts`; #710, #720). A test asks the search dialog a question
  once the dialog has built its index, by the page's own mark (`searchIsBuilt` of `tests/site/search-index.ts`), the
  test's limit its only bound: sixteen Firefox browsers built it in 3.3 to 4.8 s each on the release Mac, and the
  answer missed a read's 5 s (#1110). A local run gives three quarters of the cores to workers (`workers` of
  `playwright.config.ts`, 12 on the release Mac): every core stretched the heaviest tests of the five projects past
  their own limits (#1110).
- The walker: `pnpm walk` (`playwright.walk.config.ts`, specs in `tests/walk/`) follows a seeded sample of what a reader
  can do (thirteen actions: tabs, skip links, Back, Forward, links, entering and leaving a specimen) in
  Chromium, Firefox and WebKit, without motion and with it. After every action it compares the page with a model, once
  nothing has moved for `SETTLED_MS`. `pnpm walk:all` takes every sequence of three (`WALK_ALL=1`; over an hour).
  `WALK_PORT` walks another commit's server on this machine; the two scripts clear it.
  - A new action or a new promise of the stage belongs in its model, and whatever the walker waits for is also a rule it
    checks.
  - `cross.spec.ts` takes seeded bursts of the same actions without waiting (`walk-burst.ts`) and judges the page once it
    rests, by rules that need no model: the page, its stage, its Used for and its history entry agree with its
    address, and a page whose address has no stage holds no part of one (`addressViolations`, `STAGE_PARTS`).
  - The walker counts a key only as the browser delivers it (`walk-page.ts`, `walkKeyNoted`).
  - The walker reads a variant's file with `Connection: close` (`READ_ONCE` of `walk-page.ts`): Playwright keeps an idle
    connection for ever, `blume preview` closes it after 6 s, and the read of `cross.spec.ts`'s next burst met
    `read ECONNRESET` when it came as the server closed it (#569).
  - `rules.spec.ts` builds pages that are wrong in one way each and expects the walker to report them.
    `stillness.spec.ts` holds the walker's own waits. `press.spec.ts` and `moves.spec.ts` hold what must be true in the
    three engines and is no walk.
- The walker names an element by its tag and its whole class list (`button.stage-tab.pill`), and
  `tests/site/stage.spec.ts` reads the class list of what has the focus: a class added to a control, or taken from
  one, changes the names those tests expect (`tests/walk/rules.spec.ts`, `tests/walk/stillness.spec.ts`).
- No test runs an accessibility audit (#799): the purpose needs none, so axe left the suite with what stood for it
  alone (its helper, its Firefox script, the patch that named Base UI's focus guards). The suite checks what a visitor
  with a mouse, a finger or a keyboard sees and feels (the keyboard walk, the focus mark, the touch targets, the
  overflow, the stills), and the markup keeps the ARIA attributes it has.
- Touch targets: `tests/site/touch.spec.ts` asks the browser where a finger lands (`tests/site/hit-area.ts`, with
  `document.elementFromPoint` over a lattice) for every link and control of every built page, the specimens' pages too,
  on a phone (390 px) and on a tablet (768 and 1024 px), and wants 44 by 44 px. A stretched `::after` counts, an element
  over a target takes its part away, and a target that no finger can press (disabled, inert, `pointer-events: none`,
  off the screen) is left out. A control under 44px either way gets its hit area made (`min-width`, a stretched
  `::after`), never an exemption; its proof tests build one page wrong in one way each.
  A target is shown enough by some 165 hit tests (a window of 11 by 11 cells and its edges at the pixel), and a hit test
  costs what the page's positioned boxes cost: 113 µs on the Components index (196 stretched rows) against 13 µs on an
  entry in Chromium, 179 against 29 µs in WebKit (#644). So the sweep deals the build's pages out to its parts one by
  one (`pagesDealtOut`), as the shard reporter deals tests to jobs, and a part never holds ten pages of the costliest
  kind; and a target that its own scroll area places (a row of the page tree) is measured with the page left where it
  is, since WebKit pays a style and layout pass for each scroll of the page. A page whose targets cost more than a
  test's time is measured in parts of its targets, each a test of its own, the targets dealt out to the parts one by one
  in the page's order (`part` of `measureHitAreas`), the one way both sweeps cut a page (`PARTS_OF_PAGE` of each,
  #1083): the mouse's sweep (`tests/site/pointer-targets.spec.ts`) cuts the Components index into six parts, whose 418
  targets took 61,940 hit tests at about 200 µs in WebKit 27.2, 13.5 s on the release Mac (10.9 s in the WebKit of
  Playwright 1.65.2) and 17 to 35 s on a runner, against the test's 30 s (#928); the finger's sweep cuts the A to Z
  index and the Components index into six each, out of its parts of ten pages (#1061). A proof in `touch.spec.ts` builds
  a page cut into four parts and wants each of its 62 targets once.
- Phone overflow: `tests/site/phone-overflow.spec.ts` opens every built page, the specimens' pages too, as a phone (390
  px, `isMobile`, `hasTouch`) and fails on any page wider than its window, naming the element that reaches furthest. A
  desktop window of that width has a fine pointer and hides what a coarse one shows (a link made a 44px target is a flex
  box, which does not break a long word), so a width is never judged in a desktop window alone. The same spec puts a word
  of 90 characters into each kind of text and eight long tabs into the stage's row, and builds pages that are wrong in
  one way each to prove the measure. Page QA opens its 390px width the same way, and its
  768px width both ways, a tablet's touch window and a narrow desktop window with a mouse (`contextOptionsOf`).
- The rules of every page at 1280 px (no retired label, the dark scheme, the floor of type, the same page tree, the
  focus mark and the others) are one table, `RULES_OF_EVERY_PAGE` of `tests/site/site-rules.spec.ts`, and one sweep
  for each part of the build's pages opens a page once for each load its rules read (under a dark system, as it
  arrives for the rules that only read it, under reduced motion): a rule
  that opened every page again for itself made the file 14.9 % of the Chromium project's test time (#623). A failure
  names each rule and its pages. A new rule of every page is a row of the table
  and a page of `WRONG_PAGES` built wrong for it alone, never a sweep of its own.
- A test of `tests/site/` that starts a browser by name (`chromium.launch(...)` for a touch screen's Blink settings) carries
  `{ tag: '@chromium' }`, because each project's job installs its own browser alone and the test would fail in the other four
  (`Executable doesn't exist`); no tag keeps a test to Firefox or WebKit by name, so a test never launches those: one that
  needs Firefox's preferences starts the project's own browser (`playwright[browserName].launch(...)`) under `@firefox`. A new
  tag also goes into the list of `ci-workflows.test.ts`, and `browser-launch-tags.test.ts` fails on a test that lacks it.
- A test of a move reads the move's own timeline, never the frames a machine drew, and never waits on the wall's clock for
  a moment of a timer or a fade: a runner stalls for a second around an action, and a state that lasts 500 ms falls
  between two frames. `tests/site/transition-film.ts` holds each CSS transition at its first frame and reads it at every
  40 ms (`isClockHeld` where the test holds the page's clock); a test of a timer holds the clock and turns it a tick at a
  time (`holdThePageClock`, `turnThePageClock` and `walkThePageClock` of `tests/site/page-clock.ts`). A spec of
  `tests/site/` or `tests/walk/` moves or holds a page's clock through those helpers alone (`page-clock-holds.test.ts`
  fails on a `pauseAt`, `runFor`, `fastForward`, `setFixedTime`, `setSystemTime` or `resume` of its own). Each first lets
  the page answer the test's last action, a round trip on a `MessageChannel`, which no held clock stops: React writes a
  pointer's move, a hover and a timer's step in a task of its scheduler and arms the next timer in an effect of a later
  task, and a turn made as soon as the step showed reached nothing (#1052, the reconnect overlay in WebKit), as a
  fast-forward made right after the pointer left a message did (#1061). A run to an end that the page's own timers
  chain (an upgrade's log, a creeping bar) is one walk, never a loop of short turns: a walk's own timer beats every
  millisecond of the page's clock, so the chain runs on in one call; 150 turns paid a trip and a call each, some 200 ms
  on an iPhone's engine on a runner, and ran out of the test's 30 s (#1061). A hold waits behind a long task the page runs, while
  the page's clock runs on, so a test holds where none is under way (the search dialog's tests hold once the index is
  built, `meaningIsAsked`). The hold pauses a second past a time the page's own clock gives,
  never one of the test's process, and before the time the test reads begins, since the second's jump fires the timers
  due in it; `pauseAt` refuses a time in the page clock's past, and its call took 55 ms on a loaded runner, past the 50 ms
  that a time of the test's process gave it (#1051). A press that must fall in a run that is going holds the run part
  way in the task of its first press; `tests/site/animation-end.ts` judges an animation by its own timing. A test of the layout for a mouse
  (a tooltip that a hover brings) carries `@desktop`, and what a touch screen must hold stays in a test of its own.
  The film's look also gives the drawn box's edges, the background colour and the length of the transition on each
  element (a slide by `translate`, as the meter's fill makes: a sampler of the iPad's frames saw one frame of its 200 ms
  and called it a jump, #913).
- A proof in one project says nothing of another. A pull request runs the Chromium project alone, so a change to a spec
  or a helper of `tests/site/` runs on runners, through a `diag/` branch, in every project its tests belong to before it
  merges, as often as its claim needs: #1053's turn was proved once in WebKit and ran two walks out of their 30 s in the
  iPhone project, whose engine draws a phone's page at three device pixels to one, the slowest for a page that draws as
  it goes (#1061). The daily run is some 47,000 tests in 216 jobs with no retry, so a class of fault that fails one test
  in twenty thousand shows twice a run under new names: a fix holds a class (a test near its limit, a clock moved before
  the page answered), never the names one run gave.
- A test stays under two thirds of its own limit in every project's longest run: the five daily runs of 2026-12-13 to
  2026-12-16 held 15 tests nearer, of which 12 were cut into parts (a width, a bar, a share of a walk or of a sweep to a
  test), the data table's pager walk was cut before (#1052), and the two walks of a clock became a call each; none was
  given a longer limit, and a diag run of the cut specs in every project found none nearer (#1061). A share of a walk
  walks to its first step by the same keys and reads only its own steps (`ringCutsOf`), so that each stop it reads is
  brought into view by a Tab, as a reader's is: its proof holds the shares' cuts equal to the whole walk's in a box that
  scrolls. A sweep deals its heaviest pages first, so that no part holds two of them (`specimen-presses.spec.ts`: the
  pages with the most controls in their recorded trees). A test whose body is one synchronous scan never lets its limit
  fire, so its time is read from the report: the scan of the two builds took 54 to 66 s against its 30 s and passed,
  and runs in eight parts.
- What a loaded runner does to a test's own actions (#622, #637): a press aimed at a part that is still growing in waits
  for its own animations to end (`settled` of `menu-bar-extra.spec.ts`), since Playwright's stable box passes on a runner
  that stalls and the press lands beside the part; a drag is judged by where it is let go, never by its speed, since its
  moves come as fast as the runner sends them (a sheet let go nearer its half height rightly stays there); a file picker
  is held from before the page loads by one listener for the whole test (`holdFilePickers` of `tests/site/file-pickers.ts`;
  `file-picker-holds.test.ts` fails on a spec that asks for a picker any other way), since Playwright turns its hold on
  with a message it does not wait for and a key pressed at once can reach the browser first; a test that only asks whether each target is enough measures with
  `stopWhenEnough`; and a sweep that runs near the test's limit of 30 s is cut into parts, each a test of its own
  (`header-clearance.spec.ts`; the data table's pager walk, one test for each width, whose three widths took 29.9 s of
  30 on an iPhone's engine with no call over 1.1 s, #1052).
- What a loaded runner does to a read of a state that does not last (#716): a state the page leaves on a timer (Blume's
  "Copied!", a loop's phase) is read in the task that brings it, where its fades end (each fade's last keyframe: WebKit
  draws an icon back where it started when another transition is finished), or on a clock held from before the page
  opens (`page.clock.install` and `holdThePageClock` before `goto`: a specimen then shows only once the clock is turned past
  React's Suspense reveal, 304 ms, `found-overlays.spec.ts`, turned until it shows and never a number of turns, since the
  island's code comes on the wall's time: sixty turns ran in a third of a second on a loaded Mac before the take-over's
  island had run, #1069); a sampler of frames also reads at each change of the
  markup, which no stall skips, and proves its reach by the states it saw, never by a count of frames (the walk's press
  watch by the words of the controls its first counted look found and a look after the last picture, `press.spec.ts`:
  a sum of over 50 looks read 28, one look of the area index's 28 controls, on a loaded runner, #749); a recorder of
  animations notes each CSS animation by its `animationstart` too, which the engine sends for one that starts and ends
  between two frames (`startRecordingAnimations` of `motion.spec.ts`, #912); a transition is
  noted by asking for the animations when the change that starts it is made, never by waiting a time for
  `transitionrun`; and a key to a menu waits for the focus that the menu moves at its next frame (Base UI's
  `enqueueFocus`). A key that closes a popover waits for the popover's `toggle` event, in which a specimen's document
  answers the close (`returnFocusFromPopovers` scrolls the button that keeps the focus into the window): Chromium fired
  that event after the test had scrolled the next button into place, and the answer undid the scroll (#802,
  `closeWithEscape` of `static-popovers.spec.ts`). A read that follows a change of the window waits for the page's
  answer to it, its ResizeObservers and the task each of them queued (`waitForWindowAnswer` of
  `specimen-scroll-cues.spec.ts`): Base UI's drawer measures the window by a ResizeObserver, and a read made at once found
  the bottom sheet at the height of the window before (#852). A read that changes the page to read it puts it back with
  no transition started: the fit read opens each folded section with the folds held still (`holdFoldsStill` of
  `specimen-fit.ts`), since the fold of `::details-content` is no animation that `getAnimations()` lists, and a section
  put back opening over 200ms was read cut by the next read (#854). A state that a timer of the page ends (a copy's
  400 ms, a load's 900 ms, a clock's second) is read on a clock held from before the action that arms the timer and
  turned past it, never after frames or time of the wall's clock, since an expect that retries polls every 500 ms after
  its first checks and no scan finds such a read (one found 5 of 55, #1081): a gap a test is named for is turned between
  its actions (keys 50 ms apart, `advanced-search.spec.ts`), and a wait for the browser's own frames under the held
  clock, which fakes `requestAnimationFrame`, waits on an animation of the document's timeline (`topInTheWindow` of
  `five-ways-to-wait-presses.spec.ts`).
- A sampler of a move starts once the move before it has ended, its starting style gone and its transitions settled
  (`waitForMenuToHaveEntered` of `accordion-meter-menu-bar.spec.ts`): Base UI takes a popup's starting style off a frame
  after it comes and React writes that a task later, so a loaded runner began a menu's opening fade as late as the
  sampler's first frame, which read the menu at opacity 0 and failed the test of the switch after it (#745). A budget of
  a page's work is a count of what the page holds (`page-change-work.spec.ts`: the page tree's animations against the
  covers it draws), never a time of the runner's processor, nor a time in units of another time: `main` read 70.2 to
  164.8 parses of its markup across GitHub's runners, and the faulty build 142.6 to 252.9 (#752).
- What a loaded runner does to a read after a move (#881, #887, #913, #1053): React writes a pointer's move (a continuous
  event, `pointermove`, `pointerenter`, a wheel, an event a spec dispatches) in a task of its scheduler after the move's
  event (a press, in the event itself), so a read after a move waits for the page's answer: with an `expect` that
  retries where the test knows the value (`editing-specimens.spec.ts`, the colour picker; `found-colour-misc.spec.ts`,
  the keepsake card, which read the lean of a finger's first touch in WebKit), or with `pageHasAnswered` of
  `tests/site/page-clock.ts` before one read where the value is kept to compare (a picture, a colour at rest and under
  the pointer), which covers React's task and the one after it and no frame or timer. `pointer-move-reads.test.ts`
  fails on a read right after a move with neither (#1081): it reads statements, so a call over several lines, a comment
  or a `waitForTimeout()` between hides nothing, and a call of a function of the spec that may end on a move counts as
  the move (the node graph's `dragLine`, #1053), on every path the code can take (a `break`, a `continue`, a throw into
  a `catch`, a wait that `&&` or `?:` may skip, the reads of a `Promise.all` together). A CSS transition is read on its own `CSSTransition` in the task that
  starts it, never by counting the frames after it (`page-tree.spec.ts`, the chevron: twenty frames drew none of its
  150 ms); and a test that leaves the Variants index by a tile opens a short list (`SHORT_LIST` of
  `variants-index.spec.ts`): Firefox's work to leave the page grows with the tiles it shows (its Reader View check, the
  view transition's picture of the content, the swap), and leaving all 635 outlasted a read's 5 s.
- What a loaded runner does to a read after a press, a way in or a play (#1004): a button with no element of its own
  inside gives as a whole under a press (`scale` of `theme.css`, "The press") and eases back over `--dur-hint` once let
  go, so a read of where controls stand waits for their own CSS transitions to end (`buttonTopsOf` of
  `exhibitions.spec.ts`: Liquid Glass's All on read at a scale of 0.97 to 0.99, 0.2 to 0.6 px below its place, in 11 of
  30 runs at 390 px as an iPhone on Linux); the stage lets a reader into its frame a task after `data-entered`, when the
  specimen's root loses `inert` (`connectSpecimenFrame` of `specimens/frame-bridge.ts`), so a read inside the frame
  waits for that (`stage.spec.ts`: Heading structure's two summaries took no focus, the root still inert in the failed
  run's trace); and a played time is waited for on the animation's own clock, a frame at a time
  (`waitUntilPlayedPast` of `motion-static-specimens.spec.ts`), never on the wall's: 921 ms of the wall after Drop had
  played 773 ms of Bounce in WebKit.
- A test that reads where the parts of a page stand, top to bottom, reads them once the page's arrival has ended
  (`waitForArrivalToEnd` of `tests/site/arrival-settled.ts`): each block rises 28 px over the first second after a load,
  and WebKit on Linux moved the pager by up to 1.2 px within one `page.evaluate`, so that a read right after the load
  left the pager's own rule out (#715, `page-foot.spec.ts`).
- A test that takes a picture of a specimen's part after pressing one of its choices lets neither a press nor the
  screenshot scroll the page: before the first press it scrolls the part into view by the nearest way, in the page
  (`scrollIntoView({ block: 'nearest' })`). For three frames a press puts back every scroll that no reader made
  (`specimens/label-presses.ts`), and an element's screenshot scrolls by script: in Chromium the aurora stage at 390 px
  lost its last 21 px to the window's foot, black in one picture of two whenever the other's scroll came after the three
  frames (#837, `palette-banding-specimens.spec.ts`). Playwright's `scrollIntoViewIfNeeded` is no such step: Firefox
  centres the part, and the next press scrolls the page back.
- A read of a line one CSS px thick from a picture takes the screen's own pixels (`scale: 'device'`) and divides a row
  by `devicePixelRatio`, never a picture at CSS scale, which is resampled: on the iPad, at a pixel ratio of 2, Linux
  WebKit drew the aspect-ratio box's dashed line, which stands between two CSS rows, into both at a quarter of its
  colour, and the read found no line (#870, `rowsOfAPinkLineIn` of `specimens-say-and-show.spec.ts`).
- WebKit on a Mac, where `pnpm verify` runs whole (#508), takes the keyboard and the mouse as Safari does, and WebKit on
  Linux, where CI runs, does not (#905, #907). Tab alone skips buttons and links, so a test moves by the reader's key,
  `pressTab` of `tests/site/tab-key.ts` (Option+Tab in WebKit). A click on a button with no `tabindex` focuses the
  nearest box around it that takes the focus (a specimen's `main`), and a button with one, a tab of the stage, takes it,
  so a test of a hand-over that the pressed control's focus starts presses the control with a key where it holds the
  focus in every engine (the resource list's Undo). An arrow scrolls the page while it is down, so a test holds it until
  the page moves (`keyboard.down`, then `up`): a press let go at once, as Playwright's `press` is, can scroll nothing,
  and two of them after a switch of the stage scrolled nothing in 2 runs of 10. WebKit on Linux draws no grip on a
  text box's corner and grows none under a drag of it, its own bare `<textarea>` neither, from 1 to 24 px in from the
  corner, where WebKit on a Mac grows both (#1003). So a test of a text box's grip holds the box's growth under a drag
  to what the same drag does to the browser's own text box (the whole drag in Chromium and Firefox), and its maximum to a
  size past any drag, written where a drag writes it (the box's `width` and `height` in its `style`, in each engine):
  `resize-handle.spec.ts`.
- Use `test`, never `it`. Name each test by observable behaviour. Arrange, Act, Assert, with those three comments.
  Hard-code expected values. Prefer descriptive, repeated setup over shared helpers. Use `toBeVisible()` for what is
  on screen.
- `pnpm verify` runs every check in order; run it before handing work over.
- To prove a change in the real site, follow the project skill `verify` (`.claude/skills/verify/SKILL.md`, its map in
  `features/`): `verify.sh` builds, serves `dist/` on a port of 8830 to 8899, runs a journey (`tests/verify/journeys/`,
  or one of your own in the worktree's ignored `.claude/verify/journeys/`) and keeps the evidence in
  `~/.local/state/design-world-verify/evidence/`.

## Code rules

- English for code, comments and documents. TypeScript strict, no `any`, no type assertion unless unavoidable.
- Every exported function, class and component has a docstring saying why it exists, when it runs and what calls it,
  with `@param`, `@returns`, `@throws` and `@example` where they apply. Refer to workspace symbols as `{@link Symbol}`.
- A one-line comment at each branch, loop and non-obvious line.
- No logic in `.astro` files: script logic goes into a `.ts` module with unit tests (fallow scores inline scripts as
  risky, and Vitest cannot read `.astro` files). A component's frontmatter calls a view function and lays out what
  it returns.
- A check that serves the purpose is never weakened, silenced or skipped (fallow at its defaults, no baseline, no
  suppression, no skipped test). A check that does not serve the purpose is removed whole, in a pull request whose
  issue names the purpose as the reason.
- Never weaken a check: no fallow baseline, no suppression or disabling comments, no skipped tests, no lowered
  thresholds. Fix the code, or the configuration where it misdescribes the project.
- Before writing a helper, check that Blume or the project does not already have it. Code lives with what uses it.
- The word is "Used for".
