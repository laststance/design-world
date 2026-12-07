---------------------------- MODULE StageSwitch ----------------------------
(***************************************************************************)
(* The entry stage's switch of variant, raced against Back, Forward, links *)
(* and Astro's router, on the three pages of the walker (tests/walk/       *)
(* walk-state.ts). Every action is one JavaScript task of the code: the    *)
(* comment above it names the code. SKILL.md beside this file maps every   *)
(* guard and every assumption to its line.                                 *)
(***************************************************************************)
EXTENDS Naturals, Sequences, FiniteSets

CONSTANTS
    MaxActions, \* how many times the reader acts: a tab, Back, Forward or a link
    Guards      \* the checks of the code that the model keeps (AllGuards in the real code)

\* Every check of the code that the properties lean on, by the name SKILL.md gives it.
AllGuards == {"requested", "moves", "fromMoves", "stagePathCleared", "pagePath",
              "pathname", "asked", "historyAsked", "historyOwnPath", "routerAbort"}

Pages == {"index", "drawer", "modal"}
\* The pages that render EntryStage (an entry with variants); the index has none.
StagePages == {"drawer", "modal"}
DrawerVariants == {"drawer--overlay", "drawer--push", "drawer--inline"}
AllVariants == DrawerVariants \cup {"modal--confirm"}
\* No ?variant= in the address, and String(null) on <html> (variant-address-line.ts).
None == "none"
NoPress == [v |-> None, entry |-> 0]

\* The variants a page's stage shows, the default first (walk-state.ts PAGES).
VariantsOf(p) == IF p = "drawer"
                 THEN <<"drawer--overlay", "drawer--push", "drawer--inline">>
                 ELSE <<"modal--confirm">>

\* selectedVariantId of variant-address.ts: the variant asked for when the
\* page shows it, else the first.
Resolve(p, v) == IF p \notin StagePages THEN None
                 ELSE IF \E i \in DOMAIN VariantsOf(p) : VariantsOf(p)[i] = v
                      THEN v ELSE VariantsOf(p)[1]

\* Each mount of a stage is a new instance; a swap ends at most one.
MaxGen == MaxActions + 1

VARIABLES
    history,   \* the tab's history entries: [id, page, variant] (variant: ?variant= of the address)
    at,        \* the entry the address is (window.location)
    nextId,    \* the id of the next entry, to tell entries apart
    screen,    \* the page on screen: data-page-path, written by page-moves-line.ts
    mark,      \* data-entry-variant on <html>: what the page's CSS and the stage show
    stage,     \* the mounted EntryStage: live, its instance, stagePath, movesAtRequest
    requested, \* requestedId.current of Stage.tsx, for each instance
    count,     \* historyMoveCount of variant-address.ts (historyMovesSoFar)
    pending,   \* the stage's view-transition updates that have not run yet
    navs,      \* Astro's router navigations under way (aborted ones until they end)
    navSeq,    \* the id of the last navigation
    motion,    \* prefers-reduced-motion is no-preference and the browser has view transitions
    actions,   \* how many times the reader has acted
    lastPress, \* ghost: the tab pressed last since the page or the entry last changed
    calledOff, \* ghost: the navigations a later move of the reader went past
    foreignWrite,         \* ghost: a switch wrote into an entry it was not asked on
    transitionDuringMove, \* ghost: the stage started a view transition while a page was on its way
    calledOffLanded       \* ghost: a navigation that was called off put its page on screen

vars == <<history, at, nextId, screen, mark, stage, requested, count, pending, navs,
          navSeq, motion, actions, lastPress, calledOff, foreignWrite,
          transitionDuringMove, calledOffLanded>>

\* data-page-asked of page-moves-line.ts: on from astro:before-preparation until
\* astro:after-swap, and off at an abort that no newer navigation follows. Each
\* of those is one task, so at every step it is "a navigation is under way".
Asked == \E n \in navs : ~n.aborted

\* Nothing waits: no switch's update, no navigation, no stage still hydrating.
Rest == /\ pending = {}
        /\ navs = {}
        /\ screen \in StagePages => stage.live

Entry == [id : 1..(MaxActions + 3), page : Pages, variant : AllVariants \cup {None}]
Callback == [v : DrawerVariants, moves : 0..MaxActions, gen : 0..MaxGen,
             page : Pages, entry : 1..(MaxActions + 3)]
Navigation == [id : 1..MaxActions, to : Pages, kind : {"push", "traverse"},
               phase : {"fetching", "started"}, aborted : BOOLEAN]

TypeOK ==
    /\ Guards \subseteq AllGuards
    /\ history \in Seq(Entry) /\ Len(history) <= MaxActions + 2
    /\ at \in 1..Len(history)
    /\ screen \in Pages
    /\ mark \in AllVariants \cup {None}
    /\ stage \in [live : BOOLEAN, gen : 0..MaxGen, path : Pages, movesAtRequest : 0..MaxActions]
    /\ requested \in [0..MaxGen -> AllVariants]
    /\ count \in 0..MaxActions
    /\ pending \subseteq Callback
    /\ navs \subseteq Navigation
    /\ motion \in BOOLEAN
    /\ actions \in 0..MaxActions

\* The walker's start (walk-state.ts START): the Components index, then the
\* Drawer, whose address may already name a variant; the island not yet hydrated.
Init ==
    /\ \E v \in DrawerVariants \cup {None} :
          history = <<[id |-> 1, page |-> "index", variant |-> None],
                      [id |-> 2, page |-> "drawer", variant |-> v]>>
    /\ at = 2
    /\ nextId = 3
    /\ screen = "drawer"
    /\ mark = history[2].variant
    /\ stage = [live |-> FALSE, gen |-> 0, path |-> "drawer", movesAtRequest |-> 0]
    /\ requested = [g \in 0..MaxGen |-> "drawer--overlay"]
    /\ count = 0
    /\ pending = {}
    /\ navs = {}
    /\ navSeq = 0
    /\ motion \in BOOLEAN
    /\ actions = 0
    /\ lastPress = NoPress
    /\ calledOff = {}
    /\ foreignWrite = FALSE
    /\ transitionDuringMove = FALSE
    /\ calledOffLanded = FALSE

\* The ids of the navigations that are not called off yet.
LiveNavIds == {n.id : n \in {m \in navs : ~m.aborted}}

\* Astro's router (router.js transition): abortAndRecreateMostRecentNavigation
\* aborts the one under way, and doPreparation fires astro:before-preparation.
StartNavigation(p, kind) ==
    /\ navs' = {[n EXCEPT !.aborted = TRUE] : n \in navs}
               \cup {[id |-> navSeq + 1, to |-> p, kind |-> kind,
                      phase |-> "fetching", aborted |-> FALSE]}
    /\ navSeq' = navSeq + 1

\* The update a switch runs (Stage.tsx, the function handed to switchVariant),
\* then onSelect (stage-hooks.ts useSelectedVariant) and selectVariant
\* (variant-address.ts), with the re-render that follows the mark: the
\* requestedId effect of Stage.tsx (React flushes a sync render's effects at the
\* end of its commit).
ApplyUpdate(cb, req) ==
    LET alive == cb.gen = stage.gen /\ stage.live
        \* Stage.tsx: requestedId.current !== variantId || historyMovesSoFar() !== movesWhenAsked
        passes == /\ ("requested" \notin Guards \/ req[cb.gen] = cb.v)
                  /\ ("moves" \notin Guards \/ count = cb.moves)
        \* stage-hooks.ts: the effect's cleanup sets stagePath.current to null
        stagePath == IF alive \/ "stagePathCleared" \notin Guards THEN cb.page ELSE None
        \* variant-address.ts selectVariant: pagePath(view) !== stagePath
        marks == /\ passes
                 /\ stagePath # None
                 /\ ("pagePath" \notin Guards \/ screen = stagePath)
        \* variant-address.ts selectVariant: view.location.pathname === stagePath
        writes == marks /\ ("pathname" \notin Guards \/ history[at].page = stagePath)
        newMark == IF marks THEN cb.v ELSE mark
        follows == /\ stage.live
                   /\ screen \in StagePages
                   /\ Resolve(screen, newMark) # Resolve(screen, mark)
    IN /\ mark' = newMark
       /\ history' = IF writes THEN [history EXCEPT ![at].variant = cb.v] ELSE history
       /\ requested' = IF follows
                       THEN [req EXCEPT ![stage.gen] = Resolve(screen, newMark)]
                       ELSE req
       /\ foreignWrite' = \/ foreignWrite
                          \/ /\ writes
                             /\ ~(alive /\ history[at].id = cb.entry /\ history[at].page = cb.page)

\* A press on a tab, or an arrow key on the tabs (StageBar.tsx, tab-keys.ts):
\* Stage.tsx select, then variant-switch.ts switchVariant, which runs the update
\* at once without motion or while a page is on its way, else in a view transition.
ReaderPressesTab(v) ==
    /\ actions < MaxActions
    /\ screen = "drawer"
    /\ stage.live
    /\ LET g == stage.gen
           selected == Resolve("drawer", mark)
           \* Stage.tsx: movesAtRequest.current === historyMovesSoFar() ? requestedId.current : selected.id
           fromId == IF "fromMoves" \in Guards /\ stage.movesAtRequest # count
                     THEN selected ELSE requested[g]
           req2 == [requested EXCEPT ![g] = v]
           cb == [v |-> v, moves |-> count, gen |-> g, page |-> stage.path,
                  entry |-> history[at].id]
           \* variant-switch.ts: !allowMotion || no startViewTransition || isPageAsked(page)
           immediate == ~motion \/ ("asked" \in Guards /\ Asked)
       IN /\ actions' = actions + 1
          /\ lastPress' = [v |-> v, entry |-> history[at].id]
          /\ IF v = fromId
             THEN UNCHANGED <<history, mark, stage, requested, pending,
                              foreignWrite, transitionDuringMove>>
             ELSE /\ stage' = [stage EXCEPT !.movesAtRequest = count]
                  /\ IF immediate
                     THEN /\ ApplyUpdate(cb, req2)
                          /\ UNCHANGED <<pending, transitionDuringMove>>
                     ELSE /\ pending' = pending \cup {cb}
                          /\ requested' = req2
                          /\ transitionDuringMove' = (transitionDuringMove \/ Asked)
                          /\ UNCHANGED <<history, mark, foreignWrite>>
    /\ UNCHANGED <<at, nextId, screen, count, navs, navSeq, motion, calledOff,
                   calledOffLanded>>

\* The browser runs a switch's view-transition update; also when a newer view
\* transition skipped it, which the browser still calls the update of.
SwitchUpdateOf(cb) ==
    /\ cb \in pending
    /\ pending' = pending \ {cb}
    /\ ApplyUpdate(cb, requested)
    /\ UNCHANGED <<at, nextId, screen, stage, count, navs, navSeq, motion, actions,
                   lastPress, calledOff, transitionDuringMove, calledOffLanded>>

\* Back or Forward: the browser moves the address, then the popstate task runs
\* variant-address-line.ts (design-world:history-move), keepSamePageHistoryInPlace
\* of variant-address.ts (installed while a stage is mounted), and, unless that
\* stopped the event, the router's onPopState (router.js), a traverse.
HistoryMove(newAt) ==
    LET entry == history[newAt]
        listening == stage.live
        \* variant-address.ts: isPageAsked(view.document) || view.location.pathname !== ownPath
        inPlace == /\ listening
                   /\ ("historyAsked" \notin Guards \/ ~Asked)
                   /\ ("historyOwnPath" \notin Guards \/ entry.page = stage.path)
        follows == /\ screen \in StagePages
                   /\ Resolve(screen, entry.variant) # Resolve(screen, mark)
    IN /\ at' = newAt
       /\ count' = IF listening THEN count + 1 ELSE count
       /\ actions' = actions + 1
       /\ lastPress' = NoPress
       /\ calledOff' = calledOff \cup LiveNavIds
       /\ IF inPlace
          THEN /\ mark' = entry.variant
               /\ requested' = IF follows
                               THEN [requested EXCEPT ![stage.gen] = Resolve(screen, entry.variant)]
                               ELSE requested
               /\ UNCHANGED <<navs, navSeq>>
          ELSE /\ StartNavigation(entry.page, "traverse")
               /\ UNCHANGED <<mark, requested>>
       /\ UNCHANGED <<history, nextId, screen, stage, pending, motion, foreignWrite,
                      transitionDuringMove, calledOffLanded>>

\* The walk stays on its own pages: Back never leaves for the page before them.
ReaderGoesBack == actions < MaxActions /\ at > 1 /\ HistoryMove(at - 1)

ReaderGoesForward == actions < MaxActions /\ at < Len(history) /\ HistoryMove(at + 1)

\* A link to a page, the page's own included (the page tree links every page):
\* the router's navigate, a push (router.js transition).
ReaderFollowsLink(p) ==
    /\ actions < MaxActions
    /\ actions' = actions + 1
    /\ calledOff' = calledOff \cup LiveNavIds
    /\ StartNavigation(p, "push")
    /\ UNCHANGED <<history, at, nextId, screen, mark, stage, requested, count,
                   pending, motion, lastPress, foreignWrite, transitionDuringMove,
                   calledOffLanded>>

\* The page has come and its style sheets are loaded: router.js transition
\* returns for an aborted navigation, else starts the router's view transition
\* (which skips any of the stage's; that one's update still runs).
PageFetchedOf(n) ==
    /\ n \in navs
    /\ n.phase = "fetching"
    /\ navs' = IF n.aborted THEN navs \ {n}
               ELSE (navs \ {n}) \cup {[n EXCEPT !.phase = "started"]}
    /\ UNCHANGED <<history, at, nextId, screen, mark, stage, requested, count,
                   pending, navSeq, motion, actions, lastPress, calledOff,
                   foreignWrite, transitionDuringMove, calledOffLanded>>

\* The router's view-transition update: the patch of scripts/patches/astro@7.4.13
\* returns for an aborted navigation; otherwise updateDOM swaps the page,
\* moveToLocation pushes an entry (for a push to another address), and at
\* astro:after-swap page-moves-line.ts marks the path, variant-address-line.ts
\* marks the variant from the address and the old island unmounts.
PageArrivesOf(n) ==
    /\ n \in navs
    /\ n.phase = "started"
    /\ IF n.aborted /\ "routerAbort" \in Guards
       THEN /\ navs' = navs \ {n}
            /\ UNCHANGED <<history, at, nextId, screen, mark, stage, lastPress,
                           calledOffLanded>>
       ELSE LET push == /\ n.kind = "push"
                        /\ (history[at].page # n.to \/ history[at].variant # None)
                h2 == IF push
                      THEN Append(SubSeq(history, 1, at),
                                  [id |-> nextId, page |-> n.to, variant |-> None])
                      ELSE history
                at2 == IF push THEN at + 1 ELSE at
            IN /\ history' = h2
               /\ at' = at2
               /\ nextId' = IF push THEN nextId + 1 ELSE nextId
               /\ screen' = n.to
               /\ mark' = h2[at2].variant
               /\ stage' = [stage EXCEPT !.live = FALSE]
               /\ navs' = navs \ {n}
               /\ lastPress' = NoPress
               /\ calledOffLanded' = (calledOffLanded \/ n.aborted \/ n.id \in calledOff)
    /\ UNCHANGED <<requested, count, pending, navSeq, motion, actions, calledOff,
                   foreignWrite, transitionDuringMove>>

\* EntryStage hydrates and its effects run (stage-hooks.ts useSelectedVariant:
\* stagePath, keepSamePageLinksInPlace, keepSamePageHistoryInPlace; Stage.tsx
\* refs), its store reading the mark.
StageHydrates ==
    /\ screen \in StagePages
    /\ ~stage.live
    /\ stage' = [live |-> TRUE, gen |-> stage.gen + 1, path |-> screen,
                 movesAtRequest |-> count]
    /\ requested' = [requested EXCEPT ![stage.gen + 1] = Resolve(screen, mark)]
    /\ UNCHANGED <<history, at, nextId, screen, mark, count, pending, navs, navSeq,
                   motion, actions, lastPress, calledOff, foreignWrite,
                   transitionDuringMove, calledOffLanded>>

\* One step each, named so that TLC's traces name them.
SwitchUpdateRuns == \E cb \in pending : SwitchUpdateOf(cb)
PageFetched == \E n \in navs : PageFetchedOf(n)
PageArrives == \E n \in navs : PageArrivesOf(n)

\* The reader has acted MaxActions times and the page rests: an end state.
Done == actions = MaxActions /\ Rest /\ UNCHANGED vars

Next ==
    \/ \E v \in DrawerVariants : ReaderPressesTab(v)
    \/ ReaderGoesBack
    \/ ReaderGoesForward
    \/ \E p \in Pages : ReaderFollowsLink(p)
    \/ SwitchUpdateRuns
    \/ PageFetched
    \/ PageArrives
    \/ StageHydrates
    \/ Done

Spec == Init /\ [][Next]_vars

-----------------------------------------------------------------------------
(* The promises. Each holds in every state the model reaches.              *)

\* At rest the page on screen is the page of the address, and its stage shows
\* the variant the address names (tests/walk/walk-check.ts addressViolations).
AddressAgreesAtRest ==
    Rest => /\ screen = history[at].page
            /\ screen \in StagePages =>
                   Resolve(screen, mark) = Resolve(screen, history[at].variant)

\* A switch writes its variant only into the history entry its tab was pressed
\* on, from the stage instance on screen: Back and Forward find each entry's own
\* variant (Stage.tsx, historyMovesSoFar).
SwitchWritesOnlyItsOwnEntry == ~foreignWrite

\* At rest, the tab the reader pressed last on this page and entry is the
\* variant shown.
LastPressShownAtRest ==
    (Rest /\ lastPress # NoPress) => Resolve(screen, mark) = lastPress.v

\* While another page is on its way the stage switches at once: it never starts
\* a view transition that would end the router's (variant-switch.ts).
NoStageTransitionDuringPageMove == ~transitionDuringMove

\* A navigation that a later move of the reader went past never puts its page
\* on screen (the router patch: no swap, no history entry of its own).
CalledOffMoveNeverLands == ~calledOffLanded
=============================================================================
