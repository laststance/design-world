## What changed, and why

<!-- One or two sentences. Follow-up work goes into an issue, not into this body. -->

Closes #

## Checklist

Every pull request follows `PR_CYCLE.md`.

- [ ] Spec: the issue above was filed with `/spec`. A fix for a review finding names the finding's id in it.
- [ ] Implement: built from that issue with `/pstack:poteto-mode`. Every question was answered with the recommended
      option and written down, here or in the issue.
- [ ] Open: this pull request was opened with `/gstack-ship`. It changes no version and no `CHANGELOG.md`, makes no
      `TODOS.md`, and links an issue for each follow-up.
- [ ] I read `DESIGN.md` and built from its tokens, rules and patterns.
- [ ] `pnpm exec vitest run`, `pnpm check`, `pnpm lint`, `pnpm exec fallow` and `pnpm format:check` are green.
- [ ] The quick checks (Build, Search proof, TypeCheck, Lint, Format, Test, Fallow) are green. E2E and Walk are no merge gate: what
      they find is fixed in a later pull request.
- [ ] Screenshots of each changed screen at 390, 768 and 1280 px are attached, and a video where something moves.
- [ ] If this fixes a class of fault (not a one-off), `DESIGN.md` holds the rule (a token, a rule or a pattern), and a
      test measures it where it can be measured.
- [ ] After the deploy, the production QA comment is green. If the pull request carries `qa: visual pending`, its
      visual review is recorded with `pnpm qa:record`.
