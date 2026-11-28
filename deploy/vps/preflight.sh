#!/usr/bin/env bash
# READ-ONLY preflight for hosting the portfolio next to n8n. Changes nothing.
# It never prints environment variables, secrets or file contents that could hold them.
#
#   sudo bash preflight.sh portfolio.example.com > preflight.txt
#
# Read preflight.txt before sharing it: it contains your server's public IP and container names.
set -u
HOSTNAME_WANTED="${1:-}"
PORT="${HOST_PORT:-8080}"
section() { printf '\n===== %s =====\n' "$1"; }
have() { command -v "$1" >/dev/null 2>&1; }

section "System"
. /etc/os-release 2>/dev/null && echo "OS: $PRETTY_NAME"
echo "Kernel: $(uname -r)  Arch: $(uname -m)"
echo "CPUs: $(nproc)"
uptime
free -h
swapon --show 2>/dev/null || true

section "Disk"
df -h / /var/lib/docker /opt 2>/dev/null | awk '!seen[$0]++'

section "Docker"
if have docker; then
  docker version --format 'Engine: {{.Server.Version}}  API: {{.Server.APIVersion}}' 2>/dev/null
  docker compose version 2>/dev/null || echo "docker compose plugin: MISSING"
  docker info --format 'Logging driver: {{.LoggingDriver}}  Cgroup: {{.CgroupVersion}}  Root dir: {{.DockerRootDir}}' 2>/dev/null
  [ -f /etc/docker/daemon.json ] && echo "daemon.json present (log rotation settings?)" || echo "daemon.json: none (default logs grow unbounded; the portfolio compose file sets its own limits)"
  echo; echo "Containers (name | image | status | ports | compose project):"
  docker ps -a --format '{{.Names}} | {{.Image}} | {{.Status}} | {{.Ports}} | {{.Label "com.docker.compose.project"}}'
  echo; echo "Resource use right now:"
  docker stats --no-stream --format '{{.Name}}: CPU {{.CPUPerc}}  MEM {{.MemUsage}}' 2>/dev/null
  echo; echo "Networks:"; docker network ls --format '{{.Name}} ({{.Driver}})'
  echo; echo "Compose projects and their files:"
  docker compose ls 2>/dev/null
  echo; echo "Disk used by Docker:"; docker system df 2>/dev/null
else
  echo "docker: NOT INSTALLED"
fi

section "Caddy"
if have systemctl && systemctl list-unit-files 2>/dev/null | grep -q '^caddy'; then
  echo "systemd unit: $(systemctl is-active caddy 2>/dev/null)"
fi
have caddy && caddy version
CADDY_CTR="$(docker ps --format '{{.Names}} {{.Image}}' 2>/dev/null | awk 'tolower($2) ~ /caddy/ {print $1}' | head -1)"
if [ -n "$CADDY_CTR" ]; then
  echo "Caddy runs in Docker: container $CADDY_CTR"
  docker exec "$CADDY_CTR" caddy version 2>/dev/null
  echo "Its networks: $(docker inspect -f '{{range $k, $v := .NetworkSettings.Networks}}{{$k}} {{end}}' "$CADDY_CTR")"
  echo "Its mounts:"; docker inspect -f '{{range .Mounts}}  {{.Source}} -> {{.Destination}}{{"\n"}}{{end}}' "$CADDY_CTR"
fi
for f in /etc/caddy/Caddyfile /opt/*/Caddyfile /root/*/Caddyfile /home/*/*/Caddyfile; do
  [ -f "$f" ] || continue
  echo "Caddyfile: $f (site addresses only, contents not shown)"
  grep -nE '^[^#[:space:]][^{]*\{' "$f" | sed 's/{.*//'
done

section "Ports"
if have ss; then ss -tlnp 2>/dev/null | awk 'NR==1 || /LISTEN/'; fi
if ss -tln 2>/dev/null | grep -q "[:.]$PORT "; then echo ">>> port $PORT is IN USE: set HOST_PORT to a free port"; else echo ">>> port $PORT is free"; fi

section "Firewall"
have ufw && ufw status verbose 2>/dev/null | head -20
have nft && nft list ruleset 2>/dev/null | grep -cE 'dport' | xargs -I{} echo "nftables rules with dport: {}"

section "SSH hardening (effective settings)"
if have sshd; then sshd -T 2>/dev/null | grep -E '^(passwordauthentication|permitrootlogin|pubkeyauthentication|port) '; fi

section "Updates and time"
[ -f /etc/apt/apt.conf.d/20auto-upgrades ] && cat /etc/apt/apt.conf.d/20auto-upgrades || echo "unattended-upgrades: not configured"
have timedatectl && timedatectl 2>/dev/null | grep -E 'Time zone|synchronized'

section "Portfolio prerequisites"
[ -d /opt/portfolio ] && ls -la /opt/portfolio || echo "/opt/portfolio: not created yet"
id portfolio-deploy 2>/dev/null || echo "user portfolio-deploy: not created yet"
echo "Server addresses: $(hostname -I 2>/dev/null)"
if [ -n "$HOSTNAME_WANTED" ]; then
  echo "DNS for $HOSTNAME_WANTED: $(getent ahosts "$HOSTNAME_WANTED" | awk '{print $1}' | sort -u | tr '\n' ' ')"
fi
echo "Outbound to GHCR: $(curl -s -o /dev/null -w '%{http_code}' --max-time 5 https://ghcr.io/v2/ 2>/dev/null) (401 = reachable)"

printf '\nDone. Nothing was changed.\n'
