import {send} from '@vercel/queue';
import {cleanAlert} from '../lib/alerts.js';

const json = (x, status = 200) => new Response(JSON.stringify(x), {status, headers: {'Content-Type': 'application/json', 'Cache-Control': 'no-store'}});
export const GET = () => json({ok: true, service: 'tesla-commute alerts'});
// the phone hands over up to 8 encrypted alerts; each waits in the queue until its time
export async function POST(req) {
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== req.headers.get('host')) return json({error: 'origin'}, 403);
  const text = await req.text();
  if (text.length > 80000) return json({error: 'too big'}, 413);
  let list; try { list = JSON.parse(text).alerts; } catch { return json({error: 'json'}, 400); }
  if (!Array.isArray(list) || !list.length || list.length > 8) return json({error: 'alerts'}, 400);
  const clean = list.map(a => cleanAlert(a));
  if (clean.some(a => !a)) return json({error: 'invalid alert'}, 400);
  try {
    for (const a of clean) {
      const delaySeconds = Math.max(0, Math.ceil((a.at - Date.now()) / 1000));
      await send('alerts', a, {delaySeconds, retentionSeconds: Math.min(604800, delaySeconds + 3600)});
    }
  } catch (e) { console.error('queue', e && e.message); return json({error: 'queue'}, 502); }
  return json({ok: true, queued: clean.length});
}
