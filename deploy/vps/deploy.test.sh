#!/usr/bin/env bash
# Offline test of deploy.sh: docker and curl are replaced by stubs that simulate
# healthy and broken releases. Nothing real is pulled, started or deleted.
# Run: bash deploy/vps/deploy.test.sh
set -uo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
mkdir -p "$WORK/app" "$WORK/bin" "$WORK/sim"
cp "$HERE/compose.yaml" "$WORK/app/"
echo "CONTACT_WEBHOOK_SECRET=dummy" >"$WORK/app/portfolio.env"

# --- stubs -------------------------------------------------------------------
# sim/running  = release the fake container serves
# sim/images   = locally present tags
# BROKEN       = space-separated releases whose container never becomes healthy
# NOPULL       = releases missing from the registry
cat >"$WORK/bin/docker" <<'EOF'
#!/usr/bin/env bash
S="$SIM"
echo "docker $*" >>"$S/calls"
case "$1" in
  pull)
    ref="${@: -1}"; tag="${ref##*:}"
    [[ " $NOPULL " == *" $tag "* ]] && { echo "not found" >&2; exit 1; }
    grep -qx "$tag" "$S/images" 2>/dev/null || echo "$tag" >>"$S/images" ;;
  compose)
    envfile=""; prev=""
    for a in "$@"; do [[ "$prev" == "--env-file" ]] && envfile="$a"; prev="$a"; done
    tag="$(sed -n 's/^IMAGE_TAG=//p' "$envfile")"
    grep -qx "$tag" "$S/images" || { echo "image missing locally" >&2; exit 1; }
    echo "$tag" >"$S/running" ;;
  image)
    case "$2" in
      ls) cat "$S/images" 2>/dev/null ;;
      rm) tag="${3##*:}"; grep -vx "$tag" "$S/images" >"$S/images.tmp"; mv "$S/images.tmp" "$S/images"; echo "rm $tag" >>"$S/removed" ;;
      inspect) tag="${3##*:}"; grep -qx "$tag" "$S/images" ;;
    esac ;;
  inspect) echo "container: /portfolio-web running health=healthy" ;;
esac
EOF
cat >"$WORK/bin/curl" <<'EOF'
#!/usr/bin/env bash
r="$(cat "$SIM/running" 2>/dev/null)"
[[ -z "$r" || " $BROKEN " == *" $r "* ]] && exit 7
printf '{"ok":true,"release":"%s"}' "$r"
EOF
chmod +x "$WORK/bin/docker" "$WORK/bin/curl"

export PATH="$WORK/bin:$PATH" SIM="$WORK/sim" APP_DIR="$WORK/app" HEALTH_TRIES=2 HEALTH_DELAY=0 KEEP=3 BROKEN="" NOPULL=""
unset SSH_ORIGINAL_COMMAND
D="$HERE/deploy.sh"

A="$(printf 'a%.0s' {1..40})"; B="$(printf 'b%.0s' {1..40})"; C="$(printf 'c%.0s' {1..40})"
E="$(printf 'e%.0s' {1..40})"; F="$(printf 'f%.0s' {1..40})"

pass=0; fail=0
check() { # name, expected, actual
  if [[ "$2" == "$3" ]]; then pass=$((pass + 1)); echo "  ok   $1"
  else fail=$((fail + 1)); echo "  FAIL $1: expected [$2], got [$3]"; fi
}
cur() { cat "$WORK/app/state/current" 2>/dev/null; }
running() { cat "$SIM/running" 2>/dev/null; }

echo "deploy.sh tests"
bash "$D" deploy "$A" 2>/dev/null; check "first deploy succeeds" "0" "$?"
check "A is current and serving" "$A/$A" "$(cur)/$(running)"

bash "$D" deploy "$B" 2>/dev/null; check "second deploy succeeds" "0" "$?"
check "previous = A" "$A" "$(cat "$WORK/app/state/previous")"

BROKEN="$C" bash "$D" deploy "$C" 2>/dev/null; check "broken release fails the deploy" "1" "$?"
check "auto-rollback: B still current and serving" "$B/$B" "$(cur)/$(running)"

NOPULL="$E" bash "$D" deploy "$E" 2>/dev/null; check "missing image fails before touching the site" "1" "$?"
check "B untouched" "$B/$B" "$(cur)/$(running)"

bash "$D" rollback 2>/dev/null; check "manual rollback succeeds" "0" "$?"
check "rolled back to A" "$A/$A" "$(cur)/$(running)"

bash "$D" rollback "$B" 2>/dev/null; check "rollback to a specific release" "$B" "$(running)"

bash "$D" deploy "$E" 2>/dev/null; bash "$D" deploy "$F" 2>/dev/null
hist="$(tr '\n' ' ' <"$WORK/app/state/history" | sed 's/ $//')"
check "history = last 3 releases" "$B $E $F" "$hist"
check "old image A pruned" "1" "$(grep -cx "rm $A" "$SIM/removed")"
check "images kept = history" "$(sort <<<"$(printf '%s\n' $B $E $F)")" "$(sort "$SIM/images")"

# Input validation and forced-command parsing
bash "$D" deploy "abc" 2>/dev/null; check "short sha rejected" "2" "$?"
bash "$D" deploy "$A;rm -rf /" 2>/dev/null; check "injection rejected" "2" "$?"
SSH_ORIGINAL_COMMAND="sh -c id" bash "$D" 2>/dev/null; check "forced command: unknown command rejected" "2" "$?"
SSH_ORIGINAL_COMMAND="deploy $A extra" bash "$D" 2>/dev/null; check "forced command: extra args rejected" "2" "$?"
SSH_ORIGINAL_COMMAND="deploy $A" bash "$D" 2>/dev/null; check "forced command: deploy works" "$A" "$(running)"
check "every compose call is scoped to project 'portfolio'" "0" "$(grep 'docker compose' "$SIM/calls" | grep -vc -- '-p portfolio')"
check "only images of the portfolio repo were removed" "0" "$(grep 'image rm' "$SIM/calls" | grep -vc 'ghcr.io/0marsheta/portfolio:')"

echo "deploy.sh: $pass passed, $fail failed"
[[ $fail -eq 0 ]]
