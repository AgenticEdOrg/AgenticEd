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

test('Studio and all lab routes load directly and survive refresh without API calls', async ({ page, baseURL }) => {
  const errors = [];
  const apiCalls = [];
  page.on('pageerror', error => errors.push(error.message));
  // Same-origin, build-hashed static data files (vocabularies, embedding dataset) are page assets, not API calls.
  const staticData = /^\/studio\/(embeddings|tokenizers)\/[a-z0-9_-]+\.json$/;
  page.on('request', request => {
    const url = new URL(request.url());
    if (['fetch', 'xhr'].includes(request.resourceType()) && !(url.origin === new URL(baseURL).origin && staticData.test(url.pathname))) apiCalls.push(request.url());
  });
  for (const [route, heading] of [['', 'Turn curiosity'], ['conceptlab/', 'ConceptLab'], ['inferencelab/', 'InferenceLab'], ['paper2lab/', 'Paper2Lab'], ['conceptlab/softmax/', 'Scores to probabilities'], ['conceptlab/attention/', 'Attention, step by step'], ['conceptlab/tokenizers/', 'Text to tokens'], ['conceptlab/sampling/', 'Choosing the next token'], ['conceptlab/embeddings/', 'Meaning as vectors'], ['inferencelab/gpu-memory/', 'GPU memory'], ['inferencelab/kv-cache/', 'KV cache'], ['inferencelab/quantization/', 'Quantization'], ['inferencelab/prefill-decode/', 'Prefill'], ['inferencelab/batching/', 'Batching']]) {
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
  await search.fill('attention');
  // Attention, plus KV cache paging, which is tagged grouped-query-attention (GQA).
  await expect(page.getByRole('link', { name: 'Open experiment' })).toHaveCount(2);
  await expect(page.getByRole('link', { name: 'Open experiment: Attention, step by step' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open experiment: KV cache growth and paging' })).toBeVisible();
  await search.fill('not yet built');
  await expect(page.getByText('No matching experiment yet')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open experiment' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Clear search' }).click();
  await expect(page.getByRole('link', { name: 'Open experiment' })).toHaveCount(10); // 5 ConceptLab + 5 InferenceLab
  await page.getByRole('link', { name: 'Open experiment: Scores to probabilities' }).click();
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
  await expect(page.getByRole('heading', { name: 'What’s planned' })).toBeVisible();
  await page.getByRole('navigation', { name: 'Studio navigation' }).getByRole('link', { name: 'InferenceLab' }).click();
  await expect(page.locator('h1')).toContainText('InferenceLab');
  await expect(page.getByRole('link', { name: 'Open experiment: GPU memory estimator' })).toBeVisible();
  // Every InferenceLab topic is available now, so no empty "What's planned" list is shown.
  await expect(page.getByRole('heading', { name: 'What’s planned' })).toHaveCount(0);
  await expect(page.getByText('5 experiments available')).toBeVisible();
  await page.getByRole('link', { name: 'Back to Academy' }).click();
  await expect(page).toHaveURL(/\/index.html$/);
});

test('attention matrices drive every stage, and the challenge checks the computed weight', async ({ page }) => {
  await page.goto('/studio/conceptlab/attention/');
  await expect(page.getByTestId('scores-2-2')).toHaveText('2.0000');
  await page.getByRole('button', { name: '4. Weights' }).click();
  await expect(page.getByTestId('weights-2-2')).toHaveText('0.5035');
  for (const row of [0, 1, 2]) await expect(page.getByTestId(`row-sum-${row}`)).toHaveText('1.000000');
  await expect(page.getByTestId('challenge-feedback')).toContainText('Not yet');
  await page.getByRole('spinbutton', { name: 'Q row T3, column d1' }).fill('10');
  await page.getByRole('spinbutton', { name: 'Q row T3, column d2' }).fill('-10');
  await expect(page.getByTestId('weights-2-0')).toHaveText('0.9992');
  await expect(page.getByTestId('challenge-feedback')).toContainText('Challenge complete. T3 gives 99.92%');
  await page.getByRole('button', { name: '5. Output' }).click();
  await expect(page.getByTestId('output-0-0')).toHaveText('1.2033');
});

test('causal and fully masked presets give exact zeros and explain the empty row', async ({ page }) => {
  await page.goto('/studio/conceptlab/attention/');
  await page.getByRole('button', { name: 'Exactly 0%' }).click();
  await expect(page.getByText('gets exactly zero weight', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: /^Causal mask no looking ahead/ }).click();
  await page.getByRole('button', { name: '3. Masked' }).click();
  await expect(page.getByTestId('masked-0-2')).toContainText('masked');
  await page.getByRole('button', { name: '4. Weights' }).click();
  await expect(page.getByTestId('weights-0-0')).toHaveText('1.0000');
  await expect(page.getByTestId('weights-0-2')).toHaveText('0.0000');
  await expect(page.getByTestId('weights-1-1')).toHaveText('0.6698');
  await page.getByRole('button', { name: /^Fully masked row/ }).click();
  await expect(page.getByTestId('fully-masked-warning')).toContainText('T1 has nothing to attend to');
  await expect(page.getByTestId('row-sum-0')).toHaveText('0.000000');
  await expect(page.getByTestId('row-sum-1')).toHaveText('1.000000');
  await page.getByRole('button', { name: 'Allow T1 to attend to T1' }).click();
  await expect(page.getByTestId('fully-masked-warning')).toHaveCount(0);
  await expect(page.getByTestId('row-sum-0')).toHaveText('1.000000');
});

test('invalid attention inputs hide stale results, dimensions resize, and the page recovers', async ({ page }) => {
  await page.goto('/studio/conceptlab/attention/');
  const cell = page.getByRole('spinbutton', { name: 'Q row T1, column d1' });
  for (const value of ['11', '']) {
    await cell.fill(value);
    await expect(cell).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByRole('alert')).toContainText('Check your matrices');
    await expect(page.getByTestId('scores-0-0')).toHaveCount(0);
  }
  await cell.fill('1');
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.getByLabel('Tokens').selectOption('4');
  await expect(page.getByRole('spinbutton', { name: 'V row T4, column v1' })).toHaveValue('0');
  await expect(page.getByTestId('scores-3-3')).toHaveText('0.0000');
  await page.getByLabel('Key size dₖ').selectOption('1');
  await expect(page.getByRole('spinbutton', { name: 'Q row T1, column d2' })).toHaveCount(0);
  await page.getByLabel('Tokens').selectOption('2');
  await expect(page.getByTestId('challenge-feedback')).toContainText('Add a third token');
});

test('attention stages, plain table and reset work from the keyboard', async ({ page }) => {
  await page.goto('/studio/conceptlab/attention/');
  await page.getByRole('spinbutton', { name: 'K row T2, column d2' }).fill('5');
  const next = page.getByRole('button', { name: 'Next stage →' });
  await next.focus();
  for (let step = 0; step < 4; step += 1) await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Output · weights × V' })).toBeVisible();
  await expect(next).toBeDisabled();
  const plain = page.getByRole('button', { name: 'Plain table' });
  await plain.focus();
  await page.keyboard.press('Space');
  await expect(plain).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('table.heatmap.plain')).toHaveCount(1);
  await page.getByRole('button', { name: 'Reset experiment' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('spinbutton', { name: 'K row T2, column d2' })).toHaveValue('1');
  await expect(page.getByRole('heading', { name: 'Raw scores · Q Kᵀ' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('tokenizers load real vocabularies and compare Unicode text', async ({ page }) => {
  await page.goto('/studio/conceptlab/tokenizers/');
  await expect(page.getByTestId('gpt2-count')).toContainText('tokens', { timeout: 20000 });
  await expect(page.getByTestId('o200k_base-count')).toContainText('tokens', { timeout: 20000 });
  await page.getByRole('button', { name: 'o200k_base', exact: true }).click();
  await expect(page.getByText('far fewer tokens here', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Japanese' }).click();
  await expect(page.getByTestId('gpt2-count')).toHaveText('10 tokens');
  await expect(page.getByTestId('o200k_base-count')).toHaveText('2 tokens');
  await page.getByRole('button', { name: 'Emoji' }).click();
  await expect(page.getByTestId('gpt2-count')).toHaveText('7 tokens');
  await expect(page.locator('[data-testid^="gpt2-token-"].partial').first()).toBeVisible();
  await page.getByRole('button', { name: 'Table view' }).click();
  await expect(page.getByRole('table', { name: /GPT-2 tokens/ })).toBeVisible();
  await page.getByRole('button', { name: 'Numbers' }).click();
  await expect(page.getByTestId('challenge-feedback')).toContainText('Challenge complete. GPT-2 uses 9 tokens and o200k_base uses 10');
  await page.getByRole('textbox', { name: /Your text/ }).fill('');
  await expect(page.getByTestId('gpt2-empty')).toBeVisible();
  await expect(page.getByTestId('text-statistics')).toContainText('0 characters');
  expect(page.url()).not.toContain('Numbers');
});

test('tokenizer text limit, cost arithmetic and reset', async ({ page }) => {
  await page.goto('/studio/conceptlab/tokenizers/');
  const box = page.getByRole('textbox', { name: /Your text/ });
  await box.fill('a'.repeat(2001));
  await expect(box).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByRole('alert')).toContainText('Text is too long');
  await box.fill('Hello, world!');
  await expect(page.getByTestId('gpt2-count')).toHaveText('4 tokens', { timeout: 20000 });
  await page.getByLabel('Price per 1M input tokens (USD)').fill('2.5');
  await expect(page.getByTestId('cost-estimate')).toContainText('GPT-2: 4 × $2.5 ÷ 1,000,000 = $0.00001000');
  await expect(page.getByTestId('cost-estimate')).toContainText('(no date entered)');
  await page.getByRole('button', { name: 'Reset experiment' }).click();
  await expect(box).toHaveValue('Tokenization splits text into pieces. Unbelievable!');
  await expect(page.getByTestId('cost-estimate')).toHaveCount(0);
});

test('tokenizer download failure, integrity failure and cancellation are explicit and recoverable', async ({ page }) => {
  const context = page.context();
  await context.route('**/studio/tokenizers/o200k_base-*.json', route => route.abort());
  await context.route('**/studio/tokenizers/gpt2-*.json', route => route.fulfill({ status: 200, contentType: 'application/json', body: '{"tampered":true}' }));
  await page.goto('/studio/conceptlab/tokenizers/');
  await expect(page.getByTestId('o200k_base-status')).toContainText('could not be', { timeout: 20000 });
  await expect(page.getByTestId('gpt2-status')).toContainText('failed its integrity check');
  await context.unroute('**/studio/tokenizers/gpt2-*.json');
  await context.unroute('**/studio/tokenizers/o200k_base-*.json');
  let release;
  const held = new Promise(resolve => { release = resolve; });
  await context.route('**/studio/tokenizers/o200k_base-*.json', async route => { await held; await route.continue(); });
  await page.getByTestId('gpt2-status').getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByTestId('gpt2-count')).toContainText('tokens', { timeout: 20000 });
  await page.getByRole('button', { name: 'Cancel loading' }).click();
  await expect(page.getByTestId('o200k_base-status')).toContainText('Loading cancelled');
  release();
  await context.unroute('**/studio/tokenizers/o200k_base-*.json');
  await page.getByTestId('o200k_base-status').getByRole('button', { name: 'Load again' }).click();
  await expect(page.getByTestId('o200k_base-count')).toContainText('tokens', { timeout: 20000 });
});

test('sampling controls change probabilities, filters, seeded draws and the challenge', async ({ page }) => {
  await page.goto('/studio/conceptlab/sampling/');
  await expect(page.getByTestId('synthetic-label')).toContainText('Synthetic scores');
  await expect(page.getByTestId('final-0')).toHaveText('61.50%');
  const firstSequence = await page.getByTestId('sequence').textContent();
  await page.getByRole('button', { name: /^Its probability goes up/ }).click();
  await expect(page.getByText('from 61.5% to 85.9% here', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: /^Sharper/ }).click();
  await expect(page.getByTestId('final-0')).toHaveText('85.88%');
  await page.getByRole('button', { name: /^Greedy/ }).click();
  await expect(page.getByTestId('final-0')).toHaveText('100.00%');
  await expect(page.getByTestId('count-0')).toHaveText('200');
  await expect(page.getByTestId('status-1')).toHaveText('Not the top token (greedy)');
  await page.getByRole('button', { name: /^Top-p 0\.9/ }).click();
  await expect(page.getByTestId('status-2')).toHaveText('Kept');
  await expect(page.getByTestId('status-3')).toHaveText('Removed by top-p');
  await expect(page.getByTestId('count-3')).toHaveText('0');
  await page.getByRole('button', { name: /^Top-k 2/ }).click();
  await expect(page.getByTestId('challenge-feedback')).toContainText('Challenge complete. Two tokens remain and the leader has 75.03%');
  await page.getByRole('button', { name: 'Save this run to compare' }).click();
  await expect(page.getByRole('table', { name: /Saved runs/ })).toContainText('Run 1');
  await page.getByLabel('Seed').fill('7');
  await expect(page.getByTestId('sequence')).not.toHaveText(firstSequence ?? '');
  await page.getByLabel('Seed').fill('42');
  await page.getByRole('button', { name: /^Top-k 2/ }).click();
  await page.getByLabel('Top-k (0 = off)').fill('0');
  await expect(page.getByTestId('sequence')).toHaveText(firstSequence ?? '');
});

test('sampling validation, token count changes and keyboard reset', async ({ page }) => {
  await page.goto('/studio/conceptlab/sampling/');
  await page.getByLabel('Logit for token 1').fill('25');
  await expect(page.getByRole('alert')).toContainText('Check your settings');
  await expect(page.getByTestId('final-0')).toHaveCount(0);
  await page.getByLabel('Logit for token 1').fill('3.2');
  await page.getByLabel('Token 2 label').fill('mat');
  await expect(page.getByRole('alert')).toContainText('Token labels must be different');
  await page.getByLabel('Token 2 label').fill('sofa');
  await page.getByLabel('Candidate tokens').selectOption('3');
  await expect(page.getByLabel('Logit for token 4')).toHaveCount(0);
  await expect(page.getByTestId('final-2')).toBeVisible();
  await page.getByLabel('Temperature (exact)').fill('6');
  await expect(page.getByRole('alert')).toBeVisible();
  await page.getByRole('button', { name: 'Reset experiment' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('final-0')).toHaveText('61.50%');
  await expect(page.getByLabel('Logit for token 5')).toHaveValue('-1.5');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('embeddings compare real vectors, normalize, rank neighbours and disclose map distortion', async ({ page }) => {
  await page.goto('/studio/conceptlab/embeddings/');
  await expect(page.getByTestId('real-label')).toContainText('Real vectors from all-MiniLM-L6-v2');
  await expect(page.getByTestId('cosine')).toHaveText('0.5580');
  await expect(page.getByTestId('euclidean')).toHaveText('5.2010');
  await expect(page.getByTestId('neighbour-0')).toContainText('A kitten is sleeping');
  await expect(page.getByTestId('distortion')).toContainText('2D map keeps 25.7% of the variation');
  await page.getByRole('button', { name: 'Normalize vectors to length 1' }).click();
  await expect(page.getByTestId('cosine')).toHaveText('0.5580');
  await expect(page.getByTestId('euclidean')).toHaveText('0.9403');
  await page.getByLabel('Sentence B').selectOption('photosynthesis');
  await expect(page.getByTestId('challenge-feedback')).toContainText('Challenge complete. animals and science: cosine 0.284');
  await page.getByRole('button', { name: 'Table view' }).click();
  await expect(page.getByRole('table', { name: /All sentences/ })).toBeVisible();
  await expect(page.getByTestId('provenance')).toContainText('751bff37182d');
  await page.getByRole('button', { name: 'Reset experiment' }).click();
  await expect(page.getByTestId('euclidean')).toHaveText('5.2010');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('embedding dataset download and integrity failures are explicit, with retry', async ({ page }) => {
  const context = page.context();
  await context.route('**/studio/embeddings/*.json', route => route.abort());
  await page.goto('/studio/conceptlab/embeddings/');
  await expect(page.getByTestId('dataset-status')).toContainText('could not be downloaded');
  await expect(page.getByTestId('cosine')).toHaveCount(0);
  await context.unroute('**/studio/embeddings/*.json');
  await context.route('**/studio/embeddings/*.json', route => route.fulfill({ status: 200, contentType: 'application/json', body: '{"sentences":[]}' }));
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByTestId('dataset-status')).toContainText('failed its integrity check');
  await context.unroute('**/studio/embeddings/*.json');
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByTestId('cosine')).toHaveText('0.5580');
});

test('scenarios save, survive refresh, restore and compare without touching Academy storage keys', async ({ page }) => {
  await page.goto('/studio/conceptlab/sampling/');
  await page.evaluate(() => { localStorage.setItem('agenticed_progress', '{"week1":true}'); localStorage.setItem('quizResults', '[1]'); });
  const legacy = await page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter(key => !key.startsWith('agenticed:studio:')).map(key => [key, localStorage.getItem(key)])));
  await page.getByRole('button', { name: /^Top-k 2/ }).click();
  await page.getByLabel('Scenario name').fill('Two choices');
  await page.getByRole('button', { name: 'Save scenario' }).click();
  await expect(page.getByTestId('scenario-message')).toContainText('Saved “Two choices”');
  await expect(page.getByTestId('challenge-progress')).toContainText('Challenge completed on');
  await page.getByRole('button', { name: /^Greedy/ }).click();
  await page.getByRole('button', { name: 'Save scenario' }).click();
  await page.reload();
  await expect(page.getByRole('list', { name: 'Saved scenarios' }).getByRole('listitem')).toHaveCount(2);
  await page.getByRole('button', { name: 'Restore Two choices' }).click();
  await expect(page.getByTestId('final-0')).toHaveText('75.03%');
  for (const box of await page.getByRole('list', { name: 'Saved scenarios' }).getByRole('checkbox').all()) await box.check();
  await expect(page.getByRole('table', { name: /Comparing “Two choices”/ })).toContainText('topK');
  await page.getByRole('button', { name: 'Delete Scenario 2' }).click();
  await expect(page.getByRole('list', { name: 'Saved scenarios' }).getByRole('listitem')).toHaveCount(1);
  expect(await page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter(key => !key.startsWith('agenticed:studio:')).map(key => [key, localStorage.getItem(key)])))).toEqual(legacy);
  expect(page.url()).not.toContain('Two');
});

test('ConceptLab path filters, shows progress, exports, rejects bad imports and restores from an export', async ({ page }) => {
  await page.goto('/studio/conceptlab/softmax/');
  await page.getByRole('button', { name: 'Save scenario' }).click();
  await page.goto('/studio/conceptlab/');
  await expect(page.getByTestId('path-attention-qkv')).toContainText('Builds on Scores to probabilities');
  await page.getByLabel('Difficulty').selectOption('beginner');
  await expect(page.locator('.path-item')).toHaveCount(2);
  await page.getByLabel('Filter by concept').fill('nothing-matches');
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page.locator('.path-item')).toHaveCount(5);
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export saved work' }).click();
  const exported = await (await downloadPromise).path().then(path => import('node:fs').then(fs => fs.readFileSync(path, 'utf8')));
  expect(JSON.parse(exported).format).toBe('agenticed-studio-conceptlab');
  const fileInput = page.getByLabel('Choose an exported ConceptLab file');
  await fileInput.setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('not json') });
  await expect(page.getByTestId('data-message')).toContainText('Import failed: That file is not valid JSON');
  await fileInput.setInputFiles({ name: 'old.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ format: 'agenticed-studio-conceptlab', version: 2, scenarios: [], challenges: {} })) });
  await expect(page.getByTestId('data-message')).toContainText('format version 2');
  await page.getByRole('button', { name: 'Clear saved work' }).click();
  await page.getByRole('button', { name: 'Confirm: clear everything' }).click();
  await expect(page.getByTestId('data-message')).toContainText('Cleared');
  await fileInput.setInputFiles({ name: 'export.json', mimeType: 'application/json', buffer: Buffer.from(exported) });
  await expect(page.getByTestId('data-message')).toContainText('Imported 1 scenario');
  await page.goto('/studio/conceptlab/softmax/');
  await expect(page.getByRole('list', { name: 'Saved scenarios' }).getByRole('listitem')).toHaveCount(1);
});

test('cross-lab links carry only an experiment ID and offer a keyboard-reachable way back', async ({ page }) => {
  await page.goto('/studio/conceptlab/attention/');
  const visit = page.getByRole('link', { name: 'Visit InferenceLab' });
  await visit.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/studio\/inferencelab\/\?from=attention-qkv$/);
  await expect(page.getByTestId('return-banner')).toContainText('You came from Attention, step by step');
  await page.getByRole('link', { name: 'Return to Attention, step by step' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('h1')).toContainText('Attention, step by step');
  await page.goto('/studio/paper2lab/?from=%3Cscript%3Ealert(1)%3C%2Fscript%3E');
  await expect(page.getByTestId('return-banner')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('blocked storage keeps experiments usable and explains that saving is unavailable', async ({ page }) => {
  await page.addInitScript(() => { Storage.prototype.getItem = () => { throw new Error('Storage disabled'); }; Storage.prototype.setItem = () => { throw new Error('Storage disabled'); }; });
  await page.goto('/studio/conceptlab/sampling/');
  await expect(page.getByTestId('storage-unavailable')).toBeVisible();
  await page.getByRole('button', { name: /^Top-k 2/ }).click();
  await expect(page.getByTestId('challenge-feedback')).toContainText('Challenge complete');
});

test('accessibility and responsive sweep of every Studio route (CL-06)', async ({ page }) => {
  const routes = ['', 'conceptlab/', 'inferencelab/', 'paper2lab/', 'conceptlab/softmax/', 'conceptlab/attention/', 'conceptlab/tokenizers/', 'conceptlab/sampling/', 'conceptlab/embeddings/'];
  const unnamed = /^\s*- (button|link|textbox|combobox|checkbox|spinbutton|slider|searchbox)(?=\s*(\[|:|$))/m;
  for (const width of [320, 768, 1024]) {
    await page.setViewportSize({ width, height: 800 });
    for (const route of routes) {
      await page.goto('/studio/' + route);
      if (route === 'conceptlab/embeddings/') await expect(page.getByTestId('cosine')).toBeVisible();
      if (route === 'conceptlab/tokenizers/') await expect(page.getByTestId('o200k_base-count')).toBeVisible({ timeout: 20000 });
      const facts = await page.evaluate(() => {
        const ids = [...document.querySelectorAll('[id]')].map(element => element.id);
        return { overflow: document.documentElement.scrollWidth - window.innerWidth, h1: document.querySelectorAll('h1').length, lang: document.documentElement.lang,
          duplicateIds: ids.filter((id, i) => ids.indexOf(id) !== i), imagesWithoutAlt: document.querySelectorAll('img:not([alt])').length };
      });
      expect(facts, `${route} at ${width}px`).toEqual({ overflow: 0, h1: 1, lang: 'en', duplicateIds: [], imagesWithoutAlt: 0 });
      const snapshot = await page.locator('.studio-root').ariaSnapshot();
      expect(snapshot.match(unnamed)?.[0] ?? null, `${route} at ${width}px has a control without an accessible name`).toBeNull();
    }
  }
});
