// Rozpiska — backend do udostępniania planów (Netlify Functions + Netlify Blobs).
//
// POST /api/plan                  -> tworzy plan, zwraca { id, key }   (key = klucz trenera)
// GET  /api/plan?id=ID            -> { plan, logs, updatedAt }          (każdy, kto ma link)
// PUT  /api/plan?id=ID            -> zapis planu, nagłówek X-Coach-Key  (tylko trener)
// PUT  /api/log?id=ID             -> zapis wykonania jednego treningu   (podopieczny i trener)
// DELETE /api/plan?id=ID          -> usunięcie planu, nagłówek X-Coach-Key

import { getStore } from "@netlify/blobs";

export const config = { path: ["/api/plan", "/api/log"] };

const MAX_BODY = 600_000; // ~600 KB na plan
const ID_RE = /^[a-z0-9]{10,32}$/;
const WID_RE = /^[a-zA-Z0-9_-]{1,40}$/;

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

const randomId = (len) => {
  const abc = "abcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  return Array.from(bytes, (b) => abc[b % abc.length]).join("");
};

async function sha256(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function readBody(req) {
  const text = await req.text();
  if (text.length > MAX_BODY) throw Object.assign(new Error("Plan jest za duży."), { status: 413 });
  try {
    return JSON.parse(text);
  } catch {
    throw Object.assign(new Error("Nieprawidłowe dane."), { status: 400 });
  }
}

function cleanPlan(plan) {
  if (!plan || typeof plan !== "object" || !Array.isArray(plan.workouts))
    throw Object.assign(new Error("Nieprawidłowy plan."), { status: 400 });
  const { logs, ...rest } = plan; // wykonanie trzymamy osobno
  return rest;
}

export default async (req) => handle(req, getStore({ name: "rozpiska", consistency: "strong" }));

// Osobna funkcja, żeby dało się ją przetestować z magazynem w pamięci.
export async function handle(req, store) {
  const url = new URL(req.url);
  const route = url.pathname.replace(/\/+$/, "");
  const id = url.searchParams.get("id") || "";

  try {
    // --- nowy plan ---
    if (route === "/api/plan" && req.method === "POST") {
      const body = await readBody(req);
      const plan = cleanPlan(body.plan);
      const newId = randomId(14);
      const key = randomId(24);
      const now = Date.now();
      await store.setJSON(`plan/${newId}`, { plan, keyHash: await sha256(key), updatedAt: now });
      await store.setJSON(`logs/${newId}`, {});
      return json({ id: newId, key, updatedAt: now }, 201);
    }

    if (!ID_RE.test(id)) return json({ error: "Brak lub zły identyfikator planu." }, 400);
    const rec = await store.get(`plan/${id}`, { type: "json" });
    if (!rec) return json({ error: "Nie ma takiego planu." }, 404);

    const isCoach = async () => {
      const key = req.headers.get("x-coach-key") || "";
      return key.length > 0 && (await sha256(key)) === rec.keyHash;
    };

    // --- odczyt ---
    if (route === "/api/plan" && req.method === "GET") {
      const logs = (await store.get(`logs/${id}`, { type: "json" })) || {};
      return json({ plan: rec.plan, logs, updatedAt: rec.updatedAt, coach: await isCoach() });
    }

    // --- zapis planu (trener) ---
    if (route === "/api/plan" && req.method === "PUT") {
      if (!(await isCoach())) return json({ error: "Brak uprawnień trenera." }, 403);
      const body = await readBody(req);
      const plan = cleanPlan(body.plan);
      const now = Date.now();
      await store.setJSON(`plan/${id}`, { ...rec, plan, updatedAt: now });
      return json({ ok: true, updatedAt: now });
    }

    // --- usunięcie planu (trener) ---
    if (route === "/api/plan" && req.method === "DELETE") {
      if (!(await isCoach())) return json({ error: "Brak uprawnień trenera." }, 403);
      await store.delete(`plan/${id}`);
      await store.delete(`logs/${id}`);
      return json({ ok: true });
    }

    // --- zapis wykonania (podopieczny) ---
    if (route === "/api/log" && req.method === "PUT") {
      const body = await readBody(req);
      const wid = String(body.workoutId || "");
      if (!WID_RE.test(wid)) return json({ error: "Zły identyfikator treningu." }, 400);
      if (!rec.plan.workouts.some((w) => w.id === wid))
        return json({ error: "Tego treningu nie ma w planie." }, 404);
      const logs = (await store.get(`logs/${id}`, { type: "json" })) || {};
      if (body.log === null) delete logs[wid];
      else if (body.log && typeof body.log === "object") logs[wid] = { ...body.log, savedAt: Date.now() };
      else return json({ error: "Nieprawidłowe dane." }, 400);
      await store.setJSON(`logs/${id}`, logs);
      return json({ ok: true, log: logs[wid] || null });
    }

    return json({ error: "Nieznane polecenie." }, 404);
  } catch (err) {
    return json({ error: err.message || "Błąd serwera." }, err.status || 500);
  }
}
