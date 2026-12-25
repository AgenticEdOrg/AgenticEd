import { test, expect } from 'playwright/test';
import { readFile } from 'node:fs/promises';

test('ResearchLab opens from Studio and exports both drafts and writing instructions', async ({page}) => {
  await page.goto('/studio/');
  await page.locator('.lab-card.researchlab').click();
  await page.getByRole('button', {name:'Try RAEval example'}).click();
  await expect(page.locator('pre')).toContainText('No findings supplied');
  await page.getByRole('textbox').fill('Coverage <script>test</script>');
  await page.getByText('03 / Write', {exact:false}).click();
  for (const name of ['Download Markdown draft','Download writing request']) {
    const pending = page.waitForEvent('download');
    await page.getByRole('button',{name}).click();
    const content = await readFile(await (await pending).path(), 'utf8');
    expect(content).toContain('Coverage <script>test</script>');
    expect(content).toContain('Illustrative');
    if (name.includes('request')) expect(content).toContain('name: research-paper-writer');
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
