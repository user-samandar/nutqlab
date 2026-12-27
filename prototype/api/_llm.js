/* Shared call to an OpenAI-compatible provider. Files that start with "_" are not
   served as functions. Secrets come from the environment only. */

/* The list of models to ask, in order. Each provider is one group of variables:
   LLM_API_KEY / LLM_BASE_URL / LLM_MODEL, then LLM2_..., LLM3_... for other providers.
   A MODEL variable may itself list several models of that provider, separated by commas.
   LLM_ORDER (optional) reorders them by name, for example "llama-3.3-70b,gemini-3.5-flash-lite". */
function models() {
  const out = [];
  ["LLM", "LLM2", "LLM3"].forEach(function (p) {
    const key = process.env[p + "_API_KEY"], base = String(process.env[p + "_BASE_URL"] || "").replace(/\/+$/, "");
    if (!key || !base) return;
    String(process.env[p + "_MODEL"] || "").split(",").map(function (m) { return m.trim(); }).filter(Boolean).forEach(function (m) {
      out.push({ name: m, key: key, base: base });
    });
  });
  const want = String(process.env.LLM_ORDER || "").split(",").map(function (m) { return m.trim(); }).filter(Boolean);
  if (want.length) out.sort(function (x, y) { const i = want.indexOf(x.name), j = want.indexOf(y.name); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j); });
  return out.slice(0, 5);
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

async function askModel(m, system, user, opt) {
  const r = await fetch(m.base + "/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + m.key },
    body: JSON.stringify({
      model: m.name, temperature: opt.temperature,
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
function round(order, system, user, opt) {
  return new Promise(function (resolve, reject) {
    let next = 0, running = 0, done = false, last = new Error("provider");
    const timers = [];
    function launch() {
      if (done || next >= order.length) return;
      const model = order[next++]; running++;
      if (next < order.length) timers.push(setTimeout(launch, opt.stagger));
      askModel(model, system, user, opt).then(function (data) {
        if (done) return;
        done = true; timers.forEach(clearTimeout); resolve({ data: data, model: model.name });
      }, function (e) {
        running--; last = e;
        console.error("model " + model.name + " failed:", e && e.message);
        if (done) return;
        if (next < order.length) launch();
        else if (running === 0) { done = true; timers.forEach(clearTimeout); reject(last); }
      });
    }
    launch();
  });
}

/* Free tiers answer "busy" in bursts. When every model failed and time is left before
   opt.deadline (a clock time in ms), the whole list is asked once more after a short pause. */
async function ask(order, system, user, opt) {
  opt = Object.assign({ temperature: 0, timeout: 20000, stagger: 6000, rounds: 2, deadline: 0 }, opt || {});
  let last;
  for (let r = 0; r < opt.rounds; r++) {
    const o = Object.assign({}, opt);
    if (opt.deadline) {
      const left = opt.deadline - Date.now();
      if (left < 6000) break;
      o.timeout = Math.min(opt.timeout, left - 1000);
    }
    try { return await round(order, system, user, o); }
    catch (e) { last = e; if (e.status && [404, 429, 500, 503].indexOf(e.status) < 0) break; }
    await new Promise(function (z) { setTimeout(z, 1500); });
  }
  throw last || new Error("provider");
}

function configured() { return models().length > 0; }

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
