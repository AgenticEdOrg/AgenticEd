import { test, expect } from 'playwright/test';
import { readFile } from 'node:fs/promises';

test('one statement generates and exports a proposal', async ({page}) => {
  await page.addInitScript(() => Object.defineProperty(window, 'LanguageModel', {value: undefined}));
  await page.goto('/studio/');
  await page.locator('.lab-card.researchlab').click();
  await expect(page.getByRole('textbox')).toHaveCount(1);
  await expect(page.getByText(/codex/i)).toHaveCount(0);
  await page.getByRole('textbox').fill('Reduce latency <script>test</script>');
  await page.getByRole('button', {name:'Generate paper'}).click();
  await expect(page.locator('article')).toContainText('milliseconds');
  const pending = page.waitForEvent('download');
  await page.getByRole('button',{name:'Download Markdown'}).click();
  const content = await readFile(await (await pending).path(), 'utf8');
  expect(content).toContain('## Abstract');
  expect(content).toContain('## Conclusion');
  expect(content).toContain('No measurements');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('uses available local model and preserves evidence warning', async ({page}) => {
  await page.addInitScript(() => Object.defineProperty(window, 'LanguageModel', {value: {
    availability: async () => 'available',
    create: async () => ({destroy() {}, prompt: async input => {
      const keys = JSON.parse(input.split('Keys: ')[1].split('\n')[0]);
      return JSON.stringify(Object.fromEntries(keys.map(key => [key, 'Model draft ' + key])));
    }})
  }}));
  await page.goto('/studio/researchlab/');
  await page.getByText('Try an example').click();
  await page.getByText('Generate paper').click();
  await expect(page.locator('article')).toContainText('Model draft Conclusion');
  await expect(page.locator('article')).toContainText('No sources have been verified');
});
