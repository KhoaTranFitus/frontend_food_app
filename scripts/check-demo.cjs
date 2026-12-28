// Node 22.20+ smoke check for the same Axios module used on the device.
const assert = require('node:assert/strict');
const port = Number(process.env.FOODAPP_PORT || 5000);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid port');
process.env.EXPO_PUBLIC_API_BASE_URL = 'http://127.0.0.1:' + port + '/api';
process.env.NO_PROXY = '127.0.0.1,localhost';

async function run() {
  const { createDemoClient } = await import('../services/demoClient.js');
  const { normalizeApiUrl } = await import('../services/apiConfig.js');
  assert.equal(normalizeApiUrl('http://localhost:5000/api/'), normalizeApiUrl('http://localhost:5000'));
  assert.throws(() => normalizeApiUrl('http://localhost:5000/api/api'));
  const client = createDemoClient();
  if (process.argv.includes('--offline')) {
    await assert.rejects(client.login('an'), error => error.code === 'ECONNREFUSED');
    console.log('PASS server unavailable');
    return;
  }
  for (const uid of ['an', 'binh']) {
    const user = await client.login(uid);
    assert.equal((await client.search('pho')).length, 2);
    const { favorites } = await client.getFavoritesForRoute();
    assert.deepEqual(favorites.map(place => place.id), user.favorites);
    assert.ok((await client.suggest()).includes(favorites[0].name));
    const plan = await client.createRoute(user.favorites);
    assert.equal(plan.user_id, uid);
    assert.equal(plan.total_stops, 3);
    assert.equal(plan.route_status, 'complete');
    assert.equal(plan.missing_segments, 0);
    assert.match(plan.requestId, /^[a-f0-9]{32}$/);
    assert.equal(plan.route_coordinates.length, 5);
    assert.deepEqual(plan.route.map(stop => stop.id), user.favorites);
    client.logout();
    await assert.rejects(client.getFavoritesForRoute(), error => error.response?.status === 401);
  }
  console.log('PASS demo accounts, search, suggestions, favorites, route order and logout');
}

run().catch(error => {
  console.error('Demo check failed', error.code || error.name, error.response?.status || '');
  process.exitCode = 1;
});
