#!/usr/bin/env bash
# Portfolio deploy / rollback — runs ON the VPS as /opt/portfolio/deploy.sh.
#
# GitHub Actions calls it over SSH with a key that is locked to this script in authorized_keys:
#   restrict,command="/opt/portfolio/deploy.sh" ssh-ed25519 AAAA... github-actions-portfolio
# so the CI key can run ONLY these commands, nothing else on the server:
#
#   deploy <commit-sha>     pull ghcr.io/…/portfolio:<sha>, start it, health-check it,
#                           and automatically switch back to the previous release if it fails
#   rollback [<commit-sha>] switch to the previous release (or a specific earlier one)
#   status                  show current/previous release and container health
#
# It only ever touches the Docker Compose project "portfolio" and images of $IMAGE.
# It never touches n8n, Caddy or any other container.
set -euo pipefail
umask 027

APP_DIR="${APP_DIR:-/opt/portfolio}"
# Optional overrides (e.g. HOST_PORT=8081), owned by root so the CI key can't change them.
if [[ -f "$APP_DIR/deploy.conf" ]]; then source "$APP_DIR/deploy.conf"; fi
IMAGE="${IMAGE:-ghcr.io/0marsheta/portfolio}"
HOST_PORT="${HOST_PORT:-8080}"
KEEP="${KEEP:-5}"                       # releases kept locally for instant rollback
HEALTH_TRIES="${HEALTH_TRIES:-30}"
HEALTH_DELAY="${HEALTH_DELAY:-2}"
STATE="$APP_DIR/state"
COMPOSE=(docker compose -p portfolio -f "$APP_DIR/compose.yaml" --env-file "$APP_DIR/release.env")

# Arguments come from SSH_ORIGINAL_COMMAND when run as a forced command, else from the command line.
if [[ -n "${SSH_ORIGINAL_COMMAND:-}" ]]; then
  read -r -a ARGS <<<"$SSH_ORIGINAL_COMMAND"
else
  ARGS=("$@")
fi
CMD="${ARGS[0]:-status}"
ARG="${ARGS[1]:-}"
if (( ${#ARGS[@]} > 2 )); then echo "error: too many arguments" >&2; exit 2; fi

log() { printf '%s %s\n' "$(date -u +%FT%TZ)" "$*" | tee -a "$STATE/deploy.log" >&2; }
valid_sha() { [[ "$1" =~ ^[0-9a-f]{40}$ ]]; }
current() { cat "$STATE/current" 2>/dev/null || true; }
previous() { cat "$STATE/previous" 2>/dev/null || true; }

mkdir -p "$STATE"
touch "$STATE/history"

# One deploy at a time.
if command -v flock >/dev/null 2>&1; then
  exec 9>"$STATE/.lock"
  flock -w 120 9 || { echo "error: another deploy is running" >&2; exit 75; }
fi

[[ -f "$APP_DIR/compose.yaml" ]] || { echo "error: $APP_DIR/compose.yaml missing" >&2; exit 1; }
[[ -f "$APP_DIR/portfolio.env" ]] || { echo "error: $APP_DIR/portfolio.env missing" >&2; exit 1; }

# Start the given release and wait until /healthz answers with that exact release.
start_release() {
  local sha="$1"
  printf 'IMAGE=%s\nIMAGE_TAG=%s\nHOST_PORT=%s\n' "$IMAGE" "$sha" "$HOST_PORT" >"$APP_DIR/release.env"
  "${COMPOSE[@]}" up -d --no-build --pull never web >&2
  local i body
  for ((i = 1; i <= HEALTH_TRIES; i++)); do
    body="$(curl -fsS --max-time 3 "http://127.0.0.1:$HOST_PORT/healthz" 2>/dev/null || true)"
    if [[ "$body" == *"\"release\":\"$sha\""* ]]; then return 0; fi
    sleep "$HEALTH_DELAY"
  done
  return 1
}

record() {
  local sha="$1" cur
  cur="$(current)"
  if [[ -n "$cur" && "$cur" != "$sha" ]]; then printf '%s\n' "$cur" >"$STATE/previous"; fi
  printf '%s\n' "$sha" >"$STATE/current"
  { grep -vx "$sha" "$STATE/history" || true; printf '%s\n' "$sha"; } >"$STATE/history.tmp"
  tail -n "$KEEP" "$STATE/history.tmp" >"$STATE/history"
  rm -f "$STATE/history.tmp"
}

# Delete local images of this repo that are not among the last $KEEP releases. Nothing else.
prune() {
  local tag
  while read -r tag; do
    [[ -z "$tag" || "$tag" == "<none>" ]] && continue
    if ! grep -qx "$tag" "$STATE/history"; then docker image rm "$IMAGE:$tag" >/dev/null 2>&1 || true; fi
  done < <(docker image ls "$IMAGE" --format '{{.Tag}}')
}

case "$CMD" in
  deploy)
    valid_sha "$ARG" || { echo "usage: deploy <40-char commit sha>" >&2; exit 2; }
    log "deploy $ARG: pulling"
    docker pull --quiet "$IMAGE:$ARG" >&2
    before="$(current)"
    if start_release "$ARG"; then
      record "$ARG"
      prune
      log "deploy $ARG: healthy, live"
      exit 0
    fi
    log "deploy $ARG: FAILED health check"
    if [[ -n "$before" ]] && start_release "$before"; then
      log "deploy $ARG: rolled back to $before"
    else
      log "deploy $ARG: no healthy previous release to return to; site may be down"
    fi
    exit 1
    ;;

  rollback)
    target="${ARG:-$(previous)}"
    valid_sha "$target" || { echo "error: no previous release recorded (or invalid sha)" >&2; exit 2; }
    [[ "$target" == "$(current)" ]] && { echo "already on $target" >&2; exit 0; }
    if ! docker image inspect "$IMAGE:$target" >/dev/null 2>&1; then docker pull --quiet "$IMAGE:$target" >&2; fi
    before="$(current)"
    log "rollback to $target: starting"
    if start_release "$target"; then
      record "$target"
      log "rollback to $target: healthy, live"
      exit 0
    fi
    log "rollback to $target: FAILED health check"
    if [[ -n "$before" ]]; then start_release "$before" || true; fi
    exit 1
    ;;

  status)
    echo "current:  $(current)"
    echo "previous: $(previous)"
    echo "kept:     $(tr '\n' ' ' <"$STATE/history")"
    docker inspect -f 'container: {{.Name}} {{.State.Status}} health={{if .State.Health}}{{.State.Health.Status}}{{else}}n/a{{end}}' portfolio-web 2>/dev/null || echo "container: not running"
    curl -fsS --max-time 3 "http://127.0.0.1:$HOST_PORT/healthz" 2>/dev/null && echo || echo "healthz: no answer"
    ;;

  *)
    echo "usage: deploy <sha> | rollback [<sha>] | status" >&2
    exit 2
    ;;
esac
