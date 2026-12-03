import { test, expect } from 'playwright/test';

test.beforeEach(async ({ context }) => {
  // Defense in depth: no external request leaves the browser even if CSP changes.
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin === `http://127.0.0.1:${process.env.STUDIO_PREVIEW_PORT || 4173}`) return route.continue();
    return route.fulfill({ status: 204, body: '' });
  });
});

test('metrics and search work; dropdown covers metrics instead of intersecting them', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#impact-sessions')).toHaveText('1,401');
  await expect(page.locator('#impact-visits')).toHaveText('2,859');
  await expect(page.locator('#impact-certified')).toHaveText('7');
  await expect(page.locator('#impact-countries')).toHaveText('3');
  await page.locator('#search').fill('agent');
  await expect(page.locator('#search-results')).toBeVisible();
  await expect(page.locator('.search__item').first()).toContainText('Week 1');
  await page.locator('#search-results').evaluate(async el => {
    await Promise.allSettled(document.getAnimations().filter(a => a.effect?.target === el || a.effect?.target?.classList?.contains('search')).map(a => a.finished));
  });
  const metrics = await page.locator('.trust').boundingBox();
  const results = await page.locator('#search-results').boundingBox();
  const x = Math.max(metrics.x, results.x) + 5;
  const y = Math.max(metrics.y, results.y) + 5;
  expect(await page.evaluate(({ x, y }) => Boolean(document.elementFromPoint(x, y)?.closest('#search-results')), { x, y })).toBe(true);
  await page.locator('#search').press('ArrowDown');
  await page.locator('#search').press('Enter');
  await expect(page).toHaveURL(/week1\.html$/);
});

test('responsive navigation works', async ({ page }, info) => {
  await page.goto('/');
  if (info.project.name === 'mobile') {
    const toggle = page.locator('.nav__toggle');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  }
  await page.locator('.nav__links a[href="learn.html"]').click();
  await expect(page).toHaveURL(/learn\.html$/);
  await expect(page.locator('h1')).toContainText('Start with foundations');
});

test('lesson autosave and visited progress survive refresh', async ({ page }) => {
  await page.goto('/week1.html');
  await page.locator('#f-think').fill('Baseline exercise response');
  await page.locator('#f-think').blur();
  await page.reload();
  await expect(page.locator('#f-think')).toHaveValue('Baseline exercise response');
  expect(await page.evaluate(() => localStorage.getItem('agenticed:visited:week1'))).toBe('1');
  expect(await page.evaluate(() => localStorage.getItem('agenticed:current-week'))).toBe('1');
});

test('quiz grading saves a result using the existing key', async ({ page }) => {
  await page.goto('/quiz.html?week=1');
  const questions = page.locator('#quiz .q');
  const count = await questions.count();
  expect(count).toBeGreaterThan(0);
  for (let i = 0; i < count; i++) await questions.nth(i).locator('input').first().check();
  await page.locator('#grade').click();
  await expect(page.locator('#score')).toBeVisible();
  const record = await page.evaluate(() => JSON.parse(localStorage.getItem('agenticed:quiz:week1')));
  expect(record.attempts).toBe(1);
  expect(record.total).toBe(count);
  await page.reload();
  await expect(page.locator('#best')).toContainText('1 attempt');
});

test('certificate catalog retains course and exam links', async ({ page }) => {
  await page.goto('/certifications/');
  for (const level of ['foundational', 'associate', 'advanced']) {
    await expect(page.locator(`a[href="course.html?level=${level}"]`).first()).toBeVisible();
    await expect(page.locator(`a[href="exam.html?level=${level}"]`).first()).toBeVisible();
  }
});

test('portfolio notes persist and dashboard keeps existing progress data', async ({ page }) => {
  await page.goto('/portfolio.html');
  await page.locator('[data-note="w1"]').fill('Baseline portfolio evidence');
  await page.reload();
  await expect(page.locator('[data-note="w1"]')).toHaveValue('Baseline portfolio evidence');
  await page.goto('/dashboard.html');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('agenticed_portfolio')).w1.note)).toBe('Baseline portfolio evidence');
  await expect(page.locator('h1')).toBeVisible();
});

test('chatbot opens, answers using local fixture and closes', async ({ page }) => {
  await page.goto('/');
  await page.locator('.aec-launcher').click();
  await expect(page.locator('#aec-panel')).toBeVisible();
  await page.getByRole('textbox', { name: 'Your question' }).fill('What is retrieval?');
  await page.locator('.aec-send').click();
  await expect(page.locator('.aec-log')).toContainText('Local test response: retrieval');
  await page.getByRole('button', { name: 'Close assistant' }).click();
  await expect(page.locator('#aec-panel')).toBeHidden();
});

test('metrics failure leaves unavailable values instead of inventing zeros', async ({ page }) => {
  await page.route('**/rpc/get_visit_stats', route => route.fulfill({ status: 503, body: '{}' }));
  await page.goto('/');
  await expect(page.locator('#impact-certified')).toHaveText('7');
  await expect(page.locator('#impact-sessions')).toHaveText('—');
  await expect(page.locator('#impact-visits')).toHaveText('—');
});
