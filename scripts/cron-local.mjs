// Local dev scheduler. Pings the publish-due hook every minute so scheduled
// posts auto-publish while developing — mirrors what Supabase pg_cron does in
// production. Run alongside `npm run dev`:  node scripts/cron-local.mjs
import { readFileSync } from "node:fs";
import { join } from "node:path";

const PORT = process.env.PORT || 8081;
const HOOK_URL = `http://localhost:${PORT}/api/public/hooks/publish-due`;

// Read CRON_SECRET straight from .env (no dotenv dependency). Resolve from the
// current working directory — `npm run cron:local` runs at the project root.
function readSecret() {
  if (process.env.CRON_SECRET) return process.env.CRON_SECRET;
  try {
    const env = readFileSync(join(process.cwd(), ".env"), "utf8");
    const m = env.match(/^CRON_SECRET="?(.*?)"?\s*$/m);
    return m ? m[1] : "";
  } catch {
    return "";
  }
}

const secret = readSecret();

async function tick() {
  try {
    const res = await fetch(HOOK_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(secret ? { Authorization: `Bearer ${secret}` } : {}),
      },
    });
    const body = await res.json().catch(() => ({}));
    const ts = new Date().toISOString();
    if (res.status !== 200) {
      console.error(ts, `HTTP ${res.status}`, body);
    } else if (body.processed) {
      console.log(ts, "published:", body.results);
    } else {
      console.log(ts, "ok — nothing due");
    }
  } catch (e) {
    console.error("cron tick failed:", e.message);
  }
}

console.log(`[cron-local] polling ${HOOK_URL} every 60s`);
tick();
setInterval(tick, 60_000);
