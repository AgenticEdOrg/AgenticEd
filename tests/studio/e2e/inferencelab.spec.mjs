import { test, expect } from 'playwright/test';

test.beforeEach(async ({ context, baseURL }) => {
  await context.route('**/*', route => new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort());
});
const noOverflow = page => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

test('memory: inputs recompute, presets, comparison, invalid input, budget wording and reset', async ({ page }) => {
  await page.goto('/studio/inferencelab/gpu-memory/');
  await expect(page.getByTestId('kv-mib')).toContainText('512 MiB');
  await expect(page.getByTestId('memory-total')).toContainText('15.401 GiB');
  await page.getByRole('button', { name: 'Save as scenario A' }).click();
  const requests = page.getByRole('spinbutton', { name: 'Active requests' });
  await requests.fill('2');
  await expect(page.getByTestId('kv-mib')).toContainText('1,024 MiB');
  await expect(page.getByRole('table', { name: /Scenario comparison/ })).toContainText('0.500 GiB');
  for (const value of ['-1', '1.5', '']) {
    await requests.fill(value);
    await expect(requests).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByRole('alert')).toContainText('Check your inputs');
    await expect(page.getByTestId('memory-total')).toHaveCount(0);
  }
  await requests.fill('1');
  await page.getByRole('spinbutton', { name: 'KV heads' }).fill('5');
  await expect(page.getByRole('alert')).toContainText('divide evenly');
  const preset = page.getByRole('combobox', { name: 'Model preset' });
  await preset.focus();
  await page.keyboard.press('ArrowDown');
  await expect(preset).toHaveValue('qwen2.5-7b-instruct');
  await expect(page.getByTestId('kv-mib')).toContainText('57,344 bytes per token');
  await page.getByRole('combobox', { name: 'Weight precision' }).selectOption('4');
  await page.getByRole('spinbutton', { name: 'Memory budget' }).fill('999999999999');
  await expect(page.getByTestId('budget-note')).toContainText('does not tell you whether the model will run');
  expect(await noOverflow(page)).toBe(true);
  await page.getByRole('button', { name: 'Reset experiment' }).click();
  await expect(page.getByTestId('memory-total')).toContainText('15.401 GiB');
});

test('kv cache: step, play, pause, run to end, keyboard, new seed and invalid input', async ({ page }) => {
  await page.goto('/studio/inferencelab/kv-cache/');
  const status = page.getByTestId('paging-status');
  await expect(status).toContainText('Step 0.');
  const step = page.getByRole('button', { name: 'Step', exact: true });
  await step.focus();
  await page.keyboard.press('Enter');
  await expect(status).toContainText('Step 1.');
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(status).not.toContainText('Step 1.');
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'Run to end' }).click();
  await expect(status).toContainText('All requests finished or rejected.');
  await expect(page.getByTestId('paging-totals')).toContainText('0logical tokens');
  await page.getByText('Show the timeline as a table').click();
  await expect(page.getByRole('table', { name: /Timeline/ })).toBeVisible();
  await page.getByRole('spinbutton', { name: 'Seed' }).fill('7');
  await expect(status).toContainText('Step 0.');
  await page.getByRole('spinbutton', { name: 'Block size' }).fill('0');
  await expect(page.getByRole('alert')).toContainText('Check your inputs');
  await page.getByRole('spinbutton', { name: 'Block size' }).fill('16');
  await expect(page.getByRole('table', { name: /three head layouts/ })).toContainText('MQA');
  expect(await noOverflow(page)).toBe(true);
});

test('quantization: values, presets, clip control, format inspection and invalid text', async ({ page }) => {
  await page.goto('/studio/inferencelab/quantization/');
  const summary = page.getByRole('table', { name: /Format summary/ });
  await expect(summary).toContainText('INT4');
  const values = page.getByRole('textbox', { name: /Values/ });
  await values.fill('7, -7, 3.5, 0.4');
  await page.getByRole('combobox', { name: 'Inspect format' }).selectOption('int4');
  await expect(page.getByRole('table', { name: /INT4 · each value/ })).toContainText('code 4');
  await page.getByRole('button', { name: 'Beyond FP16 limits' }).click();
  await page.getByRole('combobox', { name: 'Inspect format' }).selectOption('fp16');
  await expect(page.getByRole('table', { name: /FP16 · each value/ })).toContainText('overflow');
  await page.getByRole('button', { name: 'All zeros' }).click();
  await page.getByRole('combobox', { name: 'Inspect format' }).selectOption('int8');
  await expect(page.getByTestId('format-note')).toContainText('Every value is zero');
  await page.getByRole('button', { name: 'Small weights' }).click();
  await page.getByRole('button', { name: 'My clip threshold' }).click();
  await page.getByRole('spinbutton', { name: 'Clip threshold' }).fill('0.5');
  await expect(page.getByRole('table', { name: /INT8 · each value/ })).toContainText('(clipped)');
  await values.fill('1, banana');
  await expect(page.getByRole('alert')).toContainText('separated by commas');
  await expect(summary).toHaveCount(0);
  await expect(page.getByText('do not measure how accurate')).toHaveCount(0);
  await page.getByRole('button', { name: 'Reset experiment' }).click();
  await expect(page.getByText('do not measure how accurate')).toBeVisible();
  expect(await noOverflow(page)).toBe(true);
});

test('prefill-decode: bottlenecks, sensitivity to each limit, honest labels, comparison and invalid input', async ({ page }) => {
  await page.goto('/studio/inferencelab/prefill-decode/');
  const stages = page.getByRole('table', { name: /Work by stage/ });
  await expect(stages.getByRole('row', { name: /^Prefill/ })).toContainText('compute');
  await expect(stages.getByRole('row', { name: /First decode step/ })).toContainText('memory bandwidth');
  await expect(page.getByTestId('model-label')).toHaveText('Modeled lower bound, not a measurement.');
  await page.getByRole('button', { name: 'Save as scenario A' }).click();
  const before = await page.getByTestId('timing').textContent();
  await page.getByRole('spinbutton', { name: 'Memory bandwidth (bytes/s)' }).fill('2000000000000');
  await expect(page.getByTestId('timing')).not.toHaveText(before);
  await expect(page.getByRole('table', { name: /Scenario comparison/ })).toContainText('Mean time per output token');
  const mid = await page.getByTestId('timing').textContent();
  await page.getByRole('spinbutton', { name: 'Peak compute (FLOP/s)' }).fill('50000000000000');
  await expect(page.getByTestId('timing')).not.toHaveText(mid);
  await page.getByRole('spinbutton', { name: 'Compute efficiency' }).fill('0.5');
  await expect(page.getByTestId('model-label')).toContainText('with your efficiencies');
  await page.getByRole('spinbutton', { name: 'Output tokens' }).fill('1');
  await expect(page.getByTestId('timing')).toContainText('n/a (one token)');
  await page.getByRole('spinbutton', { name: 'Batch size' }).fill('0');
  await expect(page.getByRole('alert')).toContainText('Check your inputs');
  await expect(page.getByTestId('timing')).toHaveCount(0);
  await page.getByRole('button', { name: 'Reset experiment' }).click();
  await expect(page.getByRole('img', { name: /Roofline/ })).toBeVisible();
  expect(await noOverflow(page)).toBe(true);
});

test('batching: worker run, same-seed replay, stale notice, cancel and invalid input', async ({ page }) => {
  await page.goto('/studio/inferencelab/batching/');
  const status = page.getByTestId('run-status');
  const table = page.getByRole('table', { name: /Per-policy results/ });
  await expect(status).toHaveText('Run finished.');
  await expect(page.getByTestId('conservation')).not.toContainText('mismatch');
  const first = await table.textContent();
  await page.getByRole('button', { name: 'Run simulation' }).click();
  await expect(status).toHaveText('Run finished.');
  expect(await table.textContent()).toBe(first);
  await page.getByRole('spinbutton', { name: 'Seed' }).fill('7');
  await expect(page.getByTestId('stale-note')).toBeVisible();
  await page.getByRole('button', { name: 'Run simulation' }).click();
  await expect(page.getByTestId('stale-note')).toHaveCount(0);
  await expect(table).not.toHaveText(first);
  // A heavy input (500 requests x 3,000 output tokens, batch size 1) needs many worker chunks; cancel it.
  for (const [name, value] of [['Requests', '500'], ['Longest output', '3000'], ['Shortest output', '3000'], ['Batch size', '1'], ['Simulation horizon', '3600000']]) {
    await page.getByRole('spinbutton', { name, exact: true }).fill(value);
  }
  await page.getByRole('button', { name: 'Run simulation' }).click();
  await expect(status).toContainText('Running');
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(status).toContainText('Run cancelled');
  await page.getByRole('spinbutton', { name: 'Warm-up (excluded)' }).fill('4000000');
  await expect(page.getByRole('alert')).toContainText('Warm-up must end before');
  await expect(page.getByRole('button', { name: 'Run simulation' })).toBeDisabled();
  await page.getByRole('button', { name: 'Reset inputs' }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(await noOverflow(page)).toBe(true);
});

test('scenarios: save only on request, load, export, import, refuse bad files, keyboard and related links', async ({ page }) => {
  await page.goto('/studio/inferencelab/gpu-memory/');
  const key = 'agenticed:studio:inferencelab:scenario:gpu-memory:v1';
  const message = page.getByTestId('scenario-message');
  expect(await page.evaluate(k => localStorage.getItem(k), key)).toBeNull();
  await page.getByRole('spinbutton', { name: 'Active requests' }).fill('2');
  await expect(page.getByTestId('kv-mib')).toContainText('1,024 MiB');
  const save = page.getByRole('button', { name: 'Save in this browser' });
  await save.focus();
  await page.keyboard.press('Enter');
  await expect(message).toContainText('Saved in this browser only');
  expect(JSON.parse(await page.evaluate(k => localStorage.getItem(k), key)).parameters.activeRequests).toBe(2);
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export scenario file' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('agenticed-gpu-memory-scenario.json');
  const exported = JSON.parse(await (await download.createReadStream()).toArray().then(chunks => Buffer.concat(chunks).toString('utf8')));
  expect(exported).toMatchObject({ format: 'agenticed-studio-scenario', formatVersion: 1, experimentId: 'gpu-memory', experimentVersion: '1.0.0' });
  await page.getByRole('button', { name: 'Reset experiment' }).click();
  await expect(page.getByTestId('kv-mib')).toContainText('512 MiB');
  await page.getByRole('button', { name: 'Load saved scenario' }).click();
  await expect(page.getByTestId('kv-mib')).toContainText('1,024 MiB');
  await expect(message).toContainText('recalculated');
  const fileInput = page.getByLabel(/Import scenario file/);
  const upload = (text, name = 'scenario.json') => fileInput.setInputFiles({ name, mimeType: 'application/json', buffer: Buffer.from(text) });
  await page.getByRole('button', { name: 'Reset experiment' }).click();
  await upload(JSON.stringify({ ...exported, parameters: { ...exported.parameters, activeRequests: 4 }, summary: [['KV cache', 'trust me: 1 byte']] }));
  await expect(page.getByTestId('kv-mib')).toContainText('2,048 MiB');
  for (const [text, reason] of [['{ broken', 'not valid JSON'], [JSON.stringify({ ...exported, experimentId: 'batching' }), 'for the "batching" experiment'],
    [JSON.stringify({ ...exported, parameters: { ...exported.parameters, kvHeads: 5 } }), 'not valid'], ['x'.repeat(70 * 1024), 'larger than 64 KiB']]) {
    await upload(text);
    await expect(message).toContainText(reason);
    await expect(page.getByTestId('kv-mib')).toContainText('2,048 MiB');
  }
  await page.getByRole('button', { name: 'Delete saved scenario' }).click();
  expect(await page.evaluate(k => localStorage.getItem(k), key)).toBeNull();
  await expect(page.getByRole('button', { name: 'Load saved scenario' })).toBeDisabled();
  await expect(page.getByRole('navigation', { name: 'Where to go next' }).getByRole('link', { name: 'KV cache growth and paging' })).toHaveAttribute('href', '/studio/inferencelab/kv-cache/');
  expect(await noOverflow(page)).toBe(true);
});

test('catalog: lab filter and search find every InferenceLab experiment', async ({ page }) => {
  await page.goto('/studio/');
  const cards = page.locator('.catalog .experiment-card');
  await expect(cards).toHaveCount(10); // 5 ConceptLab + 5 InferenceLab
  await page.getByRole('group', { name: 'Filter by lab' }).getByRole('button', { name: 'InferenceLab' }).click();
  await expect(cards).toHaveCount(5);
  await page.getByRole('searchbox', { name: 'Search experiments' }).fill('batching');
  await expect(cards).toHaveCount(1);
  await page.getByRole('group', { name: 'Filter by lab' }).getByRole('button', { name: 'ConceptLab' }).click();
  await expect(page.getByText('No matching experiment yet')).toBeVisible();
  await page.getByRole('button', { name: 'Clear search' }).click();
  await expect(cards).toHaveCount(10);
  await page.getByRole('group', { name: 'Filter by lab' }).getByRole('button', { name: 'ConceptLab' }).click();
  await expect(cards).toHaveCount(5);
});

test('learning aids: why line, hints after a wrong try, learned card, glossary keyboard toggletip, reviewer details and start order', async ({ page }) => {
  await page.goto('/studio/inferencelab/');
  await expect(page.getByTestId('lab-why')).toContainText('Why this matters');
  await expect(page.locator('.lab-path > li').first()).toContainText('Step 1 · Start here');
  await expect(page.locator('.lab-path > li').first().getByRole('link', { name: 'Open experiment: GPU memory estimator' })).toBeVisible();
  await expect(page.locator('.lab-path > li')).toHaveCount(5);

  await page.goto('/studio/inferencelab/gpu-memory/');
  await expect(page.getByTestId('why-line')).toContainText('Why this matters');
  const feedback = page.getByTestId('challenge-feedback');
  await expect(feedback).not.toContainText('Hint');
  await page.getByRole('button', { name: 'Everything doubles' }).click();
  await expect(feedback).toContainText('Not quite');
  await expect(feedback).toContainText('Hint: Weights are shared by every request');
  await expect(feedback).toContainText('Try another answer.');
  await expect(feedback.getByRole('heading', { name: 'What you just learned' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Only the KV cache doubles' }).click();
  await expect(feedback.getByRole('heading', { name: 'What you just learned' })).toBeVisible();
  await expect(feedback).toContainText('Found after 1 wrong guess');
  await expect(feedback).not.toContainText('Hint');

  const term = page.getByRole('button', { name: 'KV cache (definition)' });
  await expect(term).toHaveAttribute('aria-expanded', 'false');
  await term.focus();
  await page.keyboard.press('Enter');
  await expect(term).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('note').filter({ hasText: 'Saved keys and values' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('note').filter({ hasText: 'Saved keys and values' })).toBeHidden();

  await expect(page.getByText('IL-D01 (model presets)')).toBeHidden();
  await page.getByText('For reviewers').click();
  await expect(page.getByText('IL-D01 (model presets)', { exact: false })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Assumptions & limits' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Where to go next' }).getByRole('link', { name: 'Attention, step by step' })).toBeVisible();
  expect(await noOverflow(page)).toBe(true);
});
