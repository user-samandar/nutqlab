/* NutqLab's Telegram bot.

   POST            Telegram's webhook (checked by a secret header derived from the bot token).
   GET ?setup=1    points the bot's webhook at this site, sets its menu and remembers its name.
                   Safe to call again; it sets nothing but this site's own address.
   GET ?cron=1     the daily message (word of the day). Sent at most once a day, after 09:00 Tashkent.

   In a private chat the bot can: connect the chat to a site account (/start <code> from the
   site's button), show stars and the leaderboard, give a practice question with buttons
   (a right answer gives one star, up to 20 a day), and check a short Russian text
   (5 a day; the text goes to the AI provider, which /start says).

   Environment: TELEGRAM_BOT_TOKEN (a secret, set in Vercel by the owner). */

const C = require("../content.js");
const L = require("./_llm.js");
const DB = require("./_store.js");
const A = require("./analyze.js");

const BOT_STARS_A_DAY = 20, CHECKS_A_DAY = 5, MAX_TEXT = 700;
const B = { stars: "⭐ Yulduzlarim", top: "🏆 Reyting", drill: "✍️ Mashq", word: "📖 Kun so'zi" };
const KEYBOARD = { keyboard: [[B.drill, B.word], [B.stars, B.top]], resize_keyboard: true };

function token() { return process.env.TELEGRAM_BOT_TOKEN || ""; }
function hookSecret() { return DB.sha("hook:" + token()).slice(0, 48); }
function esc(s) { return String(s).replace(/[&<>]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]; }); }

async function tg(method, payload) {
  const r = await fetch("https://api.telegram.org/bot" + token() + "/" + method, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload || {}), signal: AbortSignal.timeout(8000),
  });
  const j = await r.json().catch(function () { return {}; });
  if (!j.ok) console.error("telegram " + method + " failed:", r.status, j.description || "");
  return j;
}
function say(chat, text, extra) { return tg("sendMessage", Object.assign({ chat_id: chat, text: text, parse_mode: "HTML", disable_web_page_preview: true, reply_markup: KEYBOARD }, extra || {})); }

function wordOfDay() { const n = Math.floor((Date.now() + 5 * 3600000) / 86400000); return C.WORDS[n % C.WORDS.length]; }
function wordText() { const w = wordOfDay(); return "📖 <b>Kun so'zi</b>\n\n<b>" + esc(w[0]) + "</b> — " + esc(w[1]); }

async function userOf(chat) {
  const id = await DB.one("GET", "tg:" + chat);
  if (!id) return null;
  const u = DB.hash(await DB.one("HGETALL", "user:" + id));
  if (!u.name) return null;
  u.id = id; return u;
}

async function boardText(id) {
  const day = await DB.board("day", id, 10), all = await DB.board("all", id, 10);
  function rows(b) { return b.top.length ? b.top.map(function (r, i) { return (i + 1) + ". " + esc(r.name) + " — ★ " + r.stars + (r.me ? "  ← siz" : ""); }).join("\n") : "Hali hech kim yo'q."; }
  return "🏆 <b>Bugun</b>\n" + rows(day) + (day.rank > 10 ? "\n…\n" + day.rank + ". siz — ★ " + day.stars : "") +
    "\n\n🏆 <b>Umumiy</b>\n" + rows(all) + (all.rank > 10 ? "\n…\n" + all.rank + ". siz — ★ " + all.stars : "");
}

function drill(chat) {
  const i = Math.floor(Math.random() * C.BANK.length), b = C.BANK[i];
  return say(chat, "✍️ <b>" + esc(C.CATS[b.c].name) + "</b> · " + b.l + "\n\n" + esc(b.q) + "\n\nBo'sh joyga mos so'zni tanlang:", {
    reply_markup: { inline_keyboard: [b.o.map(function (o, k) { return { text: o, callback_data: "q:" + i + ":" + k }; })] },
  });
}

async function onCallback(q) {
  const chat = q.message && q.message.chat && q.message.chat.id, m = /^q:(\d+):(\d+)$/.exec(q.data || "");
  if (!chat || !m || !C.BANK[+m[1]]) return tg("answerCallbackQuery", { callback_query_id: q.id });
  const b = C.BANK[+m[1]], pick = b.o[+m[2]], ok = pick === b.a;
  let starLine = "";
  if (ok) {
    const u = await userOf(chat);
    if (u) {
      const n = await DB.one("INCR", "botstars:" + chat + ":" + DB.dayKey());
      if (n === 1) await DB.one("EXPIRE", "botstars:" + chat + ":" + DB.dayKey(), 2 * 86400);
      if (n <= BOT_STARS_A_DAY) { await DB.run(DB.starCommands(u.id, 1, u.hide === "1")); starLine = "\n★ +1 yulduz"; }
      else starLine = "\nBugungi bot yulduzlari tugadi (kuniga " + BOT_STARS_A_DAY + " ta). Saytda davom eting.";
    } else starLine = "\nYulduz yig'ish uchun hisobingizni ulang: saytda «Telegramni ulash» tugmasini bosing.";
  }
  const text = "✍️ " + esc(b.q.replace("___", "«" + b.a + "»")) + "\n\n" + (ok ? "✅ To'g'ri!" : "❌ Siz «" + esc(pick) + "» ni tanladingiz. To'g'ri javob: «" + esc(b.a) + "».") +
    "\n\n<i>" + esc(C.CATS[b.c].rule) + "</i>" + starLine;
  await tg("editMessageText", { chat_id: chat, message_id: q.message.message_id, text: text, parse_mode: "HTML",
    reply_markup: { inline_keyboard: [[{ text: "Yana savol", callback_data: "more" }]] } });
  return tg("answerCallbackQuery", { callback_query_id: q.id });
}

async function checkText(chat, text) {
  const n = await DB.one("INCR", "tgcheck:" + chat + ":" + DB.dayKey());
  if (n === 1) await DB.one("EXPIRE", "tgcheck:" + chat + ":" + DB.dayKey(), 2 * 86400);
  if (n > CHECKS_A_DAY) return say(chat, "Bugun botda " + CHECKS_A_DAY + " ta matn tekshirildi. Ko'proq tekshirish uchun saytdagi «Nutq doktori» bo'limiga o'ting.");
  if (!L.configured()) return say(chat, "Sun'iy intellekt hozir ulanmagan.");
  let errors;
  try { errors = A.validate(text, (await L.ask(L.models(), A.checkPrompt(), text, { temperature: 0, timeout: 15000, stagger: 5000, deadline: Date.now() + 40000 })).data); }
  catch (e) { console.error("bot check failed:", e && e.message); return say(chat, "Model hozir band. Birozdan keyin urinib ko'ring."); }
  if (!errors.length) return say(chat, "✅ Grammatik xato topilmadi.");
  return say(chat, "🔎 <b>" + errors.length + " ta xato topildi</b>\n\n" + errors.map(function (e, i) {
    return (i + 1) + ". <s>" + esc(e.orig) + "</s> → <b>" + esc(e.fix[0]) + "</b>\n<i>" + esc((C.CATS[e.cat] || C.CATS.boshqa).name) + "</i>";
  }).join("\n\n") + "\n\nIzohlar va mashqlar saytda: «Nutq doktori».");
}

async function onMessage(msg) {
  const chat = msg.chat.id, text = String(msg.text || "").trim();
  if (msg.chat.type !== "private") return;
  const start = /^\/start(?:@\w+)?(?:\s+(\S+))?$/.exec(text);
  if (start) {
    let hello = "Assalomu alaykum! Bu NutqLab boti: rus tilida yozishni mashq qilish uchun.";
    if (start[1]) {
      const id = await DB.one("GET", "tglink:" + start[1]);
      const u = id ? DB.hash(await DB.one("HGETALL", "user:" + id)) : {};
      if (id && u.name) {
        const cmds = [["HSET", "user:" + id, "tg", String(chat)], ["SET", "tg:" + chat, id], ["SADD", "tg:chats", String(chat)], ["SADD", "tg:daily", String(chat)], ["DEL", "tglink:" + start[1]]];
        if (u.tg && u.tg !== String(chat)) cmds.push(["DEL", "tg:" + u.tg], ["SREM", "tg:chats", u.tg], ["SREM", "tg:daily", u.tg]);
        await DB.run(cmds);
        hello = "✅ <b>" + esc(u.name) + "</b>, hisobingiz ulandi. Endi botdagi to'g'ri javoblar uchun ham yulduz olasiz.";
      } else hello = "Bu havola eskirgan. Saytda «Telegramni ulash» tugmasini qayta bosing.";
    }
    return say(chat, hello + "\n\n✍️ <b>Mashq</b> — tugmali savol\n📖 <b>Kun so'zi</b> — har kuni bitta so'z\n⭐ <b>Yulduzlarim</b> va 🏆 <b>Reyting</b>\n\nRuscha matn yuborsangiz, xatolarini topib beraman (kuniga " + CHECKS_A_DAY +
      " ta). Matn tekshirish uchun sun'iy intellekt xizmatiga (Google Gemini) yuboriladi: unga ism, telefon yoki boshqa shaxsiy ma'lumot yozmang.\n\nKunlik xabarni o'chirish: /stop");
  }
  if (text === "/stop") { await DB.one("SREM", "tg:daily", String(chat)); return say(chat, "Kunlik xabar o'chirildi. Qayta yoqish: /daily"); }
  if (text === "/daily") { await DB.one("SADD", "tg:daily", String(chat)); return say(chat, "Kunlik xabar yoqildi."); }
  if (text === B.drill || text === "/mashq") return drill(chat);
  if (text === B.word || text === "/soz") return say(chat, wordText());
  if (text === B.top || text === "/top") { const u = await userOf(chat); return say(chat, await boardText(u ? u.id : "")); }
  if (text === B.stars || text === "/stars") {
    const u = await userOf(chat);
    if (!u) return say(chat, "Hisob ulanmagan. Saytga kiring, ism tanlang va «Telegramni ulash» tugmasini bosing.");
    const day = await DB.board("day", u.id, 1), all = await DB.board("all", u.id, 1);
    return say(chat, "⭐ <b>" + esc(u.name) + "</b>\nJami: ★ " + (parseInt(u.stars, 10) || 0) + "\nBugun: ★ " + day.stars + (day.rank ? " (" + day.rank + "-o'rin)" : "") + (all.rank ? "\nUmumiy reytingda: " + all.rank + "-o'rin" : ""));
  }
  if (text.charAt(0) === "/") return say(chat, "Bunday buyruq yo'q. Quyidagi tugmalardan foydalaning.");
  if (/[а-яё]/i.test(text) && text.split(/\s+/).length >= 3) {
    if (text.length > MAX_TEXT) return say(chat, "Matn juda uzun. Botda " + MAX_TEXT + " belgigacha, uzunroq matnlar uchun saytdan foydalaning.");
    return checkText(chat, text);
  }
  return say(chat, "Ruscha matn yuboring (kamida uch so'z) yoki quyidagi tugmalardan birini bosing.");
}

async function setup(req) {
  const url = "https://" + req.headers.host + "/api/telegram";
  const hook = await tg("setWebhook", { url: url, secret_token: hookSecret(), allowed_updates: ["message", "callback_query"], drop_pending_updates: true });
  await tg("setMyCommands", { commands: [{ command: "mashq", description: "Tugmali savol" }, { command: "soz", description: "Kun so'zi" }, { command: "stars", description: "Yulduzlarim" }, { command: "top", description: "Reyting" }, { command: "stop", description: "Kunlik xabarni o'chirish" }] });
  const me = await tg("getMe");
  if (me.ok && me.result && me.result.username && DB.configured()) await DB.one("SET", "bot:username", me.result.username);
  return { ok: !!hook.ok, bot: me.ok ? me.result.username : "" };
}

async function daily() {
  const hour = new Date(Date.now() + 5 * 3600000).getUTCHours();
  if (hour < 9) return { sent: 0, why: "early" };
  const first = await DB.one("SET", "sent:" + DB.dayKey(), "1", "NX", "EX", 3 * 86400);
  if (first !== "OK") return { sent: 0, why: "already" };
  const chats = ((await DB.one("SMEMBERS", "tg:daily")) || []).slice(0, 400);
  let sent = 0;
  for (let i = 0; i < chats.length; i += 20) {
    const part = chats.slice(i, i + 20);
    const out = await Promise.all(part.map(function (c) { return say(c, wordText() + "\n\nBugungi mashq uchun «✍️ Mashq» tugmasini bosing."); }));
    for (let k = 0; k < out.length; k++) {
      if (out[k].ok) sent++;
      else if (out[k].error_code === 403) await DB.run([["SREM", "tg:daily", part[k]], ["SREM", "tg:chats", part[k]]]);   // the person blocked the bot
    }
    await new Promise(function (z) { setTimeout(z, 1100); });
  }
  return { sent: sent };
}

async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!token()) return res.status(503).json({ error: "no_bot" });
  if (!DB.configured()) return res.status(503).json({ error: "no_store" });
  try {
    if (req.method === "GET") {
      const q = req.query || {};
      if (q.setup) return res.status(200).json(await setup(req));
      if (q.cron) return res.status(200).json(await daily());
      return res.status(400).json({ error: "what" });
    }
    if (req.method !== "POST") return res.status(405).json({ error: "method" });
    if (!DB.same(req.headers["x-telegram-bot-api-secret-token"] || "", hookSecret())) return res.status(403).json({ error: "secret" });
    const up = req.body && typeof req.body === "object" ? req.body : {};
    if (up.callback_query) { if (up.callback_query.data === "more" && up.callback_query.message) { await drill(up.callback_query.message.chat.id); await tg("answerCallbackQuery", { callback_query_id: up.callback_query.id }); } else await onCallback(up.callback_query); }
    else if (up.message && up.message.chat) await onMessage(up.message);
  } catch (e) { console.error("telegram failed:", e && e.message); }
  // Telegram repeats an update that does not get a 200, so errors are logged, not returned.
  return res.status(200).json({ ok: true });
}

module.exports = handler;
