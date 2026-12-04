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
