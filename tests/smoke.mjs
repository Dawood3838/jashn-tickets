// Read-only HTTP smoke checks. Run against the full-stack dev server.
import assert from 'node:assert/strict';
const base = process.env.TEST_BASE_URL || 'http://localhost:3000';
let failures = 0;
async function check(name, path, options, expected, verify = () => {}) {
  const start = performance.now();
  try {
    const response = await fetch(new URL(path, base), {redirect:'manual', ...options});
    assert.ok(expected.includes(response.status), `expected ${expected}, received ${response.status}`);
    await verify(response);
    console.log(`PASS ${name} (${Math.round(performance.now()-start)} ms)`);
  } catch (error) { failures++; console.error(`FAIL ${name}: ${error.message}`); }
}
await check('home', '/', {}, [200]);
await check('events page', '/events', {}, [200]);
await check('events API', '/api/events?limit=2', {}, [200], async r => {
  const body = await r.json(); assert.ok(Array.isArray(body.data)); assert.ok(body.data.length <= 2);
});
await check('invalid pagination', '/api/events?page=0', {}, [400]);
await check('invalid event ID', '/api/events/invalid', {}, [400]);
await check('missing event', '/api/events/000000000000000000000000', {}, [404]);
await check('anonymous bookings', '/api/bookings', {}, [401]);
await check('anonymous event creation', '/api/events', {method:'POST',headers:{'Content-Type':'application/json'},body:'{}'}, [401]);
await check('anonymous booking creation', '/api/bookings', {method:'POST',headers:{'Content-Type':'application/json'},body:'{}'}, [401]);
for (const path of ['/dashboard','/organizer','/admin']) {
  await check(`protected ${path}`, path, {}, [302,303,307,308], r => {
    const url = new URL(r.headers.get('location'),base);
    assert.equal(url.pathname,'/login'); assert.equal(url.searchParams.get('callbackUrl'),path);
  });
}
process.exitCode = failures ? 1 : 0;
