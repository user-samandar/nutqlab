/* The site's small database: a Redis store reached over HTTPS (Upstash, added to the Vercel
   project from its Storage page, which also fills in the two variables below by itself).
   Only display names, stars and progress are kept: no e-mail, no phone, no texts.

   Environment (either pair): KV_REST_API_URL + KV_REST_API_TOKEN,
                              UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN. */

const crypto = require("crypto");

function creds() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || "";
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || "";
  return url && token ? { url: url.replace(/\/+$/, ""), token: token } : null;
}
function configured() { return !!creds() || !!global.__FAKE_STORE; }

/* Runs several commands in one round trip; returns their results in order. */
async function run(commands) {
  if (global.__FAKE_STORE) return commands.map(function (c) { return global.__FAKE_STORE(c); });
  const c = creds();
  if (!c) throw new Error("store not configured");
  const r = await fetch(c.url + "/pipeline", {
    method: "POST",
    headers: { Authorization: "Bearer " + c.token, "Content-Type": "application/json" },
    body: JSON.stringify(commands),
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw new Error("store " + r.status);
  const out = await r.json();
  return out.map(function (x) { if (x && x.error) throw new Error("store: " + x.error); return x ? x.result : null; });
}
async function one() { return (await run([Array.prototype.slice.call(arguments)]))[0]; }

/* HGETALL comes back as a flat list. */
function hash(list) { const o = {}; if (Array.isArray(list)) for (let i = 0; i + 1 < list.length; i += 2) o[list[i]] = list[i + 1]; else if (list && typeof list === "object") return list; return o; }

/* Dates are counted in Tashkent time (UTC+5, no daylight saving). */
function tashkent(now) { return new Date((now || Date.now()) + 5 * 3600 * 1000); }
function dayKey(now) { return tashkent(now).toISOString().slice(0, 10); }
function weekKey(now) {
  const d = tashkent(now); const day = (d.getUTCDay() + 6) % 7;        // Monday = 0
  d.setUTCDate(d.getUTCDate() - day); return d.toISOString().slice(0, 10); // the week's Monday
}
function boardKey(period, now) { return period === "day" ? "lb:d:" + dayKey(now) : period === "week" ? "lb:w:" + weekKey(now) : "lb:all"; }

function sha(s) { return crypto.createHash("sha256").update(String(s)).digest("hex"); }
function token(bytes) { return crypto.randomBytes(bytes).toString("base64url"); }
function same(a, b) { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); }

/* Adds stars to a user and to the day, week and all-time boards. Hidden users stay off the boards. */
function starCommands(id, add, hidden, now) {
  const cmds = [["HINCRBY", "user:" + id, "stars", add]];
  if (!hidden) {
    cmds.push(["ZINCRBY", boardKey("all", now), add, id]);
    cmds.push(["ZINCRBY", boardKey("day", now), add, id], ["EXPIRE", boardKey("day", now), 3 * 86400]);
    cmds.push(["ZINCRBY", boardKey("week", now), add, id], ["EXPIRE", boardKey("week", now), 15 * 86400]);
  }
  return cmds;
}

/* Top of a board with names: [{name, stars}], plus the asking user's own place. */
async function board(period, id, limit) {
  const key = boardKey(period);
  const res = await run([["ZREVRANGE", key, 0, (limit || 20) - 1, "WITHSCORES"], ["ZREVRANK", key, id || "-"], ["ZSCORE", key, id || "-"], ["ZCARD", key]]);
  const flat = res[0] || [], ids = [], scores = [];
  for (let i = 0; i + 1 < flat.length; i += 2) { ids.push(flat[i]); scores.push(parseInt(flat[i + 1], 10) || 0); }
  const names = ids.length ? await run(ids.map(function (x) { return ["HGET", "user:" + x, "name"]; })) : [];
  const top = ids.map(function (x, i) { return { name: names[i] || "?", stars: scores[i], me: x === id }; }).filter(function (r) { return r.name !== "?"; });
  return { top: top, rank: res[1] === null || res[1] === undefined ? 0 : res[1] + 1, stars: parseInt(res[2], 10) || 0, total: res[3] || 0 };
}

module.exports = { configured: configured, run: run, one: one, hash: hash, dayKey: dayKey, weekKey: weekKey, boardKey: boardKey, sha: sha, token: token, same: same, starCommands: starCommands, board: board };
