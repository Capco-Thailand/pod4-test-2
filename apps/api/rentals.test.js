import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readFile, realpath, rm, rmdir, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { test } from 'node:test';
import { createServer } from './server.js';

/** @param {import('node:test').TestContext} t @param {Parameters<typeof createServer>[0]} [initialOptions] */
async function fixture(t, initialOptions) {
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

  await restart(initialOptions);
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

test('FR-03 rejects a second Node process before listening and preserves owner writes across restart', async (t) => {
  const catalog = [
    { id: 'harbor', title: 'Harbor Lights' },
    { id: 'northbound', title: 'Northbound' },
  ];
  const owner = await fixture(t, { catalog });
  const first = await owner.rent('harbor');
  assert.equal(first.status, 201);
  const [rentalToReturn] = first.body.rentals;
  const before = await readFile(owner.stateFile);
  assert.deepEqual(JSON.parse(before.toString()), [{ id: rentalToReturn.id, movieId: 'harbor' }]);
  const child = `
    import { createServer } from ${JSON.stringify(new URL('./server.js', import.meta.url).href)};
    const app = await createServer({ stateFile: process.argv[1], catalog: ${JSON.stringify(catalog)} });
    try {
      console.log(await app.listen({ host: '127.0.0.1', port: 0 }));
    } finally {
      await app.close();
    }
  `;
  const { error, stdout, stderr } = await new Promise((done) => {
    const args = ['--input-type=module', '--eval', child, relative(process.cwd(), owner.stateFile)];
    execFile(process.execPath, args, { timeout: 10_000 }, (error, stdout, stderr) => {
      done({ error, stdout, stderr });
    });
  });

  assert.equal(error?.code, 1, `Contender output: ${stdout}\n${stderr}`);
  assert.equal(stdout, '');
  assert.ok(stderr.includes(await realpath(owner.stateFile)), stderr);
  assert.match(stderr, /stop the owning API instance/i);
  assert.deepEqual(await readFile(owner.stateFile), before);

  const second = await owner.rent('northbound');
  assert.equal(second.status, 201);
  const remaining = { id: second.body.rentals[1].id, movieId: 'northbound' };
  assert.deepEqual(second.body.rentals, [rentalToReturn, remaining]);
  assert.deepEqual(JSON.parse(await readFile(owner.stateFile, 'utf8')), [rentalToReturn, remaining]);

  const returned = await owner.returnRental(rentalToReturn.id);
  assert.deepEqual(returned, { status: 200, body: { movies: catalog, rentals: [remaining] } });
  const afterReturn = await readFile(owner.stateFile);
  assert.deepEqual(JSON.parse(afterReturn.toString()), [remaining]);
  await owner.restart({ catalog });
  assert.deepEqual(await owner.read(), returned);
  assert.deepEqual(await readFile(owner.stateFile), afterReturn);
});

test('FR-03 simultaneous starts can claim an empty store only once', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'movie-rental-api-'));
  const stateFile = join(directory, 'new-parent', 'rentals.json');
  /** @type {Awaited<ReturnType<typeof createServer>>[]} */
  const apps = [];
  t.after(async () => {
    await Promise.all(apps.map((app) => app.close()));
    await rm(directory, { recursive: true, force: true });
  });

  const attempts = await Promise.allSettled(
    [stateFile, relative(process.cwd(), stateFile)].map(async (file) => {
      const app = await createServer({ stateFile: file });
      apps.push(app);
      return app;
    }),
  );
  assert.equal(apps.length, 1);
  const rejected = attempts.find((attempt) => attempt.status === 'rejected');
  assert.ok(rejected);
  const canonicalParent = await realpath(join(directory, 'new-parent'));
  assert.ok(rejected.reason.message.includes(join(canonicalParent, 'rentals.json')));
  assert.match(rejected.reason.message, /stop the owning API instance/i);
  assert.deepEqual((await apps[0].inject('/api/state')).json().rentals, []);
});

test('FR-03 separate files accept rentals independently', async (t) => {
  const [first, second] = await Promise.all([fixture(t), fixture(t)]);
  const [harbor, northbound] = await Promise.all([first.rent('harbor'), second.rent('northbound')]);
  assert.equal(harbor.status, 201);
  assert.equal(northbound.status, 201);
  for (const [api, response, movieId] of /** @type {const} */ ([
    [first, harbor, 'harbor'],
    [second, northbound, 'northbound'],
  ])) {
    const expected = [{ id: response.body.rentals[0].id, movieId }];
    assert.deepEqual(response.body.rentals, expected);
    assert.deepEqual(JSON.parse(await readFile(api.stateFile, 'utf8')), expected);
  }
});

test('FR-03 sibling stores preserve both acknowledged rentals', async (t) => {
  const first = await fixture(t);
  const siblingFile = first.stateFile + '.tmp';
  const sibling = await createServer({ stateFile: siblingFile });
  try {
    const earlier = await sibling.inject({
      method: 'POST', url: '/api/rentals', payload: { movieId: 'northbound' },
    });
    assert.equal(earlier.statusCode, 201);
    const before = await readFile(siblingFile);
    assert.deepEqual(JSON.parse(before.toString()), earlier.json().rentals);

    const later = await first.rent('harbor');
    assert.equal(later.status, 201);
    assert.deepEqual(JSON.parse(await readFile(first.stateFile, 'utf8')), later.body.rentals);
    assert.deepEqual(await readFile(siblingFile), before);
  } finally {
    await sibling.close();
  }
});

test('FR-03 invalid JSON stays intact and a repaired store reopens', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'movie-rental-api-'));
  const stateFile = join(directory, 'rentals.json');
  /** @type {Awaited<ReturnType<typeof createServer>> | undefined} */
  let app;
  t.after(async () => {
    await app?.close();
    await rm(directory, { recursive: true, force: true });
  });

  const invalid = '{invalid';
  await writeFile(stateFile, invalid);
  await assert.rejects(async () => {
    app = await createServer({ stateFile });
  }, SyntaxError);
  assert.equal(await readFile(stateFile, 'utf8'), invalid);

  const repaired = [{ id: 'repaired-rental', movieId: 'harbor' }];
  await writeFile(stateFile, JSON.stringify(repaired));
  app = await createServer({ stateFile });
  assert.deepEqual((await app.inject('/api/state')).json().rentals, repaired);
});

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

test('FR-01 AC-5 failed temporary write preserves last saved state and supports a later retry', async (t) => {
  const api = await fixture(t);
  const saved = await api.rent('harbor');
  assert.equal(saved.status, 201);
  const [rental] = saved.body.rentals;
  const before = await readFile(api.stateFile, 'utf8');
  const blocker = join(api.stateFile + '.lock', 'rentals.tmp');
  await mkdir(blocker);
  try {
    assert.equal((await api.rent('northbound')).status, 503);
    assert.equal((await api.returnRental(rental.id)).status, 503);
    assert.equal(await readFile(api.stateFile, 'utf8'), before);
    assert.deepEqual(await api.read(), { status: 200, body: saved.body });
    assert.equal((await stat(blocker)).isDirectory(), true);
  } finally {
    await rmdir(blocker);
  }
  await api.restart();
  assert.deepEqual(await api.read(), { status: 200, body: saved.body });

  assert.equal((await api.returnRental(rental.id)).status, 200);
  assert.deepEqual((await api.read()).body.rentals, []);
});
