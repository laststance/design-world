#!/bin/bash
# The verification skill's one helper: serve this worktree's build, say whether an instance is worth driving, run a
# journey against it with evidence, and stop what it started. SKILL.md says when to use each command.
#
#   verify.sh build                                    # pnpm build (through slot.sh when the machine has it), then stamp it
#   verify.sh launch [port]                            # serve dist/ on 127.0.0.1:<port>, the first free of 8830-8899 by default
#   verify.sh doctor [port | --url <address>]          # read-only: is this instance (or production) worth driving?
#   verify.sh run <journey.ts> [--project <name>] [--port <port> | --url <address>] [-- <playwright options>]
#   verify.sh stop [port | --all]                      # stop the instances this worktree started; the evidence stays
#   verify.sh evidence                                 # where this worktree's runs keep their evidence
#
# Everything is relative to the worktree the command runs in (git's top level), so the script of the main checkout and
# the one of a worktree do the same. State (pid files, logs, the build's stamp) lives in .claude/verify/ of the worktree,
# which git ignores; evidence lives outside every worktree, so that neither `stop` nor removing the worktree eats it.
set -euo pipefail

ROOT=$(git rev-parse --show-toplevel 2>/dev/null) || { echo "verify.sh: run it inside a checkout of design-world" >&2; exit 2; }
[ -f "$ROOT/blume.config.ts" ] || { echo "verify.sh: $ROOT is no checkout of design-world (no blume.config.ts)" >&2; exit 2; }
STATE="$ROOT/.claude/verify"
INSTANCES="$STATE/instances"
STAMP="$STATE/build.json"
EVIDENCE_ROOT="${VERIFY_EVIDENCE_ROOT:-$HOME/.local/state/design-world-verify/evidence}/$(basename "$ROOT")"
SLOT="$HOME/.local/state/design-world-goal/tools/slot.sh"
CONFIG="$ROOT/tests/verify/verify.config.ts"
PORT_FIRST=8830
PORT_LAST=8899
READY_SECONDS=60

die() { echo "verify.sh: $*" >&2; exit 1; }

# The files a build is made from, as git's hash of a tree: every file git would take, committed or not, but tests/ and
# .claude/, which no build reads (a journey written or changed does not make a build stale). A copy of the index keeps
# the hashing to the files that changed, and leaves the real index alone.
tree_state() {
  local index tree
  index=$(mktemp)
  cp "$(git -C "$ROOT" rev-parse --path-format=absolute --git-path index)" "$index"
  tree=$(cd "$ROOT" && GIT_INDEX_FILE=$index git add -A -- . ':(exclude)tests' ':(exclude).claude' && GIT_INDEX_FILE=$index git rm -r -q --cached --ignore-unmatch -- tests .claude && GIT_INDEX_FILE=$index git write-tree)
  rm -f "$index"
  printf '{"tree":"%s"}' "${tree:0:12}"
}

# Runs a heavy command in the machine's slot when the machine has the tool (it holds a command while the load is high)
heavy() {
  local kind=$1
  shift
  if [ -x "$SLOT" ]; then "$SLOT" "$kind" -- "$@"; else "$@"; fi
}

# The pids that listen on a port
listeners() { lsof -nP -iTCP:"$1" -sTCP:LISTEN -t 2>/dev/null || true; }

# A pid and every process under it
family() {
  local pid=$1 child
  echo "$pid"
  for child in $(pgrep -P "$pid" 2>/dev/null || true); do family "$child"; done
}

free_port() {
  local port
  for port in $(seq "$PORT_FIRST" "$PORT_LAST"); do
    [ -z "$(listeners "$port")" ] && { echo "$port"; return; }
  done
  die "no free port in $PORT_FIRST-$PORT_LAST"
}

# The one instance of this worktree when no port is named
only_instance() {
  local files
  files=$(ls "$INSTANCES"/*.pid 2>/dev/null || true)
  [ -n "$files" ] || die "no instance of this worktree runs: verify.sh launch"
  [ "$(echo "$files" | wc -l | tr -d ' ')" = 1 ] || die "several instances run ($(echo "$files" | xargs -n1 basename | tr '\n' ' ')): name a port"
  basename "$files" .pid
}

cmd_build() {
  cd "$ROOT"
  local code=0 before
  # The files as the build reads them: a change made while it runs makes the build stale, as it should
  before=$(tree_state)
  rm -f "$STAMP"
  # A build with no host address writes no sitemap and no social cards, as the suites' builds do
  SITE_URL= VERCEL= heavy build pnpm build || code=$?
  [ "$code" = 75 ] && die "the machine is loaded: slot.sh did not run the build (exit 75); try again later"
  [ "$code" = 0 ] || die "pnpm build failed (exit $code)"
  mkdir -p "$STATE"
  printf '%s\n' "${before%\}},\"builtAt\":\"$(date -u +%FT%TZ)\"}" > "$STAMP"
  echo "built: $ROOT/dist $(cat "$STAMP")"
}

cmd_launch() {
  local port=${1:-} pid log waited=0
  [ -n "$port" ] || port=$(free_port) || exit 1
  [ -f "$ROOT/dist/index.html" ] || die "no build in $ROOT/dist: verify.sh build"
  [ -z "$(listeners "$port")" ] || die "port $port answers already: name another, or verify.sh stop $port if it is this worktree's"
  mkdir -p "$INSTANCES"
  log="$INSTANCES/$port.log"
  # The shim execs node, so the pid is blume's own process; nohup keeps it when the calling shell ends
  (cd "$ROOT" && exec nohup "$ROOT/node_modules/.bin/blume" preview --host 127.0.0.1 --port "$port" >"$log" 2>&1) &
  pid=$!
  echo "$pid" > "$INSTANCES/$port.pid"
  # Ready means the port serves this worktree's dist/, not only that a process answers
  until curl -fsS "http://127.0.0.1:$port/" 2>/dev/null | cmp -s - "$ROOT/dist/index.html"; do
    kill -0 "$pid" 2>/dev/null || die "the server ended before it was ready; its log: $log"
    [ "$waited" -lt "$READY_SECONDS" ] || die "not ready after ${READY_SECONDS}s; its log: $log"
    sleep 1
    waited=$((waited + 1))
  done
  echo "ready: http://127.0.0.1:$port (pid $pid, log $log)"
}

# One line of the doctor's report; a failure is remembered for the exit code
FAILED=0
check() {
  local verdict=$1
  shift
  [ "$verdict" = ok ] && echo "ok    $*" || { echo "FAIL  $*"; FAILED=1; }
}

# The HTTP status an address answers with (000 when nothing answers)
status_of() { curl -sS -o /dev/null --max-time 20 -w '%{http_code}' "$1" 2>/dev/null || true; }

# Asks an address for a page and checks it answers 200 with the text it should hold
answers_with() {
  local address=$1 text=$2 body
  body=$(curl -fsS --max-time 20 "$address" 2>/dev/null) || return 1
  grep -q -- "$text" <<<"$body"
}

cmd_doctor() {
  if [ "${1:-}" = --url ]; then
    local site=${2:?an address after --url}
    answers_with "$site/" '<title>Design World' && check ok "$site/ answers with the home page" || check fail "$site/ does not answer with the home page"
    answers_with "$site/atlas/components/drawer" '<h1' && check ok "an entry page answers" || check fail "$site/atlas/components/drawer does not answer"
    answers_with "$site/specimens/drawer--overlay" 'specimen-body' && check ok "a specimen page answers" || check fail "$site/specimens/drawer--overlay does not answer"
    exit "$FAILED"
  fi
  local port=${1:-} pid owned=ok listener
  [ -n "$port" ] || port=$(only_instance) || exit 1
  [ -f "$INSTANCES/$port.pid" ] || die "no instance of this worktree on port $port"
  pid=$(cat "$INSTANCES/$port.pid")
  kill -0 "$pid" 2>/dev/null && check ok "the server runs (pid $pid)" || check fail "the server of port $port is gone (pid $pid): verify.sh stop $port, then launch"
  # Every listener on the port must be the server this worktree started, or a process under it
  for listener in $(listeners "$port"); do
    family "$pid" | grep -qx "$listener" || owned=fail
  done
  [ -n "$(listeners "$port")" ] || owned=fail
  check "$owned" "port $port is held by this worktree's server alone"
  curl -fsS "http://127.0.0.1:$port/" 2>/dev/null | cmp -s - "$ROOT/dist/index.html" && check ok "/ is this worktree's dist/index.html" || check fail "/ is not this worktree's dist/index.html"
  answers_with "http://127.0.0.1:$port/specimens/drawer--overlay" 'specimen-body' && check ok "a specimen page answers" || check fail "/specimens/drawer--overlay does not answer"
  [ "$(status_of "http://127.0.0.1:$port/search-meaning.bin.gz")" = 200 ] && check ok "the search's meaning file answers" || check fail "/search-meaning.bin.gz does not answer"
  # The build must be of the tree as it is now, or the journey proves an older change
  if [ -f "$STAMP" ] && grep -qF "$(tree_state | sed 's/}$//')" "$STAMP"; then
    check ok "dist/ was built from the tree as it is now ($(tree_state))"
  else
    check fail "dist/ is not the build of the tree as it is now: verify.sh build, then verify.sh stop $port && verify.sh launch $port"
  fi
  echo "info  load average $(sysctl -n vm.loadavg | awk '{print $2}') (slot.sh starts a heavy command under 40)"
  exit "$FAILED"
}

cmd_run() {
  local journey=${1:?a journey file (*.journey.ts)} project=chromium port="" site="" extra=() stamp_name run code=0 report build=null
  shift
  # The options of the run; whatever follows -- goes to Playwright as it is
  while [ $# -gt 0 ]; do
    case $1 in
      --project) project=$2; shift 2 ;;
      --port) port=$2; shift 2 ;;
      --url) site=$2; shift 2 ;;
      --) shift; extra=("$@"); break ;;
      *) die "unknown option $1" ;;
    esac
  done
  journey=$(cd "$(dirname "$journey")" && pwd)/$(basename "$journey")
  [ -f "$journey" ] || die "no journey at $journey"
  case $journey in "$ROOT"/*.journey.ts) ;; *) die "a journey is a *.journey.ts file inside $ROOT, so that @playwright/test resolves" ;; esac
  # A local instance is checked first: a journey against a stale or foreign server proves nothing
  if [ -z "$site" ]; then
    [ -n "$port" ] || port=$(only_instance) || exit 1
    report=$( (cmd_doctor "$port") ) || { echo "$report"; die "the instance on port $port is not worth driving (above)"; }
    site="http://127.0.0.1:$port"
    build=$(cat "$STAMP")
  fi
  stamp_name="$(date +%Y%m%d-%H%M%S)-$(basename "$journey" .journey.ts)-$project"
  run="$EVIDENCE_ROOT/$stamp_name"
  mkdir -p "$run"
  printf '{"journey":"%s","project":"%s","url":"%s","build":%s,"commit":"%s","startedAt":"%s"}\n' \
    "${journey#"$ROOT"/}" "$project" "$site" "$build" "$(git -C "$ROOT" rev-parse --short=12 HEAD)" "$(date -u +%FT%TZ)" > "$run/run.json"
  cd "$ROOT"
  VERIFY_URL=$site VERIFY_EVIDENCE=$run VERIFY_JOURNEYS=$(dirname "$journey") \
    heavy pw pnpm exec playwright test -c "$CONFIG" "$(basename "$journey")" --project "$project" ${extra[@]+"${extra[@]}"} || code=$?
  [ "$code" = 75 ] && die "the machine is loaded: slot.sh did not run the journey (exit 75); try again later"
  echo "evidence: $run"
  find "$run/playwright" -type f \( -name '*.png' -o -name '*.webm' -o -name '*.zip' -o -name '*.jsonl' -o -name '*.aria.yml' \) 2>/dev/null | sed "s|$run/||" | sort
  exit "$code"
}

cmd_stop() {
  local ports port pid family_pids
  if [ "${1:-}" = --all ]; then
    ports=$(ls "$INSTANCES"/*.pid 2>/dev/null | xargs -n1 basename 2>/dev/null | sed 's/\.pid$//' || true)
  else
    ports=${1:-}
    [ -n "$ports" ] || ports=$(only_instance) || exit 1
  fi
  [ -n "$ports" ] || { echo "no instance of this worktree runs"; return; }
  for port in $ports; do
    [ -f "$INSTANCES/$port.pid" ] || { echo "no instance of this worktree on port $port"; continue; }
    pid=$(cat "$INSTANCES/$port.pid")
    # Only the process this worktree started, and only while it is still that server (a pid can be reused)
    if ps -o command= -p "$pid" 2>/dev/null | grep -q "blume.* preview .*--port $port"; then
      family_pids=$(family "$pid")
      kill $family_pids 2>/dev/null || true
    fi
    rm -f "$INSTANCES/$port.pid"
    echo "stopped: port $port (pid $pid); the log stays at $INSTANCES/$port.log"
  done
  echo "evidence kept: $EVIDENCE_ROOT"
}

cmd_evidence() {
  echo "$EVIDENCE_ROOT"
  ls -1t "$EVIDENCE_ROOT" 2>/dev/null | head -20 || true
}

command=${1:-}
[ $# -gt 0 ] && shift
case $command in
  build) cmd_build ;;
  launch) cmd_launch "$@" ;;
  doctor) cmd_doctor "$@" ;;
  run) cmd_run "$@" ;;
  stop) cmd_stop "$@" ;;
  evidence) cmd_evidence ;;
  *) sed -n '2,10p' "$0" | sed 's/^# \{0,1\}//'; exit 2 ;;
esac
