/* Accounts without passwords, stars and the leaderboard.

   A learner picks a display name. The server answers with an id and a secret that the browser
   keeps; together they are the "account code" for signing in on another device. The server
   stores only a hash of the secret. No e-mail, phone or real name is asked for.

   POST {action, ...}:
     register {name}                 -> {id, secret, profile}
     login    {code}                 -> {id, secret, profile}      code = id.secret
     tgcode   {code}                 -> {id, secret, profile}      one-time code from the bot
     me       {id, secret}           -> {profile}
     sync     {id, secret, add, done}-> {profile}                  add = stars earned since last sync
     board    {period, id?}          -> {top, rank, stars, total}  period = day | week | all
     hide     {id, secret, hide}     -> {profile}                  stay off the leaderboard
     tglink   {id, secret}           -> {url}                      one-time link to the Telegram bot
     delete   {id, secret}           -> {ok}                       removes everything about the account

   Stars are counted in the browser, so a determined person can inflate them. Limits here keep
   that small: at most 30 stars per sync, 20 syncs a minute, 500 stars a day. */

const C = require("../content.js");
const L = require("./_llm.js");
const DB = require("./_store.js");

const MAX_ADD = 30, DAY_CAP = 500;
const perIp = L.limiter(40), perIpNew = L.limiter(4), perUser = L.limiter(20);
const NAME = /^[\p{L}\p{N}][\p{L}\p{N} _.'ʻʼ-]{1,19}$/u;
const BAD = ["admin", "nutqlab", "moderator", "support"];

function cleanName(raw) { return String(raw || "").replace(/\s+/g, " ").trim(); }
function nameKey(name) { return "name:" + name.toLowerCase().replace(/ё/g, "е"); }
function validKeys() { const s = new Set(); C.ORDER.forEach(function (k) { ["A1", "A2", "B1"].forEach(function (l) { s.add(k + "-" + l); }); }); ["spot", "order", "type", "sinov"].forEach(function (k) { ["A1", "A2", "B1"].forEach(function (l) { s.add(k + "-" + l); }); }); return s; }
const KEYS = validKeys();

async function load(id, secret) {
  if (!/^[A-Za-z0-9_-]{8,40}$/.test(String(id || "")) || !secret) return null;
  const u = DB.hash(await DB.one("HGETALL", "user:" + id));
  if (!u.name || !u.hash || !DB.same(u.hash, DB.sha(secret))) return null;
  u.id = id; return u;
}
async function profile(u) {
  const r = await DB.run([["SMEMBERS", "user:" + u.id + ":done"], ["HGETALL", "user:" + u.id],
    ["ZREVRANK", DB.boardKey("day"), u.id], ["ZREVRANK", DB.boardKey("week"), u.id], ["ZREVRANK", DB.boardKey("all"), u.id], ["ZSCORE", DB.boardKey("day"), u.id]]);
  const h = DB.hash(r[1]), place = function (x) { return x === null || x === undefined ? 0 : x + 1; };
  return { name: h.name, stars: parseInt(h.stars, 10) || 0, today: parseInt(r[5], 10) || 0, done: r[0] || [], hide: h.hide === "1", tg: !!h.tg,
    rank: { day: place(r[2]), week: place(r[3]), all: place(r[4]) } };
}

async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "method" });
  if (!L.sameOrigin(req)) return res.status(403).json({ error: "origin" });
  if (!DB.configured()) return res.status(503).json({ error: "no_store" });
  const b = req.body && typeof req.body === "object" ? req.body : {};
  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
  if (perIp(ip)) return res.status(429).json({ error: "slow_down" });

  try {
    if (b.action === "board") {
      const period = ["day", "week", "all"].indexOf(b.period) >= 0 ? b.period : "day";
      return res.status(200).json(await DB.board(period, /^[A-Za-z0-9_-]{8,40}$/.test(String(b.id || "")) ? b.id : "", 20));
    }

    if (b.action === "register") {
      const name = cleanName(b.name);
      if (!NAME.test(name) || BAD.indexOf(name.toLowerCase()) >= 0) return res.status(400).json({ error: "name" });
      if (perIpNew(ip)) return res.status(429).json({ error: "slow_down" });
      const id = DB.token(9), secret = DB.token(18);
      const taken = await DB.one("SET", nameKey(name), id, "NX");
      if (taken !== "OK") return res.status(409).json({ error: "taken" });
      await DB.run([["HSET", "user:" + id, "name", name, "hash", DB.sha(secret), "stars", 0, "created", DB.dayKey()]]);
      return res.status(200).json({ id: id, secret: secret, profile: await profile({ id: id }) });
    }

    if (b.action === "login") {
      const parts = String(b.code || "").trim().split(".");
      const u = parts.length === 2 ? await load(parts[0], parts[1]) : null;
      if (!u) return res.status(401).json({ error: "code" });
      return res.status(200).json({ id: u.id, secret: parts[1], profile: await profile(u) });
    }

    // A one-time code from the bot's /sayt command signs the browser in to the chat's account.
    if (b.action === "tgcode") {
      const code = String(b.code || "");
      const id = /^[A-Za-z0-9_-]{10,40}$/.test(code) ? await DB.one("GET", "tgcode:" + code) : null;
      if (!id) return res.status(401).json({ error: "code" });
      const secret = DB.token(18);
      await DB.run([["DEL", "tgcode:" + code], ["HSET", "user:" + id, "hash", DB.sha(secret)]]);
      return res.status(200).json({ id: id, secret: secret, profile: await profile({ id: id }) });
    }

    const u = await load(b.id, b.secret);
    if (!u) return res.status(401).json({ error: "auth" });
    if (perUser(u.id)) return res.status(429).json({ error: "slow_down" });

    if (b.action === "me") return res.status(200).json({ profile: await profile(u) });

    if (b.action === "sync") {
      const cmds = [];
      let add = Math.max(0, Math.min(MAX_ADD, parseInt(b.add, 10) || 0));
      if (add) {
        const today = parseInt(await DB.one("ZSCORE", DB.boardKey("day"), u.id), 10) || 0;
        add = Math.max(0, Math.min(add, DAY_CAP - today));
        if (add) DB.starCommands(u.id, add, u.hide === "1").forEach(function (c) { cmds.push(c); });
      }
      const done = (Array.isArray(b.done) ? b.done : []).filter(function (k) { return KEYS.has(k); }).slice(0, 80);
      if (done.length) cmds.push(["SADD", "user:" + u.id + ":done"].concat(done));
      if (cmds.length) await DB.run(cmds);
      return res.status(200).json({ added: add, profile: await profile(u) });
    }

    if (b.action === "hide") {
      const hide = !!b.hide, stars = parseInt(u.stars, 10) || 0;
      const cmds = [["HSET", "user:" + u.id, "hide", hide ? "1" : "0"]];
      if (hide) ["day", "week", "all"].forEach(function (p) { cmds.push(["ZREM", DB.boardKey(p), u.id]); });
      else if (stars) cmds.push(["ZADD", DB.boardKey("all"), stars, u.id]);
      await DB.run(cmds);
      return res.status(200).json({ profile: await profile(u) });
    }

    if (b.action === "tglink") {
      const bot = process.env.TELEGRAM_BOT_USERNAME || (await DB.one("GET", "bot:username")) || "";
      if (!process.env.TELEGRAM_BOT_TOKEN || !bot) return res.status(503).json({ error: "no_bot" });
      const code = DB.token(12);
      await DB.one("SET", "tglink:" + code, u.id, "EX", 600);
      return res.status(200).json({ url: "https://t.me/" + bot.replace(/^@/, "") + "?start=" + code });
    }

    if (b.action === "delete") {
      const cmds = [["DEL", "user:" + u.id, "user:" + u.id + ":done", nameKey(u.name)]];
      ["day", "week", "all"].forEach(function (p) { cmds.push(["ZREM", DB.boardKey(p), u.id]); });
      if (u.tg) cmds.push(["DEL", "tg:" + u.tg], ["SREM", "tg:chats", u.tg]);
      await DB.run(cmds);
      return res.status(200).json({ ok: true });
    }

    return res.status(400).json({ error: "action" });
  } catch (e) {
    console.error("user failed:", e && e.message);
    return res.status(502).json({ error: "store" });
  }
}

module.exports = handler;
module.exports.NAME = NAME;
module.exports.BAD = BAD;
module.exports.nameKey = nameKey;
module.exports.cleanName = cleanName;
