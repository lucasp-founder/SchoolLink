// The only code that runs on the server. POST /api/request emails a district's request to SchoolLink.
// Nothing is stored or logged. Everything else on the site is a plain file.
const TO = "lucas.celga@gmail.com"; // also in wrangler.jsonc, and must be a verified address in Cloudflare Email Service
const FROM = { email: "form@schoollink.work", name: "SchoolLink website" };
const LIMITS = { district: 120, name: 100, email: 160, role: 40, openings: 4, when: 100, notes: 1000 };
const ROLES = ["Instructional aide", "Special education aide", "Bilingual aide", "Substitute aide", "Other"];

const answer = (status, body) => Response.json(body, {
  status,
  headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" },
});

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== "/api/request") return answer(404, { ok: false });
    if (request.method !== "POST") return answer(405, { ok: false });
    if (request.headers.get("origin") !== url.origin) return answer(403, { ok: false });
    if (!request.headers.get("content-type")?.startsWith("application/json")) return answer(415, { ok: false });

    const { success } = await env.LIMIT.limit({ key: request.headers.get("cf-connecting-ip") || "unknown" });
    if (!success) return answer(429, { ok: false });

    const raw = await readUpTo(request, 8000);
    if (raw === null) return answer(413, { ok: false });
    let data;
    try { data = JSON.parse(raw); } catch { return answer(400, { ok: false }); }
    if (!data || typeof data !== "object") return answer(400, { ok: false });
    if (data.website) return answer(200, { ok: true }); // a hidden field that only bots fill in

    const v = clean(data);
    if (!v) return answer(400, { ok: false });
    try {
      await env.EMAIL.send({
        from: FROM,
        to: TO,
        replyTo: v.email,
        subject: `Aide opening at ${v.district}`,
        text: compose(v),
      });
    } catch (error) {
      console.error("request email failed", error?.code || "unknown");
      return answer(502, { ok: false });
    }
    return answer(200, { ok: true });
  },
};

async function readUpTo(request, max) {
  const reader = request.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder();
  let size = 0, text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > max) { await reader.cancel(); return null; }
    text += decoder.decode(value, { stream: true });
  }
}

function clean(data) {
  const v = {};
  for (const [name, max] of Object.entries(LIMITS)) {
    const value = data[name] ?? "";
    if (typeof value !== "string" || value.length > max) return null;
    // only the notes may have line breaks
    v[name] = value.replace(name === "notes" ? /[\u0000-\u0009\u000b-\u001f\u007f]/g : /[\u0000-\u001f\u007f\u2028\u2029]/g, " ").trim();
  }
  if (!v.district || !v.name || !ROLES.includes(v.role)) return null;
  if (!/^[^\s@<>,;"]+@[^\s@.<>,;"]+(\.[^\s@.<>,;"]+)+$/.test(v.email)) return null;
  if (!/^\d+$/.test(v.openings) || Number(v.openings) < 1) return null;
  if (v.role === "Other" && !v.notes) return null;
  return v;
}

function compose(v) {
  const lines = [
    "Someone filled in the district form on schoollink.work. Reply to this email to answer them.",
    "We haven't checked who they are.",
    "",
    `District or school: ${v.district}`,
    `Name: ${v.name}`,
    `Work email: ${v.email}`,
    `Role: ${v.role}`,
    `Number of openings: ${Number(v.openings)}`,
  ];
  if (v.when) lines.push(`Needed: ${v.when}`);
  if (v.notes) lines.push("", "Notes:", v.notes);
  return lines.join("\n");
}
