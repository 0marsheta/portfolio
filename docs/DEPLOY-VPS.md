# Deploying to the Contabo VPS (next to n8n)

> **PAUSED (2026-11-29).** The VPS belongs to the course instructor and there's no root access, so the site is hosted on **Cloudflare**: see [DEPLOY-CLOUDFLARE.md](DEPLOY-CLOUDFLARE.md). This guide and its files stay for a future server of your own. `deploy-vps.yml` runs only by hand.

The portfolio runs on the VPS as **one small Docker container** behind the existing **Caddy**. That container serves the static site **and** `/api/contact`. n8n keeps running exactly as it is.

**Status:** everything here is built and tested **locally**. **Nothing has been changed on the server.** Each step marked 🔐 is a server or account change that **you** do (or approve).

---

## 1. How it fits together

```
Visitor ──HTTPS──▶ Caddy (existing, auto-HTTPS)
                     ├─ n8n host            → n8n            (unchanged)
                     └─ portfolio hostname  → 127.0.0.1:8080 → container "portfolio-web"
                                                                ├─ static site (dist/)
                                                                └─ POST /api/contact ──HTTPS──▶ n8n webhook
                                                                     (X-Webhook-Secret, salted IP hash)
```

| Piece | File | Notes |
| --- | --- | --- |
| Server | `server/server.mjs` | Zero dependencies. Serves `dist/` from an in-memory index (no path traversal possible), same headers as `vercel.json`, clean URLs, `/healthz` |
| Contact API | `api/contact.ts` | **The same code** as on Vercel: validation, honeypot, same-origin check, rate limit (5 / 10 min / IP), salted IP hash, `X-Webhook-Secret`, 10 s timeout |
| Image | `Dockerfile` | Built in GitHub Actions; runtime is `node:24-alpine`, non-root, no secrets inside |
| Container | `deploy/vps/compose.yaml` | Own Compose project `portfolio`; read-only filesystem; all capabilities dropped; 192 MB RAM / 0.5 CPU / 100 processes max; log rotation; port bound to **127.0.0.1 only** |
| Secrets | `/opt/portfolio/portfolio.env` (server only) | Template: `deploy/vps/portfolio.env.example` |
| HTTPS | `deploy/vps/Caddyfile.portfolio` | One new site block, appended. HSTS, compression, 32 KB body limit on the API, no access logs (they'd store raw IPs) |
| Deploys | `.github/workflows/deploy-vps.yml` + `deploy/vps/deploy.sh` | Test → build image → SSH with a key that can **only** run `deploy.sh` |
| Preflight | `deploy/vps/preflight.sh` | Read-only server report |

**What protects n8n:**
- Separate Compose project, directory (`/opt/portfolio`), network and user. No shared volumes.
- `deploy.sh` only runs `docker compose -p portfolio …` and only deletes images of `ghcr.io/0marsheta/portfolio`. Tests check both.
- The container can use at most 192 MB RAM and half a CPU, so it can't starve n8n.
- The contact API talks to n8n through its **public HTTPS webhook**, the same path as before. It never joins n8n's Docker network.
- The only shared piece is Caddy: one site block is **appended**, validated, then gracefully reloaded. n8n doesn't restart.

---

## 2. Decide the address (needed before anything else)

| Option | Verdict |
| --- | --- |
| **A (sub)domain you own**, e.g. `omarsheta.com` or `portfolio.<your-domain>` → DNS A record to the VPS IP | ✅ **Recommended.** Caddy gets a certificate automatically |
| A sub-path on the n8n host (`https://vmi3593541.contaboserver.net/portfolio`, `BASE_PATH=/portfolio`) | ⚠️ Works technically (the server and tests support `BASE_PATH`), but **not recommended**: the site would share an origin with the n8n editor. Any script bug on the site could then act with your n8n login cookie. It also looks unprofessional to clients |

A domain costs about $10/year. If you buy one, also update `SITE_URL` (below), rebuild the CV with the URL, and update the README links.

---

## 3. Check the server first (read-only, 5 min)

From your PC:
```powershell
scp deploy/vps/preflight.sh root@<vps>:/tmp/
```
On the VPS:
```bash
sudo bash /tmp/preflight.sh portfolio.example.com > /tmp/preflight.txt; less /tmp/preflight.txt
```
It changes nothing and prints no secrets. Read it before sharing (it shows the server IP and container names). What to look for:

| Check | Need |
| --- | --- |
| Free RAM | ≥ 300 MB free (container max 192 MB) |
| Free disk | ≥ 2 GB (each image ~60 MB; 5 kept) |
| Docker Engine / Compose | Engine ≥ 24, Compose plugin ≥ 2.20 |
| How Caddy runs | **systemd** → use the snippet as is. **Docker** → see §8 |
| Caddy version | ≥ 2.6 (it replaces visitor-sent `X-Forwarded-For`) |
| Port 8080 | Free. Otherwise put `HOST_PORT=<free port>` in `/opt/portfolio/deploy.conf` (owner root, mode 640) and use that port in the Caddy block |
| Firewall | Only 22, 80, 443 open from outside |
| SSH | `passwordauthentication no`, `permitrootlogin prohibit-password` or `no` |
| GHCR | Reachable (401 is fine) |
| n8n containers | Note their names and memory use (baseline before the portfolio) |

---

## 4. GitHub setup (10 min) 🔐

1. **Repo → Settings → Secrets and variables → Actions → Variables:**
   - `SITE_URL` = `https://portfolio.example.com` (your real address)
   - `BASE_PATH`: leave unset (only for the sub-path option)
   - `VPS_DEPLOY_ENABLED`: **leave unset for now** (§7 turns it on)
2. Push to `main` (or Actions → *Deploy to VPS* → Run workflow). The workflow tests everything, builds `ghcr.io/0marsheta/portfolio:<commit>`, and smoke-tests the image. The deploy job is skipped.
3. **Image visibility:** GitHub → your profile → **Packages** → `portfolio` → Package settings → **Change visibility → Public**. The image holds only the public site. *(If you'd rather keep it private: create a fine-grained token with `read:packages` only and run `docker login ghcr.io` on the server as `portfolio-deploy`.)*

## 5. Server setup (15 min) 🔐 needs your approval

On the VPS, as root. Nothing here touches n8n or Caddy.

```bash
# A dedicated deploy user (no password, no shell login for the CI key, see authorized_keys below)
adduser --disabled-password --gecos "" portfolio-deploy
usermod -aG docker portfolio-deploy          # docker access = root-equivalent; that's why the key is locked to deploy.sh

install -d -m 750 -o root -g portfolio-deploy /opt/portfolio
install -d -m 770 -o root -g portfolio-deploy /opt/portfolio/state
# copy from your PC first:  scp deploy/vps/compose.yaml deploy/vps/deploy.sh root@<vps>:/tmp/
install -m 640 -o root -g portfolio-deploy /tmp/compose.yaml /opt/portfolio/compose.yaml
install -m 750 -o root -g portfolio-deploy /tmp/deploy.sh    /opt/portfolio/deploy.sh
install -m 660 -o root -g portfolio-deploy /dev/null          /opt/portfolio/release.env

# The secret file: type the values yourself, never paste them into chat or Git
install -m 640 -o root -g portfolio-deploy /dev/null /opt/portfolio/portfolio.env
nano /opt/portfolio/portfolio.env     # content: see deploy/vps/portfolio.env.example
```

`CONTACT_WEBHOOK_SECRET` is the **same** value as the n8n Header Auth credential "Portfolio webhook secret". If you no longer have it, create a new secret and update **both** the n8n credential and this file.

**CI key** (on your PC, PowerShell):
```powershell
ssh-keygen -t ed25519 -N '""' -C github-actions-portfolio -f $HOME\.ssh\portfolio-deploy
```
On the VPS, put the **public** key in `/home/portfolio-deploy/.ssh/authorized_keys` (mode 600, owner `portfolio-deploy`), **prefixed** like this, on one line:
```
restrict,command="/opt/portfolio/deploy.sh" ssh-ed25519 AAAA…your-public-key… github-actions-portfolio
```
`restrict` turns off shells, port forwarding and terminals; `command=` means the key can only run `deploy.sh`, whatever the client asks for.

**GitHub → Settings → Secrets and variables → Actions → Secrets:**

| Secret | Value |
| --- | --- |
| `VPS_HOST` | the server's hostname or IP |
| `VPS_USER` | `portfolio-deploy` |
| `VPS_SSH_KEY` | contents of `portfolio-deploy` (the **private** key file). Then delete the private key from your PC, or keep it in your password manager |
| `VPS_KNOWN_HOSTS` | output of `ssh-keyscan -t ed25519 <vps-host>` (run on your PC). Compare its fingerprint with `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub` run on the server, so nobody can impersonate the server |

**Optional:** Settings → Environments → `production` → **Required reviewers: you**. Then every deploy waits for your click.

## 6. HTTPS through Caddy (10 min) 🔐 needs your approval

1. DNS: an **A** record for your hostname → the VPS IPv4 (and AAAA if the VPS has IPv6). Wait until `nslookup <hostname>` shows it.
2. Back up and append (systemd Caddy):
   ```bash
   cp /etc/caddy/Caddyfile /etc/caddy/Caddyfile.bak-$(date +%F)
   cat /tmp/Caddyfile.portfolio >> /etc/caddy/Caddyfile        # after replacing portfolio.example.com
   caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile && systemctl reload caddy
   ```
   If `validate` fails, nothing is reloaded. Restore the backup and send me the error.
3. Check n8n still works (open the editor; `curl -s -o /dev/null -w "%{http_code}" -X POST https://<n8n-host>/webhook/portfolio-contact` → **403**).

## 7. First deploy, then automatic deploys 🔐

1. First deploy by hand on the server (use the commit SHA that Actions built, 40 characters):
   ```bash
   sudo -u portfolio-deploy /opt/portfolio/deploy.sh deploy <sha>
   sudo -u portfolio-deploy /opt/portfolio/deploy.sh status
   ```
2. Check that the container reaches n8n **without sending the secret** (expects **403**):
   ```bash
   docker exec portfolio-web node -e "fetch(process.env.CONTACT_WEBHOOK_URL,{method:'POST'}).then(r=>console.log(r.status))"
   ```
3. Open `https://<hostname>`: home, a case study, CV download, light/dark.
4. **Real message** through the form with your own email. Expect the success message, the Gmail notification and a `Submissions` row with status `accepted`. This is the first proof of the path **with** the real secret.
5. Set the repository variable `VPS_DEPLOY_ENABLED` = `true`. From now on every push to `main` is tested, built and deployed automatically.

---

## Rollback

| Situation | What happens / what to do |
| --- | --- |
| New release doesn't answer `/healthz` with its own version within ~60 s | **Automatic:** `deploy.sh` switches back to the previous release and the workflow fails (you get GitHub's email) |
| A release is healthy but looks wrong | Actions → **Deploy to VPS** → Run workflow → paste an earlier commit SHA. No rebuild; takes ~20 s |
| From the server | `sudo -u portfolio-deploy /opt/portfolio/deploy.sh rollback` (previous) or `… rollback <sha>` |
| Contact form misbehaving | n8n → turn **[Portfolio] Contact · Webhook** off. The form then shows an error with your email address, so visitors can still reach you |
| Take the site offline completely | `docker compose -p portfolio -f /opt/portfolio/compose.yaml down` and remove the site block from the Caddyfile (restore the backup), then `systemctl reload caddy`. n8n is unaffected |

The last 5 releases stay on the server for instant rollback; older ones are removed automatically (only this repo's images).

---

## 8. If Caddy runs in Docker

A Caddy container can't reach the host's `127.0.0.1:8080`. Instead:
1. Add the external network `portfolio_edge` to the Caddy service in **its** compose file:
   ```yaml
   services:
     caddy:
       networks: [default, portfolio_edge]   # keep its existing networks
   networks:
     portfolio_edge:
       external: true
   ```
   This is a change to the n8n/Caddy stack, so it needs your approval. The network must exist first: run the first deploy (§7.1) before recreating Caddy.
2. In the site block, use `reverse_proxy portfolio-web:8080`.
3. Recreate only Caddy: `docker compose up -d caddy` in its folder. n8n's container is not recreated, as long as only the Caddy service changed.

## 9. Local development and tests

```powershell
npm run dev            # site + contact API (reads CONTACT_* from .env)
npm run test:server    # 25 tests: static serving, traversal, headers, contact API against a fake n8n, IP spoofing
npm run test:deploy    # 21 tests: deploy.sh with stubbed docker (auto-rollback, pruning, forced-command lockdown)
npm run build; $env:PORT=8099; npm run start:vps   # run the production server locally on http://localhost:8099
```
