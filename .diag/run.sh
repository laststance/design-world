#!/bin/bash
# The steps of the diagnostic run of #868 and #869. Each prints one line for each test with its time, and the faults
# the press read names; a red test does not stop the run, so that every step reports.
set -u
mkdir -p .diag/out .diag/B
run() {
  local name=$1
  shift
  PLAYWRIGHT_JSON_OUTPUT_NAME="$PWD/.diag/out/$name.json" pnpm exec playwright test "$@" --reporter=list,json > ".diag/out/$name.log" 2>&1
  echo "$name: exit $?"
  node .diag/times.mjs ".diag/out/$name.json" "$name"
  grep -E "^\s*/specimens/|Error:|Test timeout" ".diag/out/$name.log" | sort | uniq -c | head -20
}
# The branch's own read is the new one (B); it is kept before any step puts the old one (A) in its place
[ -f .diag/B/specimen-presses.ts ] || cp tests/site/specimen-presses.ts tests/site/specimen-press-states.ts .diag/B/
case "$1" in
  part114)
    for round in 1 2; do
      for side in A B; do
        cp .diag/$side/specimen-presses.ts .diag/$side/specimen-press-states.ts tests/site/
        run "part114-$side-$round" tests/site/specimen-presses.spec.ts -g "part 114 of 128" --project=webkit
      done
    done
    ;;
  firefox)
    run off-canvas-firefox tests/site/off-canvas-phone.spec.ts --project=firefox
    export DIAG_SLIDE_TIMER_MS=400
    run order-late-firefox tests/site/zz-diag-order.spec.ts --project=firefox --repeat-each=6
    unset DIAG_SLIDE_TIMER_MS
    run part38-firefox tests/site/specimen-presses.spec.ts -g "part 38 of 128" --project=firefox --repeat-each=3
    ;;
  chromium)
    run parts-chromium tests/site/specimen-presses.spec.ts -g "part (114|38) of 128" --project=chromium
    run off-canvas-chromium tests/site/off-canvas-phone.spec.ts --project=chromium
    # The rule editor's read by a finger, six times with each read: a local run of the new read under a load of 60 once
    # named its stage's Remove rule 1 as resting 122px higher
    export DIAG_ADDR=/specimens/rule-editor--smart-folder DIAG_MODE=finger
    for side in A B; do
      cp .diag/$side/specimen-presses.ts .diag/$side/specimen-press-states.ts tests/site/
      run "rule-editor-finger-$side" tests/site/zz-diag-press-one.spec.ts --project=chromium --repeat-each=6
    done
    ;;
esac
exit 0
