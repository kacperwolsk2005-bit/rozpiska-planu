// Rozpiska — backend (Netlify Functions + Netlify Blobs).
//
// Konta trenerów:
// POST /api/auth/register {email, password, name}      -> {token, user, recovery}
// POST /api/auth/login    {email, password}            -> {token, user}
// POST /api/auth/reset    {email, recovery, password}  -> {token, user, recovery}  (nowy kod odzyskiwania)
// POST /api/auth/logout
// GET  /api/me                                          -> {user, plans, templates, videos}
// PUT  /api/me            {templates?, videos?, plans?}
// POST /api/plan/claim?id=ID  (nagłówek X-Coach-Key)    -> przypina stary plan do konta
//
// Plany:
// POST /api/plan                  -> {id, key}   (zalogowany trener staje się właścicielem)
// GET  /api/plan?id=ID            -> {plan, logs, updatedAt, coach}
// PUT  /api/plan?id=ID            -> zapis planu (właściciel albo X-Coach-Key)
// DELETE /api/plan?id=ID
// PUT  /api/log?id=ID             -> wpis podopiecznego

import { getStore } from "@netlify/blobs";

export const config = { path: ["/api/plan", "/api/plan/claim", "/api/log", "/api/me", "/api/auth/register", "/api/auth/login", "/api/auth/reset", "/api/auth/logout"] };

const MAX_BODY = 600_000;
const ID_RE = /^[a-z0-9]{10,32}$/;
const WID_RE = /^[a-zA-Z0-9_-]{1,40}$/;
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;
const SESSION_DAYS = 365, SHORT_SESSION_DAYS = 1;

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const fail = (msg, status) => Object.assign(new Error(msg), { status });
const randomId = (len) => { const abc = "abcdefghijklmnopqrstuvwxyz0123456789"; return Array.from(crypto.getRandomValues(new Uint8Array(len)), (b) => abc[b % abc.length]).join(""); };
const hex = (buf) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
const sha256 = async (t) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)));
async function pbkdf2(password, saltHex) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const salt = Uint8Array.from(saltHex.match(/../g).map((h) => parseInt(h, 16)));
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 100_000 }, key, 256));
}
const newSalt = () => hex(crypto.getRandomValues(new Uint8Array(16)));
const safeEq = (a, b) => { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; };
const recoveryCode = () => { const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; return Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => abc[b % abc.length]).join("").match(/.{4}/g).join("-"); };
const normCode = (c) => String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "");

async function readBody(req) {
  const text = await req.text();
  if (text.length > MAX_BODY) throw fail("Plan jest za duży.", 413);
  if (!text) return {};
  try { return JSON.parse(text); } catch { throw fail("Nieprawidłowe dane.", 400); }
}
function cleanPlan(plan) {
  if (!plan || typeof plan !== "object" || !Array.isArray(plan.workouts)) throw fail("Nieprawidłowy plan.", 400);
  const { logs, ...rest } = plan;
  return rest;
}

export default async (req) => handle(req, getStore({ name: "rozpiska", consistency: "strong" }));

export async function handle(req, store) {
  const url = new URL(req.url);
  const route = url.pathname.replace(/\/+$/, "");
  const id = url.searchParams.get("id") || "";

  const userKey = async (email) => "user/" + (await sha256(email.trim().toLowerCase()));
  const session = async () => {
    const t = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    if (!/^[a-z0-9]{32,64}$/.test(t)) return null;
    const th = await sha256(t);
    const s = await store.get("session/" + th, { type: "json" });
    if (!s || s.exp < Date.now()) return null;
    const u = await store.get(s.uk, { type: "json" });
    return u ? { uk: s.uk, user: u, tokenHash: th } : null;
  };
  const startSession = async (uk, remember = true) => {
    const token = randomId(40);
    await store.setJSON("session/" + (await sha256(token)), { uk, exp: Date.now() + (remember === false ? SHORT_SESSION_DAYS : SESSION_DAYS) * 864e5 });
    return token;
  };
  const pub = (u) => ({ email: u.email, name: u.name });

  try {
    /* ---------- konta ---------- */
    if (route === "/api/auth/register" && req.method === "POST") {
      const b = await readBody(req);
      const email = String(b.email || "").trim().toLowerCase(), name = String(b.name || "").trim().slice(0, 60), pw = String(b.password || "");
      if (!EMAIL_RE.test(email)) throw fail("Podaj poprawny adres e-mail.", 400);
      if (pw.length < 8) throw fail("Hasło musi mieć co najmniej 8 znaków.", 400);
      const uk = await userKey(email);
      if (await store.get(uk, { type: "json" })) throw fail("Konto z tym adresem już istnieje. Zaloguj się.", 409);
      const salt = newSalt(), rsalt = newSalt(), recovery = recoveryCode();
      const user = { email, name, salt, hash: await pbkdf2(pw, salt), rsalt, rhash: await pbkdf2(normCode(recovery), rsalt), plans: [], templates: [], videos: {}, created: Date.now() };
      await store.setJSON(uk, user);
      return json({ token: await startSession(uk, b.remember !== false), user: pub(user), recovery }, 201);
    }
    if ((route === "/api/auth/login" || route === "/api/auth/reset") && req.method === "POST") {
      const b = await readBody(req);
      const email = String(b.email || "").trim().toLowerCase();
      const uk = await userKey(email), rlk = "rl/" + uk.slice(5);
      const rl = (await store.get(rlk, { type: "json" })) || { n: 0, t: 0 };
      const recent = Date.now() - rl.t < 15 * 60e3;
      if (rl.n >= 8 && recent) throw fail("Za dużo nieudanych prób. Spróbuj za 15 minut.", 429);
      const user = await store.get(uk, { type: "json" });
      let ok = false;
      if (user && route === "/api/auth/login") ok = safeEq(await pbkdf2(String(b.password || ""), user.salt), user.hash);
      if (user && route === "/api/auth/reset") ok = safeEq(await pbkdf2(normCode(b.recovery), user.rsalt), user.rhash);
      if (!ok) {
        await store.setJSON(rlk, { n: (recent ? rl.n : 0) + 1, t: Date.now() });
        throw fail(route === "/api/auth/login" ? "Zły e-mail albo hasło." : "Zły e-mail albo kod odzyskiwania.", 401);
      }
      await store.delete(rlk);
      if (route === "/api/auth/reset") {
        const pw = String(b.password || "");
        if (pw.length < 8) throw fail("Hasło musi mieć co najmniej 8 znaków.", 400);
        const recovery = recoveryCode();
        user.salt = newSalt(); user.hash = await pbkdf2(pw, user.salt);
        user.rsalt = newSalt(); user.rhash = await pbkdf2(normCode(recovery), user.rsalt);
        await store.setJSON(uk, user);
        return json({ token: await startSession(uk, b.remember !== false), user: pub(user), recovery });
      }
      return json({ token: await startSession(uk, b.remember !== false), user: pub(user) });
    }
    if (route === "/api/auth/logout" && req.method === "POST") {
      const s = await session(); if (s) await store.delete("session/" + s.tokenHash);
      return json({ ok: true });
    }
    if (route === "/api/me") {
      const s = await session(); if (!s) throw fail("Zaloguj się ponownie.", 401);
      if (req.method === "GET") return json({ user: pub(s.user), plans: s.user.plans || [], templates: s.user.templates || [], videos: s.user.videos || {} });
      if (req.method === "PUT") {
        const b = await readBody(req);
        if (Array.isArray(b.templates)) s.user.templates = b.templates.slice(0, 200);
        if (b.videos && typeof b.videos === "object") s.user.videos = b.videos;
        if (Array.isArray(b.plans)) { const own = new Map((s.user.plans || []).map((p) => [p.id, p])); s.user.plans = b.plans.filter((p) => own.has(p.id)).map((p) => ({ id: p.id, name: String(p.name || "").slice(0, 120) })); }
        await store.setJSON(s.uk, s.user);
        return json({ ok: true });
      }
    }

    /* ---------- plany ---------- */
    if (route === "/api/plan" && req.method === "POST") {
      const b = await readBody(req), plan = cleanPlan(b.plan), s = await session();
      const newId = randomId(14), key = randomId(24), now = Date.now();
      await store.setJSON(`plan/${newId}`, { plan, keyHash: await sha256(key), owner: s?.uk || null, updatedAt: now });
      await store.setJSON(`logs/${newId}`, {});
      if (s) { s.user.plans = [{ id: newId, name: plan.name || "" }, ...(s.user.plans || [])]; await store.setJSON(s.uk, s.user); }
      return json({ id: newId, key, updatedAt: now }, 201);
    }

    if (!ID_RE.test(id)) return json({ error: "Brak lub zły identyfikator planu." }, 400);
    const rec = await store.get(`plan/${id}`, { type: "json" });
    if (!rec) return json({ error: "Nie ma takiego planu." }, 404);

    let sess;
    const isCoach = async () => {
      const key = req.headers.get("x-coach-key") || "";
      if (key && (await sha256(key)) === rec.keyHash) return true;
      if (sess === undefined) sess = await session();
      return !!(sess && rec.owner && sess.uk === rec.owner);
    };

    if (route === "/api/plan/claim" && req.method === "POST") {
      const s = await session(); if (!s) throw fail("Zaloguj się.", 401);
      if (!(await isCoach())) throw fail("Brak uprawnień trenera.", 403);
      if (rec.owner && rec.owner !== s.uk) throw fail("Ten plan należy do innego konta.", 409);
      rec.owner = s.uk; await store.setJSON(`plan/${id}`, rec);
      if (!(s.user.plans || []).some((p) => p.id === id)) { s.user.plans = [{ id, name: rec.plan.name || "" }, ...(s.user.plans || [])]; await store.setJSON(s.uk, s.user); }
      return json({ ok: true });
    }
    if (route === "/api/plan" && req.method === "GET") {
      const logs = (await store.get(`logs/${id}`, { type: "json" })) || {};
      return json({ plan: rec.plan, logs, updatedAt: rec.updatedAt, coach: await isCoach() });
    }
    if (route === "/api/plan" && req.method === "PUT") {
      if (!(await isCoach())) return json({ error: "Brak uprawnień trenera." }, 403);
      const b = await readBody(req), plan = cleanPlan(b.plan), now = Date.now();
      await store.setJSON(`plan/${id}`, { ...rec, plan, updatedAt: now });
      if (rec.owner && plan.name !== rec.plan.name) { const u = await store.get(rec.owner, { type: "json" }); if (u) { u.plans = (u.plans || []).map((p) => p.id === id ? { ...p, name: plan.name || "" } : p); await store.setJSON(rec.owner, u); } }
      return json({ ok: true, updatedAt: now });
    }
    if (route === "/api/plan" && req.method === "DELETE") {
      if (!(await isCoach())) return json({ error: "Brak uprawnień trenera." }, 403);
      await store.delete(`plan/${id}`); await store.delete(`logs/${id}`);
      if (rec.owner) { const u = await store.get(rec.owner, { type: "json" }); if (u) { u.plans = (u.plans || []).filter((p) => p.id !== id); await store.setJSON(rec.owner, u); } }
      return json({ ok: true });
    }
    if (route === "/api/log" && req.method === "PUT") {
      const b = await readBody(req), wid = String(b.workoutId || "");
      if (!WID_RE.test(wid)) return json({ error: "Zły identyfikator treningu." }, 400);
      if (!rec.plan.workouts.some((w) => w.id === wid)) return json({ error: "Tego treningu nie ma w planie." }, 404);
      const logs = (await store.get(`logs/${id}`, { type: "json" })) || {};
      if (b.log === null) delete logs[wid];
      else if (b.log && typeof b.log === "object") logs[wid] = { ...b.log, savedAt: Date.now() };
      else return json({ error: "Nieprawidłowe dane." }, 400);
      await store.setJSON(`logs/${id}`, logs);
      return json({ ok: true, log: logs[wid] || null });
    }
    return json({ error: "Nieznane polecenie." }, 404);
  } catch (err) {
    return json({ error: err.message || "Błąd serwera." }, err.status || 500);
  }
}
