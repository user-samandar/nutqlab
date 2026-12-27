/* Shared call to an OpenAI-compatible provider. Files that start with "_" are not
   served as functions. Secrets come from the environment only. */

function models() {
  return String(process.env.LLM_MODEL || "").split(",").map(function (m) { return m.trim(); }).filter(Boolean).slice(0, 3);
}

/* Models sometimes wrap the JSON in text or add something after it: take the first complete object. */
function parseJson(raw) {
  const s = String(raw || "");
  try { return JSON.parse(s); } catch (e) {}
  const start = s.indexOf("{");
  if (start < 0) throw new Error("no JSON in the answer");
  let depth = 0, inStr = false, esc = false;
  for (let i = start; i < s.length; i++) {
    const ch = s[i];
    if (inStr) { if (esc) esc = false; else if (ch === "\\") esc = true; else if (ch === '"') inStr = false; continue; }
    if (ch === '"') inStr = true;
    else if (ch === "{") depth++;
    else if (ch === "}") { depth--; if (depth === 0) return JSON.parse(s.slice(start, i + 1)); }
  }
  throw new Error("unfinished JSON in the answer");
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

/* Asks the models in the given order and returns {data, model} from the first that answers.
   A model that fails hands over to the next at once; a model that is only slow gets company
   after opt.stagger ms, so one hanging model does not hold the reader up. */
function ask(order, system, user, opt) {
  opt = Object.assign({ temperature: 0, timeout: 20000, stagger: 6000 }, opt || {});
  return new Promise(function (resolve, reject) {
    let next = 0, running = 0, done = false, last = new Error("provider");
    const timers = [];
    function launch() {
      if (done || next >= order.length) return;
      const model = order[next++]; running++;
      if (next < order.length) timers.push(setTimeout(launch, opt.stagger));
      askModel(model, system, user, opt).then(function (data) {
        if (done) return;
        done = true; timers.forEach(clearTimeout); resolve({ data: data, model: model });
      }, function (e) {
        running--; last = e;
        console.error("model " + model + " failed:", e && e.message);
        if (done) return;
        if (next < order.length) launch();
        else if (running === 0) { done = true; timers.forEach(clearTimeout); reject(last); }
      });
    }
    launch();
  });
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
