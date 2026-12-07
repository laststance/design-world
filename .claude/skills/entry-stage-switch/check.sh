#!/usr/bin/env bash
# Model-checks StageSwitch.tla, the entry stage's switch of variant raced against Back, Forward, links and the router,
# with TLC. SKILL.md beside this file says what it proves, how to read a failure and when to run it.
#
#   check.sh                  every order of 4 reader actions and the browser's steps, every guard of the code kept
#   check.sh --bound 5        5 reader actions (27.7 million states, about 2 minutes on 4 workers, 8 GB)
#   check.sh --mutants        once for each guard taken out of the model: each must break a promise but pagePath
#   check.sh --without moves  once with the guards named taken out (a comma list), as a seeded bug
#   check.sh --workers 4      TLC's worker threads (2 by default: several agents share one machine)
#
# It fetches the pinned TLA+ tools once into ~/.cache/design-world/tla2tools/ (or uses TLA2TOOLS_JAR), checks the
# jar's SHA-256, and needs Java 11 or later. It writes nothing into the repository. It exits 1 when a promise breaks,
# and 2 when it cannot run.
set -euo pipefail

TLA_VERSION=v1.7.4
TLA_SHA256=936a262061c914694dfd669a543be24573c45d5aa0ff20a8b96b23d01e050e88
TLA_URL="https://github.com/tlaplus/tlaplus/releases/download/${TLA_VERSION}/tla2tools.jar"
# The guards that no promise needs in the model: selectVariant's pagePath check never decides while the island
# unmounts in the task of astro:after-swap (SKILL.md, "What a pass does not cover")
EXPECTED_SURVIVORS="pagePath"

here=$(cd "$(dirname "$0")" && pwd)
bound=4
workers=2
mode=check
without=""
# Each option takes the value after it, if any
while [ $# -gt 0 ]; do
  case "$1" in
    --bound) bound=$2; shift 2 ;;
    --workers) workers=$2; shift 2 ;;
    --mutants) mode=mutants; shift ;;
    --without) without=$2; shift 2 ;;
    *) echo "check.sh: unknown option $1 (see the head of this file)" >&2; exit 2 ;;
  esac
done

# Java runs TLC; without it nothing can be checked
if ! command -v java >/dev/null 2>&1; then
  echo "check.sh: no java on PATH; install a JDK 11 or later (brew install openjdk@17)" >&2
  exit 2
fi

jar=${TLA2TOOLS_JAR:-"$HOME/.cache/design-world/tla2tools/${TLA_VERSION}/tla2tools.jar"}
# The jar is fetched once, then read from the cache
if [ ! -f "$jar" ]; then
  mkdir -p "$(dirname "$jar")"
  curl -fsSL -o "$jar.part" "$TLA_URL"
  mv "$jar.part" "$jar"
fi
# A jar other than the pinned release would check another TLC
if [ "$(shasum -a 256 "$jar" | cut -d' ' -f1)" != "$TLA_SHA256" ]; then
  echo "check.sh: $jar is not TLA+ tools ${TLA_VERSION} (SHA-256 differs); delete it to fetch it again" >&2
  exit 2
fi

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

# Writes a configuration: the committed one with the bound asked for and the guards named in $1 taken out
config_without() {
  local out="$work/$2.cfg"
  sed "s/MaxActions = [0-9]*/MaxActions = ${bound}/" "$here/StageSwitch.cfg" >"$out"
  local guard
  # Each guard named is taken out of the Guards set, whichever line it stands on
  for guard in ${1//,/ }; do
    # A name that is no guard would leave the model as it is and prove nothing
    if ! grep -q "\"${guard}\"" "$out"; then
      echo "check.sh: '${guard}' is no guard of StageSwitch.cfg" >&2
      exit 2
    fi
    sed -i.bak -e "s/\"${guard}\", *//" -e "s/, *\"${guard}\"//" "$out"
  done
  echo "$out"
}

# Runs TLC on a configuration; prints its log's path
run_tlc() {
  local cfg=$1 log="$work/$(basename "$1" .cfg).log"
  (cd "$here" && java -XX:+UseParallelGC -cp "$jar" tlc2.TLC -workers "$workers" \
    -metadir "$work/states-$(basename "$cfg" .cfg)" -config "$cfg" StageSwitch.tla) >"$log" 2>&1 || true
  echo "$log"
}

# Names the promise a run broke, or nothing when none broke
broken_promise() {
  sed -n -e 's/^Error: Invariant \([A-Za-z]*\) is violated.*/\1/p' -e 's/^Error: \(Deadlock\) reached.*/\1/p' "$1" | head -n 1
}

# Tells whether TLC ran to its end without a fault of the model itself (a parse error, a type error)
ran_through() {
  grep -q -e "^Model checking completed" -e "is violated" -e "^Error: Deadlock reached" "$1"
}

# Says whether the code the model covers changed since the commit at which the model last matched it
report_drift() {
  local sync files
  sync=$(sed -n 's/^- Sync commit: `\([0-9a-f]*\)`.*/\1/p' "$here/SKILL.md")
  files=$(sed -n '/^## Coverage/,/^## [^C]/s/^- `\([^`]*\)`.*/\1/p' "$here/SKILL.md")
  # Without the record there is nothing to compare
  if [ -z "$sync" ] || [ -z "$files" ]; then
    echo "check.sh: SKILL.md lacks its sync commit or its coverage list" >&2
    return
  fi
  local root changed
  root=$(git -C "$here" rev-parse --show-toplevel)
  # shellcheck disable=SC2086
  changed=$(cd "$root" && git diff --name-only "$sync" -- $files 2>/dev/null || echo "(sync commit $sync not found)")
  # Unchanged code needs no second look; changed code may need the model changed first
  if [ -n "$changed" ]; then
    echo "DRIFT: covered code changed since the sync commit ${sync}; read the diff against StageSwitch.tla before trusting this run:"
    echo "$changed" | sed 's/^/  /'
  else
    echo "In step: no covered file changed since the sync commit ${sync}."
  fi
}

# One run of the model as committed, or with the guards named taken out
if [ "$mode" = check ]; then
  cfg=$(config_without "$without" model)
  log=$(run_tlc "$cfg")
  promise=$(broken_promise "$log")
  grep -E "^Model checking completed|states generated|^The depth|^Finished in" "$log" || true
  echo "Bound: ${bound} reader actions. Guards taken out: ${without:-none}."
  report_drift
  # A broken promise prints TLC's whole trace: the shortest order of steps that breaks it
  if [ -n "$promise" ]; then
    sed -n '/^Error: /,/^[0-9]* states generated/p' "$log"
    echo "BROKEN: ${promise}"
    exit 1
  fi
  # A run that ended for another reason is a fault of the model or of the run
  if ! ran_through "$log"; then
    cat "$log"
    exit 2
  fi
  echo "PASS: every promise holds."
  exit 0
fi

# The mutants: each guard alone taken out must break a promise, but the ones named in EXPECTED_SURVIVORS
status=0
guards=$(sed -n '/Guards = {/,/}/p' "$here/StageSwitch.cfg" | grep -o '"[A-Za-z]*"' | tr -d '"')
for guard in $guards; do
  log=$(run_tlc "$(config_without "$guard" "without-$guard")")
  promise=$(broken_promise "$log")
  steps=$(grep -c '^State [0-9]*:' "$log" || true)
  # A guard is needed when taking it out breaks a promise
  if [ -n "$promise" ]; then
    echo "without ${guard}: breaks ${promise} in ${steps} steps"
  elif [[ " $EXPECTED_SURVIVORS " == *" $guard "* ]]; then
    echo "without ${guard}: breaks nothing (expected: SKILL.md says why)"
  else
    echo "without ${guard}: breaks nothing at bound ${bound}"
    status=1
  fi
done
exit $status
