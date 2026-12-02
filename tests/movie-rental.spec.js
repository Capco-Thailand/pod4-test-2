import { mkdir, mkdtemp, rm, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test } from '@playwright/test';
import { createServer } from '../apps/api/server.js';

const apiPort = 43001;
let dataDirectory = '';
/** @type {Awaited<ReturnType<typeof createServer>> | undefined} */
let api;

test.beforeEach(async () => {
  dataDirectory = await mkdtemp(join(tmpdir(), 'movie-rental-browser-'));
  api = await createServer({ stateFile: join(dataDirectory, 'rentals.json') });
  await api.listen({ host: '127.0.0.1', port: apiPort });
});

test.afterEach(async ({ page }, info) => {
  try {
    if (!page.isClosed()) {
      await info.attach('Rendered app', { body: await page.screenshot(), contentType: 'image/png' });
    }
  } finally {
    await api?.close();
    await rm(dataDirectory, { recursive: true, force: true });
  }
});

for (const width of [1280, 320]) {
  test(`FR-01 AC-1/2/3/4/6 keyboard rental lifecycle at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 720 });
    await page.goto('/');

    const heading = page.getByRole('heading', { level: 1 });
    const movie = page.getByRole('listitem').filter({ hasText: 'Harbor Lights' });
    const rent = page.getByRole('button', { name: 'Rent Harbor Lights' });
    const returning = page.getByRole('button', { name: 'Return Harbor Lights' });
    const catalog = page.getByRole('link', { name: 'Catalog', exact: true });
    const active = page.getByRole('link', { name: 'Active rentals' });
    const status = page.getByRole('status');

    await expect(heading).toHaveText('Movie catalog');
    await expect(movie).toContainText('Available');
    await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Harbor Lights', 'Northbound', 'The Long Weekend']);
    await page.keyboard.press('Tab');
    await expect(catalog).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(active).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(rent).toBeFocused();
    await expect(rent).toHaveCSS('outline-style', 'solid');
    await page.keyboard.press('Enter');
    await expect(status).toHaveText('Harbor Lights rented.');
    await expect(movie).toContainText('Rented');
    await expect(heading).toBeFocused();
    await expectNoOverflow(page);

    await page.keyboard.press('Shift+Tab');
    await expect(active).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(heading).toHaveText('Active rentals');
    await expect(active).toHaveAttribute('aria-current', 'page');
    await expect(movie).toHaveCount(1);
    await page.reload();
    await expect(movie).toHaveCount(1);
    await expectNoOverflow(page);

    await page.keyboard.press('Tab');
    await expect(catalog).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(active).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(returning).toBeFocused();
    await expect(returning).toHaveCSS('outline-style', 'solid');
    await page.keyboard.press('Space');
    await expect(status).toHaveText('Harbor Lights returned.');
    await expect(heading).toBeFocused();
    await expect(page.getByText('You have no active rentals.')).toBeVisible();
    await page.keyboard.press('Tab');
    const browse = page.getByRole('link', { name: 'Browse catalog' });
    await expect(browse).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(movie).toContainText('Available');
    await page.keyboard.press('Tab');
    await expect(rent).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(movie).toContainText('Rented');
  });
}

/** @param {import('@playwright/test').Page} page */
async function expectNoOverflow(page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(page.viewportSize()?.width);
  const controls = page.getByRole('link').or(page.getByRole('button'));
  for (const control of await controls.all()) {
    expect((await control.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  }
}

test('FR-01 AC-1 delayed read, retry and empty catalog are visible', async ({ page }, info) => {
  const release = gate();
  let attempt = 0;
  await page.route('**/api/state', async (route) => {
    if (++attempt === 1) {
      await release.promise;
      await route.fulfill({ status: 503 });
    } else {
      await route.fulfill({ json: { movies: [], rentals: [] } });
    }
  });
  try {
    await page.goto('/');
    await expect(page.getByText('Loading movies…')).toBeVisible();
    await info.attach('Catalog loading', { body: await page.screenshot(), contentType: 'image/png' });
    await page.getByRole('link', { name: 'Active rentals' }).click();
    await expect(page.getByText('Loading active rentals…')).toBeVisible();
    await page.getByRole('link', { name: 'Catalog', exact: true }).click();
  } finally {
    release.open();
  }
  await expect(page.getByRole('alert')).toHaveText('Could not load the catalog.');
  await info.attach('Catalog read error', { body: await page.screenshot(), contentType: 'image/png' });
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByText('No movies in the catalog.')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
});

test('FR-01 AC-5 failed save and rejected recovery read block another mutation until Retry succeeds', async ({ page }, info) => {
  const blocker = join(dataDirectory, 'rentals.json.lock', 'rentals.tmp');
  const release = gate();
  const releaseSave = gate();
  let reads = 0;
  let saves = 0;
  await page.route('**/api/state', async (route) => {
    if (++reads === 2) {
      await release.promise;
      await route.fulfill({ status: 503 });
      return;
    }
    await route.continue();
  });
  await page.route('**/api/rentals', async (route) => {
    if (++saves === 1) await releaseSave.promise;
    await route.continue();
  });
  await page.goto('/');
  const rent = page.getByRole('button', { name: 'Rent Harbor Lights' });
  const pending = page.getByRole('button', { name: 'Renting… Harbor Lights' });
  await rent.focus();
  await mkdir(blocker);
  try {
    await page.keyboard.press('Enter');
    await expect(pending).toBeFocused();
    await expect(pending).toBeDisabled();
    releaseSave.open();
    await expect(page.getByRole('alert')).toContainText('Could not save the change.');
    await expect(page.getByRole('status')).toBeEmpty();
    await expect(rent).toBeFocused();
    await expect(rent).toBeDisabled();
    await info.attach('Save error while refreshing', { body: await page.screenshot(), contentType: 'image/png' });
    await page.keyboard.press('Enter');
    expect(saves).toBe(1);
  } finally {
    releaseSave.open();
    release.open();
    await rmdir(blocker);
  }
  await expect(page.getByRole('alert')).toHaveText('Could not save the change. Could not load the catalog.');
  await expect(rent).toBeDisabled();
  await expect(rent).toBeFocused();
  await page.keyboard.press('Enter');
  expect(saves).toBe(1);
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(rent).toBeEnabled();
  await expect(page.getByRole('alert')).toHaveText('Could not save the change. Please try again.');
  await rent.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status')).toHaveText('Harbor Lights rented.');
  await expect(page.getByRole('alert')).toBeEmpty();
  expect(reads).toBe(3);
  expect(saves).toBe(2);
});

test('FR-01 AC-4 a stale return reports the newer open rental', async ({ page, request }) => {
  const old = await request.post('/api/rentals', { data: { movieId: 'harbor' } });
  expect(old.status()).toBe(201);
  const { rentals: [first] } = await old.json();
  await page.goto('/#rentals');
  const returning = page.getByRole('button', { name: 'Return Harbor Lights' });
  await returning.focus();
  expect((await request.delete(`/api/rentals/${first.id}`)).status()).toBe(200);
  expect((await request.post('/api/rentals', { data: { movieId: 'harbor' } })).status()).toBe(201);

  await page.keyboard.press('Enter');
  await expect(page.getByRole('status')).toHaveText('Harbor Lights has a newer active rental.');
  await expect(returning).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status')).toHaveText('Harbor Lights returned.');
  await expect(page.getByText('You have no active rentals.')).toBeVisible();
});

for (const conflict of [true, false]) {
  const caseName = conflict ? 'concurrent rent' : 'failed save with updated availability';
  test(`FR-01 ${caseName} avoids offering a stale retry`, async ({ page, request }) => {
    await page.goto('/');
    const rent = page.getByRole('button', { name: 'Rent Harbor Lights' });
    await rent.focus();
    if (!conflict) {
      await page.route('**/api/rentals', (route) => route.fulfill({ status: 503 }));
    }
    expect((await request.post('/api/rentals', { data: { movieId: 'harbor' } })).status()).toBe(201);
    await page.keyboard.press('Enter');
    await expect(page.getByRole('listitem').filter({ hasText: 'Harbor Lights' })).toContainText('Rented');
    await expect(page.getByRole('alert')).toHaveText(conflict ? 'Harbor Lights was already rented.' : 'Could not save the change.');
    await expect(page.getByRole('status')).toBeEmpty();
    await expect(rent).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  });
}

test('FR-01 Vite forbids serving API fixture files directly', async ({ request }) => {
  const catalogPath = resolve('apps/api/catalog.json').replaceAll('\\', '/');
  const response = await request.get('/@fs/' + catalogPath);
  expect(response.status()).toBe(403);
});

function gate() {
  let open = () => {};
  const promise = new Promise((resolveGate) => {
    open = () => resolveGate(undefined);
  });
  return { promise, open };
}

for (const width of [1280, 320]) {
  test(`FR-01 AC-6 matches the reviewed mockup at ${width}px`, async ({ browser, page, request }, info) => {
    const seed = await request.post('/api/rentals', { data: { movieId: 'northbound' } });
    expect(seed.status()).toBe(201);
    const viewport = { width, height: 720 };
    const mockup = await browser.newPage({ viewport });
    try {
      await page.setViewportSize(viewport);
      const reference = pathToFileURL(resolve('design/page/movie-rental.html')).href;
      for (const view of ['catalog', 'rentals']) {
        const viewTitle = view === 'catalog' ? 'Movie catalog' : 'Active rentals';
        await mockup.goto(`${reference}?view=${view}#${view}`);
        await page.goto(`/?view=${view}#${view}`);
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(viewTitle);
        await expect(mockup.getByRole('heading', { level: 1 })).toHaveText(viewTitle);
        await expect(page.getByRole('heading', { name: 'Northbound' })).toBeVisible();
        await expect(mockup.getByRole('heading', { name: 'Northbound' })).toBeVisible();
        const [expected, actual] = await Promise.all([mockup.screenshot(), page.screenshot()]);
        await info.attach(`${view} approved mockup`, { body: expected, contentType: 'image/png' });
        await info.attach(`${view} application`, { body: actual, contentType: 'image/png' });
        expect(await differingPixels(page, expected, actual), `${view} should render like the approved mockup`).toBe(0);
      }
    } finally {
      await mockup.close();
    }
  });
}

/** @param {import('@playwright/test').Page} page @param {Buffer} expected @param {Buffer} actual */
function differingPixels(page, expected, actual) {
  return page.evaluate(async ([expectedPng, actualPng]) => {
    /** @param {string} png */
    async function pixels(png) {
      const image = new Image();
      image.src = 'data:image/png;base64,' + png;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Could not decode the visual comparison screenshot.');
      context.drawImage(image, 0, 0);
      return context.getImageData(0, 0, canvas.width, canvas.height).data;
    }

    const [reference, current] = await Promise.all([pixels(expectedPng), pixels(actualPng)]);
    if (reference.length !== current.length) throw new Error('Screenshot dimensions differ.');
    let differences = 0;
    for (let offset = 0; offset < reference.length; offset += 4) {
      // Chromium may round an antialiased channel value up or down by one.
      if ([0, 1, 2, 3].some((channel) => Math.abs(reference[offset + channel] - current[offset + channel]) > 1)) {
        differences++;
      }
    }
    return differences;
  }, [expected.toString('base64'), actual.toString('base64')]);
}
