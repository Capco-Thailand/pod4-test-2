import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createServer } from './server.js';

/** @param {import('node:test').TestContext} t */
async function fixture(t) {
  const directory = await mkdtemp(join(tmpdir(), 'movie-rental-api-'));
  const stateFile = join(directory, 'rentals.json');
  /** @type {Awaited<ReturnType<typeof createServer>> | undefined} */
  let server;
  let base = '';

  t.after(async () => {
    await server?.close();
    await rm(directory, { recursive: true, force: true });
  });

  /** @param {Parameters<typeof createServer>[0]} [options] */
  async function restart(options) {
    await server?.close();
    server = await createServer({ stateFile, ...options });
    base = await server.listen({ host: '127.0.0.1', port: 0 });
  }

  /** @param {string} path @param {RequestInit} [options] */
  async function request(path, options) {
    const response = await fetch(base + path, options);
    assert.match(response.headers.get('content-type') ?? '', /application\/json/);
    return { status: response.status, body: await response.json() };
  }

  await restart();
  return {
    restart, stateFile, request,
    read: () => request('/api/state'),
    /** @param {string} movieId */
    rent: (movieId) => request('/api/rentals', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ movieId }),
    }),
    /** @param {string} id */
    returnRental: (id) => request(`/api/rentals/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  };
}

test('FR-01 AC-1 reads the seeded or empty catalog', async (t) => {
  const api = await fixture(t);
  assert.deepEqual(await api.read(), {
    status: 200,
    body: {
      movies: [
        { id: 'harbor', title: 'Harbor Lights' },
        { id: 'northbound', title: 'Northbound' },
        { id: 'weekend', title: 'The Long Weekend' },
      ],
      rentals: [],
    },
  });
  await api.restart({ catalog: [] });
  assert.deepEqual(await api.read(), { status: 200, body: { movies: [], rentals: [] } });
});

test('FR-01 AC-2 concurrent rents leave exactly one persisted rental', async (t) => {
  const api = await fixture(t);
  const results = await Promise.all([api.rent('harbor'), api.rent('harbor')]);
  assert.deepEqual(results.map((result) => result.status).sort(), [201, 409]);
  const rentals = results.find((result) => result.status === 201)?.body.rentals;
  assert.equal(rentals.length, 1);
  assert.equal(rentals[0].movieId, 'harbor');
  assert.deepEqual((await api.read()).body.rentals, rentals);
});

test('FR-01 AC-3 and AC-4 persist across restart and leave a new rental open on repeat return', async (t) => {
  const api = await fixture(t);
  const rented = await api.rent('harbor');
  assert.equal(rented.status, 201);
  const [first] = rented.body.rentals;
  await api.restart();
  assert.deepEqual((await api.read()).body.rentals, [first]);
  const returned = await api.returnRental(first.id);
  assert.equal(returned.status, 200);
  assert.deepEqual(returned.body.rentals, []);
  const rentedAgain = await api.rent('harbor');
  assert.equal(rentedAgain.status, 201);
  const [current] = rentedAgain.body.rentals;
  assert.notEqual(current.id, first.id);
  const repeated = await api.returnRental(first.id);
  assert.equal(repeated.status, 200);
  assert.deepEqual(repeated.body.rentals, [current]);
  await api.restart();
  assert.deepEqual((await api.read()).body.rentals, [current]);
});

test('FR-02 returns exact restored legacy IDs and persists the removal across restart', async (t) => {
  const api = await fixture(t);
  const restored = [
    { id: 'Legacy-Rental-2', movieId: 'harbor' },
    { id: 'X', movieId: 'northbound' },
    { id: 'a'.repeat(100), movieId: 'weekend' },
  ];
  await writeFile(api.stateFile, JSON.stringify(restored));
  await api.restart();
  const saved = await api.read();
  assert.deepEqual(saved.body.rentals, restored);

  const returned = await api.returnRental(restored[0].id);
  assert.equal(returned.status, 200);
  assert.deepEqual(returned.body.rentals, restored.slice(1));
  assert.deepEqual(await api.read(), returned);
  await api.restart();
  assert.deepEqual(await api.read(), returned);

  const rentedAgain = await api.rent('harbor');
  assert.equal(rentedAgain.status, 201);
  const beforeRetry = await readFile(api.stateFile, 'utf8');
  assert.equal((await api.returnRental(restored[0].id)).status, 400);
  assert.equal(await readFile(api.stateFile, 'utf8'), beforeRetry);
  assert.deepEqual((await api.read()).body, rentedAgain.body);

  for (const rental of restored.slice(1)) {
    assert.equal((await api.returnRental(rental.id)).status, 200);
  }
  await api.restart();
  assert.deepEqual((await api.read()).body.rentals, rentedAgain.body.rentals.slice(-1));
});

test('FR-02 rejects malformed, unmatched, and ambiguous legacy IDs without changing saved rentals', async (t) => {
  const api = await fixture(t);
  const restored = [
    { id: 'Legacy-Rental-2', movieId: 'harbor' },
    { id: 'a_b', movieId: 'northbound' },
    { id: 'duplicate', movieId: 'weekend' },
    { id: 'duplicate', movieId: 'northbound' },
  ];
  const before = JSON.stringify(restored);
  await writeFile(api.stateFile, before);
  await api.restart();

  for (const id of ['legacy-rental-2', 'missing', 'duplicate', 'a_b', 'a/b', 'a\n', 'é']) {
    assert.equal((await api.returnRental(id)).status, 400, JSON.stringify(id));
  }
  assert.equal((await api.returnRental('a'.repeat(101))).status, 414);
  assert.deepEqual((await api.read()).body.rentals, restored);
  assert.equal(await readFile(api.stateFile, 'utf8'), before);
});

test('FR-01 API rejects invalid identifiers and payloads without changing state', async (t) => {
  const api = await fixture(t);
  for (const body of ['{}', '{"movieId":42}', '{"movieId":"harbor","extra":true}', '{']) {
    const result = await api.request('/api/rentals', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body,
    });
    assert.equal(result.status, 400);
  }
  assert.equal((await api.rent('missing')).status, 404);
  assert.equal((await api.returnRental('not-a-rental-id')).status, 400);
  assert.deepEqual((await api.read()).body.rentals, []);
});

test('FR-01 AC-5 failed sibling write preserves last saved state and supports a later retry', async (t) => {
  const api = await fixture(t);
  const saved = await api.rent('harbor');
  assert.equal(saved.status, 201);
  const [rental] = saved.body.rentals;
  const before = await readFile(api.stateFile, 'utf8');
  const sibling = api.stateFile + '.tmp';
  await mkdir(sibling);

  assert.equal((await api.rent('northbound')).status, 503);
  assert.equal((await api.returnRental(rental.id)).status, 503);
  assert.equal(await readFile(api.stateFile, 'utf8'), before);
  assert.deepEqual(await api.read(), { status: 200, body: saved.body });
  await api.restart();
  assert.deepEqual(await api.read(), { status: 200, body: saved.body });
  assert.equal((await stat(sibling)).isDirectory(), true);

  await rm(sibling, { recursive: true });
  assert.equal((await api.returnRental(rental.id)).status, 200);
  assert.deepEqual((await api.read()).body.rentals, []);
});
