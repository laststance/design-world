# The browser tests

How the Playwright suite (`tests/site/`) and the walker (`tests/walk/`) are built, and what made their tests fail on a
loaded machine. Read the section you need before you write or repair a browser test.

## The suite

End-to-end tests: `pnpm test:e2e` makes the hosted build and the build (`pnpm build:e2e`), then runs Playwright
(`pnpm test:e2e:built`) in five projects, one after another ("One report for each project"), the tests of each in
parallel (`fullyParallel`): `chromium` (Desktop Chrome), `firefox` (Desktop Firefox), `webkit` (Desktop Safari),
`iphone` (iPhone 15) and `ipad` (iPad Pro 11) (`playwright.config.ts`, specs in `tests/site/`). One project:
`pnpm test:e2e:built --project=firefox` (after the builds). No workflow runs the suite (#1159): it runs on a developer's
machine, by the specs a change touches, and whole in `pnpm verify`. `E2E_SHARD=3/13` still runs one share of a project's
tests, dealt out one by one by the shard reporter (`tests/site/shard-reporter.ts`), and `E2E_WORKERS` names a run's
number of workers (`playwright.config.ts`). A test never names a `channel` or runs headed, which would open a window on
the machine that runs it (`ci-workflows.test.ts`). Each job of CI that installs a browser with its system libraries
(Walk, Page QA) first moves every apt list but Ubuntu's own (`ubuntu.sources`) out of apt's reach: `--with-deps` updates
every list of the image, and a 403 from packages.microsoft.com, which no library comes from, failed two installs on
2026-12-11; a failed install is tried again whole, update included, up to three times, since in another job the update
fetched no list of Ubuntu's archive and ended without an error (#750). A try whose download crawls never fails, so each
try but the last stops at 150 s, and `sudo pkill -x apt-get` stops the `apt-get` that Playwright started with `sudo`:
the try's `timeout` cannot reach it, as the runner's user or as root, since no process group holds the whole try, and in
a diag run it went on holding dpkg's lock through the next two tries. apt gives up on a download that sends nothing for
15 s and goes to the next mirror, and after the pause that follows a stopped try, dpkg sets up what the try left
unpacked (#1005). That premise, that a second try on the same runner goes faster, was false: on the ten runners that ran
into the limit on 2026-12-14 and 2026-12-15 Ubuntu's archive sent its packages at 55 to 340 kB/s through every try,
while its lists came at 7 to 11 MB/s and GitHub's cache at 42 to 65 MB/s. So each such job restores from GitHub's cache
the packages that the E2E workflow's daily run kept, until it was removed, for each browser it installs
(`~/browser-packages`, key `browser-packages-ubuntu-24.04-<browser>-`, the newest entry) and puts them into apt's own
cache before the first try: apt still chooses each version from the archive's lists and takes that version's file from
there when its size is the list's (the archive never issues a second file under a version), so the cache changes where
the bytes come from and never which package apt installs; a restore whose segment is not done within a minute is a miss.
No run keeps them anew, so apt fetches from the archive each package that has a newer version (#1050, #1159). A
`parallel` group starts its one step that uses an action last: the runner writes the event's file (`GITHUB_EVENT_PATH`)
anew as each step starts, and an install that started beside the download emptied it while the download's action read it
(#751). `ci-workflows.test.ts` holds both. The scripts clear `SITE_URL` and `VERCEL` for every build the tests read,
which would otherwise give the files a host's addresses (`package-scripts.test.ts`). The build is served by
`blume preview` on 127.0.0.1:8821: the suite adds `--host 127.0.0.1 --port 8821` to `pnpm preview`; run by hand, it
serves at http://localhost:4321, which answers on `localhost` and not on `127.0.0.1`. Nothing else may hold the port
when the tests start: Playwright starts its own server. On a Mac its listen queue holds 128 connections
(`kern.ipc.somaxconn`), and macOS resets each connection past it (`connect ECONNRESET`): a test that asks the server for
many files asks through the page (`fetch`), whose browser holds at most six connections to the server, never through
Playwright's request context side by side, which opens a connection for each request in flight (`answersTo` of
`links.spec.ts`: 16 workers asking 16 paths each failed 151 parts of the sweep, #904). The recording uses port 8823 and
the walker port 8824. Before acting on an island, wait for it to hydrate (the stage's `data-phase`, or an `astro-island`
without `ssr`). An `astro-island` without `ssr` says only that React has the work (`@astrojs/react` hydrates in
`startTransition`), not that it has rendered or run an effect: a test that reads what an island does to the page's own
HTML waits for that island's own mark (the Variants index takes its head line's marks off `<html>` in the moment it
shows its list, `islandShowsItsList` of `tests/site/variants-show-more.ts`; #710, #720). A test asks the search dialog a
question once the dialog has built its index, by the page's own mark (`searchIsBuilt` of `tests/site/search-index.ts`),
the test's limit its only bound: sixteen Firefox browsers built it in 3.3 to 4.8 s each on the release Mac, and the
answer missed a read's 5 s (#1110). A local run gives three quarters of the cores to workers (`workers` of
`playwright.config.ts`, 12 on the release Mac): every core stretched the heaviest tests of the five projects past their
own limits (#1110).

## One report for each project

A whole run (`pnpm test:e2e:built` with no argument) is one run of Playwright for each project, one after another
(`lib/e2e-runs.ts`, `scripts/qa/run-e2e.ts`). Playwright holds every step of its tests until it writes its HTML report,
and one report of the five projects is past two limits, one behind the other (#1152): Node's default heap (4,288 MB), and
V8's longest string (536,870,888 characters), since the results of `specimen-keyboard.spec.ts` become one text. Such a
run ended red after every test had passed, and the walker and fallow after it in `pnpm verify` never ran.

Measured on 2027-01-01 with Playwright 1.66.1 and Node 24.24.0, from the 216 blob reports of CI's last whole run
(52943612171): merged together they end with exit 134, and with a heap of 16 GB with exit 1 (`Invalid string length`).
Merged by project, each ends with exit 0:

| Project    | Tests  | Longest text, characters | Heap of the merge | Heap of a live run, estimated |
| ---------- | ------ | ------------------------ | ----------------- | ----------------------------- |
| `chromium` | 13,282 | 111,623,316 (21 %)       | 1,494 MB          | 2,413 MB (56 %)               |
| `firefox`  | 10,434 | 111,563,856 (21 %)       | 1,289 MB          | 2,069 MB (48 %)               |
| `webkit`   | 10,432 | 111,090,544 (21 %)       | 1,285 MB          | 2,058 MB (48 %)               |
| `iphone`   | 8,216  | 111,107,178 (21 %)       | 815 MB            | 1,616 MB (38 %)               |
| `ipad`     | 8,216  | 111,096,567 (21 %)       | 817 MB            | 1,611 MB (38 %)               |

The heap is the most that is left after a full collection, and a share is of its limit. A live run holds more than a
merge. The last column is an estimate, not a measure: a live hundredth of the Chromium project (133 tests) started at
216 MB and grew by about 90 KB a test, and the column adds to that what the merge's report added. The whole run of
2027-01-02 stayed under it: the resident size of Playwright's own process, read once a minute, was 1,273 MB at the most
for `chromium`, 1,088 MB for `firefox`, 1,169 MB for `webkit`, 714 MB for `iphone` and 797 MB for `ipad`. Measure again
when Chromium passes 20,000 tests, where the estimate comes near 80 % of the heap.

A run with an argument (`--project=firefox`, a file, `-g`) is one run of Playwright, as it is asked. One project named
alone keeps the folders that a whole run gives it, so `--project=firefox --last-failed` takes the tests that failed there
again. To change a whole run, set `E2E_WORKERS` or `E2E_SHARD`.

## The walker

The walker: `pnpm walk` (`playwright.walk.config.ts`, specs in `tests/walk/`) follows a seeded sample of what a reader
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

## The walker names an element by its classes

The walker names an element by its tag and its whole class list (`button.stage-tab.pill`), and
`tests/site/stage.spec.ts` reads the class list of what has the focus: a class added to a control, or taken from
one, changes the names those tests expect (`tests/walk/rules.spec.ts`, `tests/walk/stillness.spec.ts`).

## No accessibility audit

No test runs an accessibility audit (#799): the purpose needs none, so axe left the suite with what stood for it
alone (its helper, its Firefox script, the patch that named Base UI's focus guards). The suite checks what a visitor
with a mouse, a finger or a keyboard sees and feels (the keyboard walk, the focus mark, the touch targets, the
overflow, the stills), and the markup keeps the ARIA attributes it has.

## Touch targets

Touch targets: `tests/site/touch.spec.ts` asks the browser where a finger lands (`tests/site/hit-area.ts`, with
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

## Phone overflow

Phone overflow: `tests/site/phone-overflow.spec.ts` opens every built page, the specimens' pages too, as a phone (390
px, `isMobile`, `hasTouch`) and fails on any page wider than its window, naming the element that reaches furthest. A
desktop window of that width has a fine pointer and hides what a coarse one shows (a link made a 44px target is a flex
box, which does not break a long word), so a width is never judged in a desktop window alone. The same spec puts a word
of 90 characters into each kind of text and eight long tabs into the stage's row, and builds pages that are wrong in
one way each to prove the measure. Page QA opens its 390px width the same way, and its
768px width both ways, a tablet's touch window and a narrow desktop window with a mouse (`contextOptionsOf`).

## The rules of every page

The rules of every page at 1280 px (no retired label, the dark scheme, the floor of type, the same page tree, the
focus mark and the others) are one table, `RULES_OF_EVERY_PAGE` of `tests/site/site-rules.spec.ts`, and one sweep
for each part of the build's pages opens a page once for each load its rules read (under a dark system, as it
arrives for the rules that only read it, under reduced motion): a rule
that opened every page again for itself made the file 14.9 % of the Chromium project's test time (#623). A failure
names each rule and its pages. A new rule of every page is a row of the table
and a page of `WRONG_PAGES` built wrong for it alone, never a sweep of its own.

## Tags for one browser

A test of `tests/site/` that starts a browser by name (`chromium.launch(...)` for a touch screen's Blink settings) carries
`{ tag: '@chromium' }`, because each project's job installs its own browser alone and the test would fail in the other four
(`Executable doesn't exist`); no tag keeps a test to Firefox or WebKit by name, so a test never launches those: one that
needs Firefox's preferences starts the project's own browser (`playwright[browserName].launch(...)`) under `@firefox`. A new
tag also goes into the list of `ci-workflows.test.ts`, and `browser-launch-tags.test.ts` fails on a test that lacks it.

## A move is read on its own timeline

A test of a move reads the move's own timeline, never the frames a machine drew, and never waits on the wall's clock for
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

## One project proves nothing of another

A proof in one project says nothing of another. No pull request runs the suite (#1159), so a change to a spec or a
helper of `tests/site/` runs on your machine in every project its tests belong to before it merges, as often as its
claim needs: #1053's turn was proved once in WebKit and ran two walks out of their 30 s in the iPhone project, whose
engine draws a phone's page at three device pixels to one, the slowest for a page that draws as it goes (#1061). A
whole run is some 47,000 tests with no retry, so a class of fault that fails one test in twenty thousand shows twice a
run under new names: a fix holds a class (a test near its limit, a clock moved before the page answered), never the
names one run gave.

## A test's time limit

A test stays under two thirds of its own limit in every project's longest run: the five daily runs of 2026-12-13 to
2026-12-16 held 15 tests nearer, of which 12 were cut into parts (a width, a bar, a share of a walk or of a sweep to a
test), the data table's pager walk was cut before (#1052), and the two walks of a clock became a call each; none was
given a longer limit, and a diag run of the cut specs in every project found none nearer (#1061). The whole run of
2027-01-02 on the release Mac held one test past its 30 s and five between 81 and 85 % of their limits, all in Chromium
(three sweeps of `frame-fit.spec.ts`, two of `shell.spec.ts`, one of `entry-decisions.spec.ts`), and each was cut (#1165). A share of a walk
walks to its first step by the same keys and reads only its own steps (`ringCutsOf`), so that each stop it reads is
brought into view by a Tab, as a reader's is: its proof holds the shares' cuts equal to the whole walk's in a box that
scrolls. A sweep deals its heaviest pages first, so that no part holds two of them (`specimen-presses.spec.ts`: the
pages with the most controls in their recorded trees). A test whose body is one synchronous scan never lets its limit
fire, so its time is read from the report: the scan of the two builds took 54 to 66 s against its 30 s and passed,
and runs in eight parts.

## A test's own actions on a loaded machine

What a loaded runner does to a test's own actions (#622, #637): a press aimed at a part that is still growing in waits
for its own animations to end (`settled` of `menu-bar-extra.spec.ts`), since Playwright's stable box passes on a runner
that stalls and the press lands beside the part; a drag is judged by where it is let go, never by its speed, since its
moves come as fast as the runner sends them (a sheet let go nearer its half height rightly stays there); a file picker
is held from before the page loads by one listener for the whole test (`holdFilePickers` of `tests/site/file-pickers.ts`;
`file-picker-holds.test.ts` fails on a spec that asks for a picker any other way), since Playwright turns its hold on
with a message it does not wait for and a key pressed at once can reach the browser first; a test that only asks whether each target is enough measures with
`stopWhenEnough`; and a sweep that runs near the test's limit of 30 s is cut into parts, each a test of its own
(`header-clearance.spec.ts`; the data table's pager walk, one test for each width, whose three widths took 29.9 s of
30 on an iPhone's engine with no call over 1.1 s, #1052).

## A state that does not last

What a loaded runner does to a read of a state that does not last (#716): a state the page leaves on a timer (Blume's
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

## Samplers and budgets

A sampler of a move starts once the move before it has ended, its starting style gone and its transitions settled
(`waitForMenuToHaveEntered` of `accordion-meter-menu-bar.spec.ts`): Base UI takes a popup's starting style off a frame
after it comes and React writes that a task later, so a loaded runner began a menu's opening fade as late as the
sampler's first frame, which read the menu at opacity 0 and failed the test of the switch after it (#745). A budget of
a page's work is a count of what the page holds (`page-change-work.spec.ts`: the page tree's animations against the
covers it draws), never a time of the runner's processor, nor a time in units of another time: `main` read 70.2 to
164.8 parses of its markup across GitHub's runners, and the faulty build 142.6 to 252.9 (#752).

## A read after a move

What a loaded runner does to a read after a move (#881, #887, #913, #1053): React writes a pointer's move (a continuous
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

## A read after a press, a way in or a play

What a loaded runner does to a read after a press, a way in or a play (#1004): a button with no element of its own
inside gives as a whole under a press (`scale` of `theme.css`, "The press") and eases back over `--dur-hint` once let
go, so a read of where controls stand waits for their own CSS transitions to end (`buttonTopsOf` of
`exhibitions.spec.ts`: Liquid Glass's All on read at a scale of 0.97 to 0.99, 0.2 to 0.6 px below its place, in 11 of
30 runs at 390 px as an iPhone on Linux); the stage lets a reader into its frame a task after `data-entered`, when the
specimen's root loses `inert` (`connectSpecimenFrame` of `specimens/frame-bridge.ts`), so a read inside the frame
waits for that (`stage.spec.ts`: Heading structure's two summaries took no focus, the root still inert in the failed
run's trace); and a played time is waited for on the animation's own clock, a frame at a time
(`waitUntilPlayedPast` of `motion-static-specimens.spec.ts`), never on the wall's: 921 ms of the wall after Drop had
played 773 ms of Bounce in WebKit.

## The page's arrival

A test that reads where the parts of a page stand, top to bottom, reads them once the page's arrival has ended
(`waitForArrivalToEnd` of `tests/site/arrival-settled.ts`): each block rises 28 px over the first second after a load,
and WebKit on Linux moved the pager by up to 1.2 px within one `page.evaluate`, so that a read right after the load
left the pager's own rule out (#715, `page-foot.spec.ts`). A test that scrolls to a part and then reads a point of it waits
as well: after a scroll down the Atlas, WebKit moved its scroll back by 15 px over the 640 ms of the arrival, so the part
stood lower at each read, in 24 loads of 24, and in none once the arrival had ended (#1165, `front-doors.spec.ts`).

## Pictures after a press

A test that takes a picture of a specimen's part after pressing one of its choices lets neither a press nor the
screenshot scroll the page: before the first press it scrolls the part into view by the nearest way, in the page
(`scrollIntoView({ block: 'nearest' })`). For three frames a press puts back every scroll that no reader made
(`specimens/label-presses.ts`), and an element's screenshot scrolls by script: in Chromium the aurora stage at 390 px
lost its last 21 px to the window's foot, black in one picture of two whenever the other's scroll came after the three
frames (#837, `palette-banding-specimens.spec.ts`). Playwright's `scrollIntoViewIfNeeded` is no such step: Firefox
centres the part, and the next press scrolls the page back.

## A line one CSS px thick

A read of a line one CSS px thick from a picture takes the screen's own pixels (`scale: 'device'`) and divides a row
by `devicePixelRatio`, never a picture at CSS scale, which is resampled: on the iPad, at a pixel ratio of 2, Linux
WebKit drew the aspect-ratio box's dashed line, which stands between two CSS rows, into both at a quarter of its
colour, and the read found no line (#870, `rowsOfAPinkLineIn` of `specimens-say-and-show.spec.ts`).

## WebKit on a Mac and on Linux

WebKit on a Mac, where `pnpm verify` runs whole (#508), takes the keyboard and the mouse as Safari does, and WebKit on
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
