import { test, expect } from '@playwright/test';

const BASE_URL = process.env.E2E_BASE_URL || 'http://127.0.0.1:3000';
const json = (route, body) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('cookieConsent', 'rejected');
    localStorage.setItem('catmapper:cookie-consent-version', '2026-08-navigation-trail');
  });
  // A local, tile-free basemap makes map interaction checks independent of
  // tile providers. API responses below are fixtures; no live writes occur.
  await page.route('https://basemaps.cartocdn.com/**', (route) => json(route, {
    version: 8, sources: {}, layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#f1f5f9' } }],
  }));
  await page.route('https://api.catmapper.org/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.includes('/info/sociomap/')) {
      const cmid = path.split('/').pop();
      return json(route, { CMID: cmid, CMName: cmid === 'SD2247' ? 'Example dataset' : 'Klao', Domains: [cmid.startsWith('SD') ? 'DATASET' : 'LANGUAGE'] });
    }
    if (path.includes('/category/sociomap/')) {
      return json(route, { samples: [], categories: [], childcategories: [], relnames: [] });
    }
    if (path.endsWith('/exploreGeometry/sociomap/SM254978')) {
      return json(route, { polygons: [], datasetpoints: [], badsources: [], points: [
        { CMID: 'SM254978', CMName: 'Klao', source: 'Price1990', cood: [-8.03, 5.56] },
        { CMID: 'SM254978', CMName: 'Klao', source: 'EthnographicAtlas', cood: [-9, 5] },
        { CMID: 'SM254978', CMName: 'Klao', source: 'HRAF', cood: [-9, 5] },
      ] });
    }
    if (path.endsWith('/exploreGeometry/sociomap/SD2247')) {
      return json(route, { polygons: [], points: [], badsources: [], datasetpoints: [
        { CMID: 'SM226738', CMName: 'Basti', source: 'Example dataset', cood: [10, 20] },
        { CMID: 'SM259796', CMName: 'Kizombo', source: 'Example dataset', cood: [10, 20] },
      ] });
    }
    if (path.endsWith('/map-layer-options')) {
      return json(route, { layers: [], limits: {} });
    }
    if (path.includes('/metadata/')) return json(route, []);
    if (path.endsWith('/networkOptions')) return json(route, { relationships: [], domains: [], datasets: [] });
    if (path.endsWith('/networksjs')) return json(route, { node: [], relNodes: [], edge: [] });
    if (path.includes('/exploreGeometry/')) return json(route, { polygons: [], points: [], datasetpoints: [], badsources: [] });
    return json(route, {});
  });
});

test('the built node map loads its worker and requests vector tiles', async ({ page }) => {
  const workerErrors = [];
  page.on('console', (message) => {
    if (message.type() === 'error' && message.text().includes('Worker failed to load')) {
      workerErrors.push(message.text());
    }
  });
  await page.route('https://basemaps.cartocdn.com/**', (route) => json(route, {
    version: 8,
    sources: {
      basemap: { type: 'vector', tiles: ['https://tiles.example.test/{z}/{x}/{y}.mvt'], maxzoom: 10 },
    },
    layers: [
      { id: 'background', type: 'background', paint: { 'background-color': '#f1f5f9' } },
      { id: 'land', type: 'fill', source: 'basemap', 'source-layer': 'land' },
    ],
  }));
  await page.route('https://tiles.example.test/**', (route) => route.fulfill({
    status: 200, contentType: 'application/x-protobuf', body: Buffer.alloc(0),
    headers: { 'access-control-allow-origin': '*' },
  }));
  const workerResponse = page.waitForResponse((response) => /maplibre-gl-worker.*\.js/.test(response.url()));
  const tileResponse = page.waitForResponse((response) => response.url().startsWith('https://tiles.example.test/'));
  await page.goto(`${BASE_URL}/sociomap/SM254978/map`);
  expect((await workerResponse).status()).toBe(200);
  expect((await tileResponse).status()).toBe(200);
  expect(workerErrors).toEqual([]);
});

test('Leaflet maps load OpenStreetMap tiles with attribution', async ({ page }) => {
  const tile = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/a9sAAAAASUVORK5CYII=', 'base64');
  await page.route('https://tile.openstreetmap.org/**', (route) => route.fulfill({
    status: 200, contentType: 'image/png', body: tile,
  }));
  for (const path of ['/map1', '/map2']) {
    await page.goto(`${BASE_URL}${path}`);
    await expect(page.locator('.leaflet-tile-loaded').first()).toBeVisible();
    await expect(page.locator('.leaflet-control-attribution')).toContainText('OpenStreetMap');
  }
  await expect(page.locator('.marker-cluster').first()).toBeVisible();
});

test('category map keeps its dataset legend', async ({ page }, testInfo) => {
  await page.goto(`${BASE_URL}/sociomap/SM254978/map`);
  const legend = page.getByRole('group', { name: 'Map legend' });
  await expect(legend).toBeVisible();
  await expect(legend).toContainText('Price1990');
  await expect(legend).toContainText('EthnographicAtlas');
  await expect(legend).toContainText('HRAF');
  await expect(page.getByRole('group', { name: 'Map zoom controls' })).toBeVisible();
  const mapBox = await page.locator('canvas#deckgl-overlay').boundingBox();
  expect(mapBox.height).toBeCloseTo(page.viewportSize().height * 0.6, 0);
  await page.screenshot({ path: testInfo.outputPath('category-map.png'), fullPage: true });
});

test('a wrapped category legend preserves map height on desktop and mobile', async ({ page }) => {
  await page.route('**/exploreGeometry/sociomap/SM254978', (route) => json(route, {
    polygons: [], datasetpoints: [], badsources: [], points: Array.from({ length: 30 }, (_, index) => ({
      CMID: 'SM254978', CMName: 'Klao', source: `Example dataset ${index + 1}`, cood: [-9, 5],
    })),
  }));
  await page.goto(`${BASE_URL}/sociomap/SM254978/map`);
  const canvas = page.locator('canvas#deckgl-overlay');
  const legend = page.getByRole('group', { name: 'Map legend' });
  await expect(legend).toContainText('Example dataset 30');
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    await expect(async () => {
      const mapBox = await canvas.boundingBox();
      const legendBox = await legend.boundingBox();
      const dropdownBox = await page.getByRole('combobox', { name: 'Domains' }).boundingBox();
      expect(mapBox.height).toBeCloseTo(viewport.height * 0.6, 0);
      expect(legendBox.y).toBeGreaterThanOrEqual(mapBox.y + mapBox.height - 1);
      expect(dropdownBox.y + dropdownBox.height).toBeLessThanOrEqual(mapBox.y);
    }).toPass();
  }
});

test('dataset map lets the user choose a coincident node and open its page', async ({ page }, testInfo) => {
  await page.goto(`${BASE_URL}/sociomap/SD2247/map`);
  await expect(page.getByRole('group', { name: 'Map legend' })).toHaveCount(0);
  await expect(page.getByLabel('Category locations', { exact: true })).toBeChecked();
  const canvas = page.locator('canvas#deckgl-overlay');
  await expect(canvas).toBeVisible();
  const mapBox = await canvas.boundingBox();
  expect(mapBox.height).toBeCloseTo(page.viewportSize().height * 0.8, 0);
  // The fixture points share a location, which is centered by fit-to-bounds.
  const stackCenter = async () => {
    await canvas.scrollIntoViewIfNeeded();
    const box = await canvas.boundingBox();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  // Wait for GPU picking to identify the point before clicking. The canvas can
  // be visible before its first render; repeated early clicks can zoom the map.
  const hoverStack = () => expect(async () => {
    const center = await stackCenter();
    await page.mouse.move(center.x + 1, center.y);
    await page.mouse.move(center.x, center.y);
    await expect(page.getByText('Click to identify all points', { exact: false })).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 10000 });
  await hoverStack();
  const center = await stackCenter();
  await page.mouse.click(center.x, center.y);
  await expect(page.getByRole('dialog', { name: '2 points at this location' })).toBeVisible();
  await page.getByRole('button', { name: 'Close point list' }).click();
  await expect(page.getByRole('dialog', { name: '2 points at this location' })).toHaveCount(0);
  // Separate the two point clicks beyond the map's double-click gesture window.
  await page.waitForTimeout(400);
  await hoverStack();
  const reopenedCenter = await stackCenter();
  await page.mouse.click(reopenedCenter.x, reopenedCenter.y);
  await expect(page.getByRole('dialog', { name: '2 points at this location' })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('dataset-map.png'), fullPage: true });
  await page.getByRole('link', { name: 'Basti', exact: true }).click();
  await expect(page).toHaveURL(/\/sociomap\/SM226738(?:\/(?:network|map))?$/);
});

test('clicking a single dataset point opens its category page', async ({ page }) => {
  await page.route('**/exploreGeometry/sociomap/SD2247', (route) => json(route, {
    polygons: [], points: [], badsources: [], datasetpoints: [
      { CMID: 'SM226738', CMName: 'Basti', source: 'Example dataset', cood: [10, 20] },
    ],
  }));
  await page.goto(`${BASE_URL}/sociomap/SD2247/map`);
  const canvas = page.locator('canvas#deckgl-overlay');
  await expect(canvas).toBeVisible();
  await canvas.scrollIntoViewIfNeeded();
  const box = await canvas.boundingBox();
  const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await expect(async () => {
    await page.mouse.move(center.x + 1, center.y);
    await page.mouse.move(center.x, center.y);
    await expect(page.getByText('CMID: SM226738', { exact: false })).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 10000 });
  await page.mouse.click(center.x, center.y);
  await expect(page).toHaveURL(/\/sociomap\/SM226738(?:\/(?:network|map))?$/);
});
