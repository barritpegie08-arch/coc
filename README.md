# Clash of Clans Player Lookup — Deploy Guide

An Express server that serves the frontend (`public/`) and proxies requests to the
official Clash of Clans API. The API token lives **only on the server**, never in the
browser or in Git.

---

## 1. How the app works

```
Browser (public/index.html + script.js)
        |  fetch("/player/#TAG")
        v
Express server (coc.js)  --  Authorization: Bearer COC_TOKEN  -->  api.clashofclans.com
```

- The browser calls your own server, not Supercell directly.
- The server attaches the secret token and forwards the JSON response back.
- `GET /health` returns `{ "ok": true, "tokenConfigured": true }` for hosting checks.

## 2. Why the token "stops working when you change WiFi" (the real problem)

**The token itself never changes.** A Clash of Clans developer key is locked to the
**IP addresses / CIDR ranges you list when you create it** on
[developer.clashofclans.com](https://developer.clashofclans.com/) (My Account → Create
New Key). When you switch WiFi your public IP changes, so requests arrive from an
address that is not on the list, and Supercell answers:

```json
{ "error": "Invalid authorization: API key does not allow access from IP 49.157.51.90" }
```

This was reproduced locally: the old key allowed only `138.84.100.38`, while this
network's public IP was `49.157.51.90`, hence the 403.

**Permanent fix:** stop calling the API from your laptop. Run the Express server on a
cloud host whose outbound network ranges are fixed, and whitelist those ranges on the
key. Your WiFi then becomes irrelevant. GitHub stores the code; Render runs the server.

> Note: **GitHub Pages cannot run Express/Node** — it only serves static files. That is
> why the server runs on Render (free), while GitHub holds the repository.

## 3. Changes made in this project

| Change | Before | After |
| --- | --- | --- |
| Token storage | Hardcoded JWT in `coc.js` | Read from `COC_TOKEN` env var / local `.env`; `.env` gitignored |
| Start script | `nodemon index.js` (wrong file) | `npm start` → `node coc.js`; `npm run dev` → `nodemon coc.js` |
| Port | Hardcoded 3000 | `process.env.PORT || 3000` (required by hosts like Render) |
| API errors | Unhandled; client crashed on undefined fields | Structured JSON for 403 / 404 / 429 / 5xx; red error message in UI |
| Frontend mapping | Crashed on `data.leagueTier`, missing `clan`, short `labels` | Optional-field guards; correct `league` / `previousLeague` fields; "No Clan" / "Unranked" fallbacks |
| Secrets hygiene | Token committed in source | `.env.example` template; `.gitignore`; new key should be created (see Step 3) |

## 4. Run locally (optional)

1. `npm install`
2. Copy `.env.example` to `.env` and paste your token:
   ```
   COC_TOKEN=eyJ...your-token...
   ```
3. Local API calls still come from your home IP, so add that IP to the key too:
   - Find your public IP: open <https://api.ipify.org>
   - Developer portal → your key → allowed IPs → add e.g. `49.157.51.90/32`
4. `npm run dev`, then open <http://localhost:3000>.

## 5. Deploy: GitHub repository + Render Express service

### Step 1 — Push the code to GitHub

Prerequisites: Git for Windows (<https://git-scm.com/download/win>) or GitHub Desktop;
a GitHub account.

```powershell
cd "C:\Vs Code\html project\Clash of clans"
git init
git add .
git status        # verify .env and node_modules do NOT appear in the list
git commit -m "Clash of Clans player lookup with Express proxy"
```

1. On <https://github.com/new>, create a **Private** repository named e.g.
   `coc-player-lookup` (do **not** add a README or license file).
2. Connect and push:
   ```powershell
   git remote add origin https://github.com/<your-username>/coc-player-lookup.git
   git branch -M main
   git push -u origin main
   ```

Security: the old JWT that was hardcoded in `coc.js` has been visible in source. On the
developer portal, **delete that old key** and create a fresh one in Step 3.

### Step 2 — Create the Render web service (this runs Express)

1. Sign up free at <https://render.com> (Sign in with GitHub makes Step 3 easier).
2. **New → Web Service**, connect your GitHub account and select `coc-player-lookup`.
3. Configure:

   | Setting | Value |
   | --- | --- |
   | Runtime | Node |
   | Build Command | `npm install` |
   | Start Command | `npm start` |
   | Instance Type | Free |

4. Go to the service's **Environment** tab and add:
   - Key: `COC_TOKEN` — Value: the fresh JWT from the developer portal.
   - Do **not** set `PORT` manually; Render injects it and the app reads `process.env.PORT`.
5. Click **Create Web Service** and wait until the build log shows the server started.

### Step 3 — Whitelist Render's fixed outbound ranges (the actual WiFi-independent fix)

1. Render dashboard → your service → **Connect** (top-right) → **Outbound** tab → copy
   the listed CIDR ranges (region-specific; examples: `74.220.48.0/24`,
   `74.220.56.0/24`). These ranges are published and stable for the region.
2. Open <https://developer.clashofclans.com/> → **My Account** → **Create New Key**:
   - Name: `render-coc-proxy`
   - Allowed IP addresses: paste every Render range from the Outbound tab, one entry
     each. Optionally also add your home public IP `/32` for local testing.
3. Create the key, copy the new JWT, paste it into Render's `COC_TOKEN`, then
   **Manual Deploy → Redeploy**.
4. Open `https://<your-service>.onrender.com`, enter a player tag (with `#`, e.g.
   `#2UUG02C0`) and search.

From now on every API call exits Render's fixed ranges, so changing WiFi at home does
not affect the live site.

### Step 4 — Updating later

- Code changes: edit locally → `git add .` → `git commit -m "..."` → `git push`.
  Render auto-deploys on push.
- Token changes: update the `COC_TOKEN` value in Render → **Redeploy**. Never commit
  the token.

## 6. Troubleshooting

| Symptom | Cause / fix |
| --- | --- |
| Red message: `API key does not allow access from IP x.x.x.x` | That caller's egress IP is not on the key. On Render, copy the ranges from the service's **Connect → Outbound** tab and add them to the key, then redeploy. |
| `429` responses | API throttling for the key's tier; reduce search frequency and wait briefly. |
| Site takes ~30–50 s to open the first time | Free Render instances sleep after ~15 min of inactivity and spin up on the next request. |
| Shows "No Clan" / "Unranked" | Normal for players without a clan or with no league; the page now guards these fields instead of crashing. |
| `/health` reports `tokenConfigured: false` | `COC_TOKEN` missing in Render Environment; add it and redeploy. |
| 404 / red message on a bad tag | The tag was mistyped (remember the leading `#`). |

## 7. Alternatives

- Railway, Koyeb, Fly.io deploy the same Node app. Fly.io static egress IPs are a
  paid add-on; Render's published outbound CIDR ranges work on the free tier.
- The server supports an optional `COC_BASE_URL` environment variable (see
  `.env.example`) if you later use a compatible community API proxy that removes IP
  locking; verify that the proxy officially supports Clash of Clans before relying on it.

## 8. File reference

```
Clash of clans/
├── coc.js              # Express server + API proxy
├── package.json        # start: node coc.js ; dev: nodemon coc.js
├── .env                # local secret (gitignored; never committed)
├── .env.example        # template for the real .env / Render env vars
├── .gitignore
└── public/
    ├── index.html
    ├── script.js
    ├── style.css
    └── background.jpg
```
