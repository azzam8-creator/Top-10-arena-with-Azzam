const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type,x-webhook-secret"
};

const norm = (r) => {
  const d = String(r || "").replace(/\D/g, "");
  if (!d) return "";
  if (d.startsWith("966")) return d;
  if (d.startsWith("05")) return "966" + d.slice(1);
  if (d.startsWith("5") && d.length === 9) return "966" + d;
  return d;
};

const res = (o, s = 200) =>
  new Response(JSON.stringify(o), {
    status: s,
    headers: { "Content-Type": "application/json", ...CORS }
  });

export default {
  async fetch(req, env) {
    if (req.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS });
    }

    const { pathname } = new URL(req.url);

    if (pathname === "/payment-webhook" && req.method === "POST") {
      if (!env.WEBHOOK_SECRET || req.headers.get("x-webhook-secret") !== env.WEBHOOK_SECRET) {
        return res({ ok: false, error: "unauthorized" }, 401);
      }

      const b = await req.json().catch(() => ({}));
      const phone = norm(b.phone);
      const add = Number(b.credits ?? 1);

      if (!phone || !Number.isFinite(add) || add <= 0) {
        return res({ ok: false, error: "invalid_payload" }, 400);
      }

      const k = `credits:${phone}`;
      const next = Number((await env.ARENA_KV.get(k)) || 0) + Math.floor(add);
      await env.ARENA_KV.put(k, String(next));

      return res({ ok: true, phone, credits: next });
    }

    if (pathname === "/user-credits" && req.method === "POST") {
      const b = await req.json().catch(() => ({}));
      const phone = norm(b.phone);
      if (!phone) {
        return res({ ok: false, error: "invalid_phone" }, 400);
      }

      const credits = Number((await env.ARENA_KV.get(`credits:${phone}`)) || 0);
      return res({ ok: true, phone, credits });
    }

    return res({ ok: true, service: "top10-arena-api" });
  }
};
