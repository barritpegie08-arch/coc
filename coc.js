const express = require("express");
const path = require("path");
const fs = require("fs");

// ---------------------------------------------------------------------------
// Minimal .env loader (no external dependency).
// Production hosting platforms (Render, Railway, etc.) inject environment
// variables directly, so this file only matters for local development.
// Real environment variables always take precedence over values in .env.
// ---------------------------------------------------------------------------
try {
  const envPath = path.join(__dirname, ".env");
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const raw of lines) {
    const match = raw.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!match) continue;
    const [, key, value] = match;
    if (process.env[key] === undefined) {
      process.env[key] = value.replace(/^["']|["']$/g, "");
    }
  }
} catch {
  // No .env file present — production environment variables are used instead.
}

const app = express();
const PORT = process.env.PORT || 3000;

// Token comes from the environment, never hardcoded in source.
const COC_TOKEN = process.env.COC_TOKEN;
// Official endpoint by default; can be overridden with a community proxy.
const COC_BASE_URL = process.env.COC_BASE_URL || "https://api.clashofclans.com/v1";

app.use(express.static(path.join(__dirname, "public")));

// Simple health check so hosts (Render, etc.) can verify the service is up.
app.get("/health", (_req, res) => {
  res.json({ ok: true, tokenConfigured: Boolean(COC_TOKEN) });
});

app.get("/player/:tag", async (req, res) => {
  if (!COC_TOKEN) {
    return res.status(500).json({
      error:
        "COC_TOKEN is not configured. Put it in a local .env file or in the hosting platform's environment variables.",
    });
  }

  try {
    const cleanTag = req.params.tag.replace(/^#/, "").trim();
    const encodedTag = encodeURIComponent(`#${cleanTag}`);

    const response = await fetch(`${COC_BASE_URL}/players/${encodedTag}`, {
      headers: {
        Authorization: `Bearer ${COC_TOKEN}`,
        Accept: "application/json",
      },
    });

    const data = await response.json().catch(() => ({}));

    // Pass through upstream problems (403 IP not whitelisted, 404 bad tag,
    // 429 rate limit, 5xx) as JSON instead of letting the client crash.
    if (!response.ok) {
      return res.status(response.status).json({
        error: data.message || `Clash of Clans API returned ${response.status}`,
        status: response.status,
      });
    }

    res.json(data);
  } catch (err) {
    console.error("Player lookup failed:", err);
    res.status(500).json({
      error: "Could not reach the Clash of Clans API.",
      detail: String((err && err.message) || err),
    });
  }
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
  if (!COC_TOKEN) {
    console.warn(
      "WARNING: COC_TOKEN is missing. Create a .env file locally or set it in the host environment variables."
    );
  }
});
