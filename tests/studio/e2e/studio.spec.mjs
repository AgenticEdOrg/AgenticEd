import { test, expect } from 'playwright/test';

test.beforeEach(async ({ context, baseURL }) => {
  await context.route('**/*', route => {
    if (new URL(route.request().url()).origin === baseURL) return route.continue();
    return route.abort();
  });
});

test('Academy navigation links to Studio at desktop, tablet and mobile widths', async ({ page }) => {
  for (const width of [1440, 1100, 390]) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto('/');
  const toggle = page.getByRole('button', { name: 'Open menu' });
  if (await toggle.isVisible()) await toggle.click();
  const studio = page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'AI Studio', exact: true });
  await expect(studio).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await studio.click();
  await expect(page.locator('h1')).toContainText('Turn curiosity');
  }
});

test('Studio and all lab routes load directly and survive refresh without API calls', async ({ page }) => {
  const errors = [];
  const apiCalls = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => { if (['fetch', 'xhr'].includes(request.resourceType())) apiCalls.push(request.url()); });
  for (const [route, heading] of [['', 'Turn curiosity'], ['conceptlab/', 'ConceptLab'], ['inferencelab/', 'InferenceLab'], ['paper2lab/', 'Paper2Lab'], ['conceptlab/softmax/', 'Scores to probabilities'], ['inferencelab/gpu-memory/', 'GPU memory'], ['inferencelab/kv-cache/', 'KV cache'], ['inferencelab/quantization/', 'Quantization'], ['inferencelab/prefill-decode/', 'Prefill'], ['inferencelab/batching/', 'Batching']]) {
    await page.goto('/studio/' + route);
    await expect(page.locator('h1')).toContainText(heading);
    await page.reload();
    await expect(page.locator('h1')).toContainText(heading);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
  expect(errors).toEqual([]);
  expect(apiCalls).toEqual([]);
});

test('catalog search finds only implemented experiments and clears empty state', async ({ page }) => {
  await page.goto('/studio/');
  const search = page.getByRole('searchbox', { name: 'Search experiments' });
  await search.fill('softmax');
  await expect(page.getByRole('link', { name: 'Open experiment' })).toBeVisible();
  await search.fill('not yet built');
  await expect(page.getByText('No matching experiment yet')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open experiment' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Clear search' }).click();
  await search.fill('softmax');
  await page.getByRole('link', { name: 'Open experiment' }).click();
  await expect(page).toHaveURL(/\/studio\/conceptlab\/softmax\/$/);
});

test('softmax controls update computed probabilities, presets and reset', async ({ page }) => {
  await page.goto('/studio/conceptlab/softmax/');
  await expect(page.getByTestId('probability-A')).toHaveText('66.52%');
  await page.getByRole('spinbutton', { name: 'Score A' }).fill('0');
  await page.getByRole('spinbutton', { name: 'Score B' }).fill('0');
  await expect(page.getByTestId('probability-A')).toHaveText('33.33%');
  await expect(page.getByTestId('probability-total')).toHaveText('1.000000');
  await page.getByRole('button', { name: 'Same differences' }).click();
  await expect(page.getByTestId('probability-A')).toHaveText('66.52%');
  await expect(page.getByRole('table')).toBeVisible();
  await page.getByRole('button', { name: 'A gets everything' }).click();
  await expect(page.getByText('Softmax does not break ties')).toBeVisible();
  await page.getByRole('button', { name: 'Reset experiment' }).click();
  await expect(page.getByRole('spinbutton', { name: 'Score A' })).toHaveValue('2');
});

test('invalid and empty inputs suppress stale results and recover', async ({ page }) => {
  await page.goto('/studio/conceptlab/softmax/');
  const score = page.getByRole('spinbutton', { name: 'Score A' });
  for (const value of ['21', '']) {
    await score.fill(value);
    await expect(score).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByRole('alert')).toContainText('Check your scores');
    await expect(page.getByTestId('probability-A')).toHaveCount(0);
  }
  await score.fill('-20');
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByTestId('probability-total')).toHaveText('1.000000');
});

test('theme persists, skip navigation is keyboard accessible and motion is reduced', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.goto('/studio/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#studio-main')).toBeFocused();
  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  await page.reload();
  await expect(page.locator('.studio-root')).toHaveAttribute('data-theme', 'dark');
  await page.goto('/studio/conceptlab/softmax/');
  await expect(page.locator('.studio-root')).toHaveAttribute('data-theme', 'dark');
  expect(await page.locator('.bar-track>span').first().evaluate(el => getComputedStyle(el).transitionDuration)).toBe('0s');
});

test('blocked local storage does not prevent learning', async ({ page }) => {
  await page.addInitScript(() => { Storage.prototype.getItem = () => { throw new Error('Storage disabled'); }; Storage.prototype.setItem = () => { throw new Error('Storage disabled'); }; });
  await page.goto('/studio/conceptlab/softmax/');
  await page.getByRole('button', { name: 'Equal scores 0 / 0 / 0' }).click();
  await expect(page.getByTestId('probability-A')).toHaveText('33.33%');
  await expect(page.getByTestId('probability-total')).toHaveText('1.000000');
});

test('planned labs are truthful and keep navigation back to Academy', async ({ page }) => {
  await page.goto('/studio/paper2lab/');
  await expect(page.getByText('Uploads are not enabled yet', { exact: false })).toBeVisible();
  await expect(page.locator('input[type=file]')).toHaveCount(0);
  await page.getByRole('navigation', { name: 'Studio navigation' }).getByRole('link', { name: 'InferenceLab' }).click();
  await expect(page.locator('h1')).toContainText('InferenceLab');
  await expect(page.getByRole('link', { name: 'Open experiment: GPU memory estimator' })).toBeVisible();
  await page.getByRole('link', { name: 'Back to Academy' }).click();
  await expect(page).toHaveURL(/\/index.html$/);
});
