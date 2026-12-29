// How many people use Mandarinni: a tiny Vercel Function in front of a Redis database (app/users.js calls it).
//   GET  /api/users/                -> { now, total }
//   POST /api/users/ { id, event }  -> event is hello (opened), beat (still here) or bye (closed)
//
// Needs an Upstash Redis database connected to the Vercel project (Storage tab, the free plan is plenty): that sets
// KV_REST_API_URL and KV_REST_API_TOKEN. Without it this answers { ready: false } and the app hides the numbers.
//
// What is stored: random IDs made up by each browser. "online" holds when each was last seen and forgets it after five
// minutes; "everyone" is only the set of IDs. To keep the numbers honest, one network address can add 30 new people a
// day: that count is kept for a day under a one-way code, never the address itself.
import { createHmac } from 'node:crypto';

const env = (...names) => names.map((n) => process.env[n]).find(Boolean);
const HERE = 5 * 60 * 1000;      // seen in the last five minutes counts as online (the app says hi every two)
const NEW_PER_ADDRESS = 30;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const EVENTS = ['hello', 'beat', 'bye'];
const prefix = process.env.VERCEL_ENV === 'production' ? 'mandarinni:' : 'mandarinni:preview:'; // previews keep their own count
const ONLINE = prefix + 'online', EVERYONE = prefix + 'everyone';

// Someone opened the app. Runs as one step inside Redis, so two visits at once can't trip over each other.
const HELLO = `
redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', ARGV[3])
if redis.call('SISMEMBER', KEYS[2], ARGV[1]) == 0 then
  local added = redis.call('INCR', KEYS[3])
  if added == 1 then redis.call('EXPIRE', KEYS[3], 86400) end
  if added > tonumber(ARGV[4]) then return 0 end
  redis.call('SADD', KEYS[2], ARGV[1])
end
redis.call('ZADD', KEYS[1], ARGV[2], ARGV[1])
return 1`;

class NotSetUp extends Error {}
async function redis(...commands) {
  const url = env('KV_REST_API_URL', 'UPSTASH_REDIS_REST_URL'), token = env('KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_TOKEN');
  if (!url || !token) throw new NotSetUp('no database connected');
  const r = await fetch(`${url.replace(/\/$/, '')}/pipeline`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(commands), signal: AbortSignal.timeout(5000)
  });
  const out = await r.json();
  const failed = Array.isArray(out) ? out.find((x) => x.error) : out;
  if (!r.ok || failed) throw new Error(failed?.error || `Redis answered ${r.status}`);
  return out.map((x) => x.result);
}

function hello(request, id, now) {
  const address = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim(), day = new Date(now).toISOString().slice(0, 10);
  const code = createHmac('sha256', env('KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_TOKEN') || '').update(day + address).digest('hex').slice(0, 20);
  return redis(['EVAL', HELLO, 3, ONLINE, EVERYONE, `${prefix}new:${code}`, id, now, now - HERE, NEW_PER_ADDRESS]);
}

const headers = { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' }; // the desktop app calls from its own origin
const answer = (status, body) => (body ? Response.json(body, { status, headers }) : new Response(null, { status, headers }));
async function guarded(work) {
  try { return await work(); } catch (e) {
    if (e instanceof NotSetUp) return answer(200, { ready: false });
    console.error('users:', e.message);
    return answer(503, { error: 'unavailable' });
  }
}

export const GET = () => guarded(async () => {
  const [now, total] = await redis(['ZCOUNT', ONLINE, Date.now() - HERE, '+inf'], ['SCARD', EVERYONE]);
  const r = answer(200, { now, total });
  r.headers.set('Cache-Control', 'public, max-age=0, s-maxage=5'); // everyone with settings open shares one answer for 5 s
  return r;
});

export const POST = (request) => guarded(async () => {
  let id, event;
  try { ({ id, event } = JSON.parse((await request.text()).slice(0, 200))); } catch {}
  if (!UUID.test(id) || !EVENTS.includes(event)) return answer(400, { error: 'bad request' });
  const now = Date.now();
  if (event === 'bye') await redis(['ZREM', ONLINE, id]);
  // A beat only refreshes someone already online (one cheap command); after a long sleep it counts as a new hello
  else if (event === 'hello' || !(await redis(['ZADD', ONLINE, 'XX', 'CH', now, id]))[0]) await hello(request, id, now);
  return answer(204);
});
