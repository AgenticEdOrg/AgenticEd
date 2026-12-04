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
