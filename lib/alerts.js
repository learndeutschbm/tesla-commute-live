// Shared rules for the alert relay. Nothing is stored in a database: an alert waits in the queue, is sent once, and is gone.
// The text is encrypted on the phone, so the server only sees when to send it and which public train to check.
const HOSTS = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^web\.push\.apple\.com$/, /^[a-z0-9-]+\.notify\.windows\.com$/];
export const MAX_DELAY = 6 * 86400; // seconds
const B64 = /^[A-Za-z0-9_-]+={0,2}$/, KINDS = ['ok', 'late', 'cx'];

export function goodEndpoint(u) {
  try { const x = new URL(u); return x.protocol === 'https:' && !x.port && !x.username && u.length < 1000 && HOSTS.some(h => h.test(x.hostname)); } catch { return false; }
}
// returns a clean copy of one alert, or null
export function cleanAlert(a, now = Date.now()) {
  if (!a || typeof a !== 'object' || !goodEndpoint(a.endpoint)) return null;
  const at = Number(a.at), delay = Math.ceil((at - now) / 1000);
  if (!Number.isFinite(at) || delay < -60 || delay > MAX_DELAY) return null;
  if (typeof a.k !== 'string' || !a.k || a.k.length > 120) return null;
  if (typeof a.auth !== 'string' || a.auth.length > 800 || !/^vapid t=[\w.-]+, k=[\w-]+$/.test(a.auth)) return null;
  const body = {};
  for (const n of KINDS) if (a.body && a.body[n] != null) { const v = a.body[n]; if (typeof v !== 'string' || v.length > 4000 || !B64.test(v)) return null; body[n] = v; }
  if (!Object.keys(body).length) return null;
  let chk = null;
  if (a.chk) {
    const c = a.chk;
    if (!/^900\d{6}$/.test(c.stop) || !/^(RE|RB|S)\s?\d{1,2}$/.test(c.line) || Number.isNaN(Date.parse(c.when))) return null;
    chk = {stop: c.stop, line: c.line, when: new Date(c.when).toISOString()};
  }
  return {endpoint: a.endpoint, k: a.k, at, auth: a.auth, body, chk};
}
// how the train is doing right now: 'ok' | 'late' | 'cx' | null (no answer)
export async function trainState(c, get = fetch) {
  const when = Date.parse(c.when);
  const q = `/stops/${c.stop}/departures?when=${encodeURIComponent(new Date(when - 3 * 60000).toISOString())}&duration=8&results=20&bus=false&tram=false&subway=false&ferry=false&remarks=false`;
  const ask = async base => {
    const r = await get(base + q, {signal: AbortSignal.timeout(7000)});
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const d = await r.json(), hit = (d.departures || d).find(x => x.line && x.line.name === c.line && Date.parse(x.plannedWhen) === when);
    if (!hit) throw new Error('train not found');
    return hit.cancelled ? 'cx' : (hit.delay || 0) >= 480 ? 'late' : 'ok';
  };
  try { return await Promise.any(['https://v6.vbb.transport.rest', 'https://v6.bvg.transport.rest'].map(ask)); } catch { return null; }
}
export async function deliver(m, get = fetch) {
  if (Date.now() - m.at > 15 * 60000) return 'too old'; // a late alert is worse than none
  const state = m.chk ? await trainState(m.chk, get) : 'ok';
  const body = m.body[state || 'ok'];
  if (!body) return `nothing to say (${state})`;
  const r = await get(m.endpoint, {method: 'POST', headers: {'Content-Type': 'application/octet-stream', 'Content-Encoding': 'aes128gcm', TTL: '600', Urgency: 'high', Authorization: m.auth}, body: Buffer.from(body, 'base64url'), signal: AbortSignal.timeout(10000)});
  if (r.status === 429 || r.status >= 500) throw new Error('push service ' + r.status); // the queue tries again
  return `sent ${state} ${r.status}`;
}
