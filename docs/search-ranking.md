# The search: how it ranks, and what was tried

The record of each change of the site's search: what was measured, what was kept, and what was tried and left out. Read
it before you change the ranking, so that no lever is tried twice. `README.md` ("The search proof") says how the proof
runs, and `docs/blume-patches.md` lists the other changes of the patch that holds the search.

## How the search ranks, and rounds 3 to 6

The same patch holds a second change, to Blume's search (`src/search/orama-index.ts`): Japanese keywords were not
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
(`foldSpelling`, the pairs of `lib/writing-rules.ts`, which `scripts/patches/blume-search-patch.test.ts` holds together), on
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
`lib/blume-search.test.ts` and `scripts/patches/blume-search-patch.test.ts` fail without it.

## Round 7

Round 7 (2026-12-06, issues #204 and #304) adds a meaning layer beside the words: a static table of word vectors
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
`lib/blume-search.test.ts`, `scripts/patches/blume-search-patch.test.ts` and `tests/site/search-meaning.spec.ts` fail without it.

## Round 8

Round 8 (2026-12-06, issue #361) kept nothing, and says why. The read questions (1,774 once the proof's near repeats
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

## Round 9

Round 9 (2026-12-07, issue #361) kept nothing either: neither of the two levers that round 8 left reached the bar of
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

## Round 10

Round 10 (2026-12-07, issue #361) kept nothing, and stopped at its pilot. The lever was phrases added evenly to every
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

## Round 11

Round 11 (2026-12-07, issue #407) kept nothing. Round 8's split and bar held, and on `main` of that day the base was A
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

## Round 12

Round 12 (2026-12-07, issue #410) kept round 11's reranker for English questions. The one candidate was written down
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

## Round 13

Round 13 (2026-12-08, issue #417) gave a question that holds a Japanese character a reranker of its own. Round 7's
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

## Round 14

Round 14 (2026-12-09, issues #413, #353, #196):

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

## Round 15

Round 15 (2026-12-11, issues #506 and #532) measured three changes of the ranking on round 8's two halves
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
  the suggestion made anew; `lib/blume-search.test.ts` and `scripts/patches/blume-search-patch.test.ts` fail without it.

## Round 16

Round 16 (2026-12-12, issues #828 and #827) put the design systems' names into the search. An entry's Markdown copy,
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

## Round 17

Round 17 (2026-12-12, issue #842) gave a design system's name of an entry a tier of the names: a question that is,
whole, one of the names of the entry's part "In design systems" (`systemsPartOf` of `src/search/words.ts`, its lines
"Atlassian Design System: Flag", a line "no equivalent" naming nothing), folded as a title is, puts the entry at tier
1.5 of `rerankByCoverage`, below its title or Japanese name (3) and its "Also called" names (2), above a page whose
title holds the word (1). "Flag" had Toast 15th of 17 under pages that hold the verb. Judged by round 15's rule: the
system-name set went from 203 first and 223 in the first three of 239 (a page that is no entry first 2) to 230, 239
and 0 (of the 118 the entry did not go by already, 84 and 102 to 109 and 118); no question of A or B moved (A 798 of
851, English 390, Japanese 408; B 846 of 918, English 421, Japanese 425); the proof 173 of 180 with every rank as
`main` had it, the names 26 of 26, the pages 0 of 37 lowered, the prefixes 281 and 3, the held set 477 of 498. The
search file stayed byte for byte (2,656,743 bytes, 854,038 gzipped); the dialog's client grew by 199 bytes (26
gzipped). An upgrade of Blume needs it made anew; `lib/blume-search.test.ts` and `scripts/patches/blume-search-patch.test.ts`
fail without it.

## What a reader sees of a search

The same patch also changes what a reader sees of a search, and none of how it ranks (the little words, the plural
fold and the separator moved from `orama-index.ts` to `src/search/words.ts`, which the dialog's marks read too):
the dialog's `highlight` marks whole words the way the index matches them, its windows of text begin and end
between words, and a row's excerpt is cut from the one line of the page's text that holds the match, never across
the end of a part of the entry (`excerptFor`; `components/layout/search/types.ts`); `Search.astro` gets a `close` slot, a `miss` slot (shown in
place of the results, the query written into `data-blume-search-miss-query`) and `data-blume-search-hints` on the
key hints; the plain text of a page (`dist/cli/chunk-zfx9pmyc.js`) ends each block with a line break, which the
preview shows. The site fills the slots in `components/SiteHeader.astro` (`SearchClose.astro`,
`SearchMissPanel.astro`) and draws the dialog in `components/search-dialog.css` (`DESIGN.md`, "Search"). An upgrade
of Blume needs the additions made anew; `scripts/patches/blume-search-patch.test.ts`, `lib/blume-search.test.ts`,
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

## The question sets and the proof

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
the files listed above and `lib/search-questions.json`, the search proof's frozen questions (below), which nobody who tunes
the search or writes an entry's phrases ever opens. 75 questions that nearly repeated a proof question were taken out
of the sets on 2026-12-06 (#357): the first set is 223 English and 235 Japanese, the fresh set 181 and 181, the spent
set 197 and 201, the meaning set 208 and 215, the held set 178 and 183, the reviewers' group 50 and 58, so an entry no
longer has a question in each language in every set (the read sets are 1,775 questions, 1622 of them in the first three,
91.4 % as before).

The search proof (`README.md`, "The search proof"): `lib/search-questions.json` holds the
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
was set, the proof stood at 170 of 180, under the 171 needed. It has stood at 173 since round 15, which the committed
results hold: whoever tunes the search starts from that number and never reads the proof's questions. No development question may nearly repeat a
proof question (a run of four words or eight characters, or 0.6 of the shorter question's content words or
character pairs): `pnpm search:dev:prune` removes them from the development sets, never from the proof, and the
test fails on a pair. A script that runs the proof or its checks prints ids, ranks and pages, never a question's
words; whoever tunes the search never reads the proof's questions or writes one.
