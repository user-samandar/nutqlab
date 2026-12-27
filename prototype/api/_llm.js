/* Shared call to an OpenAI-compatible provider. Files that start with "_" are not
   served as functions. Secrets come from the environment only. */

function models() {
  return String(process.env.LLM_MODEL || "").split(",").map(function (m) { return m.trim(); }).filter(Boolean).slice(0, 3);
}

function parseJson(raw) {
  let s = String(raw || "").trim();
  const a = s.indexOf("{"), b = s.lastIndexOf("}");
  if (a >= 0 && b > a) s = s.slice(a, b + 1);
  return JSON.parse(s);
}

async function askModel(model, system, user, opt) {
  const base = String(process.env.LLM_BASE_URL || "").replace(/\/+$/, "");
  const r = await fetch(base + "/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + process.env.LLM_API_KEY },
    body: JSON.stringify({
      model: model, temperature: opt.temperature,
      response_format: { type: "json_object" },
      messages: [{ role: "system", content: system }, { role: "user", content: user }],
    }),
    signal: AbortSignal.timeout(opt.timeout),
  });
  if (!r.ok) {
    let why = ""; try { why = (await r.text()).slice(0, 300); } catch (e) {}
    const err = new Error("provider " + r.status + " " + why.replace(/\s+/g, " ")); err.status = r.status; throw err;
  }
  const j = await r.json();
  return parseJson(j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content);
}

/* Tries the models in the given order; returns {data, model}. */
async function ask(order, system, user, opt) {
  opt = Object.assign({ temperature: 0, timeout: 20000 }, opt || {});
  let last = new Error("provider");
  for (let i = 0; i < order.length; i++) {
    try { return { data: await askModel(order[i], system, user, opt), model: order[i] }; }
    catch (e) {
      last = e;
      console.error("model " + order[i] + " failed:", e && e.message);
      if (e.status && [404, 429, 500, 503].indexOf(e.status) < 0) break;
    }
  }
  throw last;
}

function configured() { return !!(process.env.LLM_API_KEY && process.env.LLM_BASE_URL && models().length); }

/* A small per-instance limiter: n calls per minute for one address. */
function limiter(perMinute) {
  const hits = new Map();
  return function (ip) {
    const now = Date.now(), list = (hits.get(ip) || []).filter(function (t) { return now - t < 60000; });
    if (list.length >= perMinute) { hits.set(ip, list); return true; }
    list.push(now); hits.set(ip, list);
    if (hits.size > 5000) hits.clear();
    return false;
  };
}

function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try { return new URL(origin).host === req.headers.host; } catch (e) { return false; }
}

module.exports = { models: models, ask: ask, configured: configured, limiter: limiter, sameOrigin: sameOrigin, parseJson: parseJson };
