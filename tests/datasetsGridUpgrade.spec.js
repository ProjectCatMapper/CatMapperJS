import { test, expect } from '@playwright/test';

test('dataset columns remain selectable after the grid upgrade', async ({ page }) => {
  await page.route('https://api.catmapper.org/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    let body = {};
    if (path.includes('/info/sociomap/')) body = { CMID: 'SM492762', CMName: 'Example', Domains: 'ETHNICITY' };
    if (path.includes('/category/sociomap/')) body = { samples: [{ Name: 'Sample', Source: 'Example source', Domain: 'ETHNICITY' }], categories: [], childcategories: [], relnames: [] };
    if (path.includes('/metadata/')) body = [];
    if (path.endsWith('/networkOptions')) body = { relationships: [], domains: [], datasets: [] };
    if (path.endsWith('/exploreGeometry/sociomap/SM492762')) body = { polygons: [], points: [], datasetpoints: [], badsources: [] };
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  });
  await page.goto('/sociomap/SM492762/datasets');
  await expect(page.getByRole('tab', { name: 'Datasets' })).toBeVisible();
  await page.getByRole('tab', { name: 'Datasets' }).click();
  const grid = page.getByRole('grid');
  await expect(grid.getByRole('columnheader', { name: 'Domain' })).toHaveCount(0);
  await page.getByRole('button', { name: /columns/i }).click();
  await page.getByRole('checkbox', { name: 'Domain' }).check();
  await expect(grid.getByRole('columnheader', { name: 'Domain' })).toBeVisible();
  await expect(grid.getByRole('gridcell', { name: 'ETHNICITY' })).toBeVisible();
});
