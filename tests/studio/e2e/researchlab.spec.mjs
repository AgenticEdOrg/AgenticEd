import { test, expect } from 'playwright/test';
import { readFile } from 'node:fs/promises';

for (const question of ['I want to write agentic eval metrics for evaluating voice agents','How do urban gardens affect summer temperatures?']) {
  test('same private research workflow for ' + question, async ({page}) => {
    await page.addInitScript(() => Object.defineProperty(window, 'LanguageModel', {value: {
      availability: async () => 'available',
      create: async () => ({destroy() {}, prompt: async (input,options) => {
        const data = JSON.parse(input.split('\nData: ')[1]);
        return JSON.stringify(Object.fromEntries(options.responseConstraint.required.map(key => [key, key + ' for ' + data.problem])));
      }})
    }}));
    const external = [];
    page.on('request', req => { if (req.url().includes('crossref')) external.push(req.url()); });
    await page.goto('/studio/');
    await page.locator('.lab-card.researchlab').click();
    await page.getByRole('textbox').fill(question);
    await page.getByText('Start research').click();
    await expect(page.locator('article')).toContainText('Author review for ' + question);
    const pending = page.waitForEvent('download');
    await page.getByText('Download Markdown').click();
    const content = await readFile(await (await pending).path(), 'utf8');
    expect(content).toContain('## Conclusion');
    expect(content).toContain('## Methodology');
    expect(content).not.toContain('arxiv.org');
    expect(external).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test('optional search supplies abstracts to local writing stages', async ({page}) => {
  await page.addInitScript(() => {
    const nativeFetch = window.fetch;
    window.fetch = (url, options) => {
      if (String(url).startsWith('https://api.crossref.org/works?')) {
        return Promise.resolve(Response.json({message:{items:[
          {title:['Example record'], DOI:'10.1234/example', abstract:'Fixture abstract'}
        ]}}));
      }
      return nativeFetch(url, options);
    };
  });
  await page.addInitScript(() => Object.defineProperty(window, 'LanguageModel', {value: {
    availability: async () => 'available',
    create: async () => ({destroy() {}, prompt: async input => {
      if (!input.includes('Fixture abstract')) throw Error();
      const keys = JSON.parse(input.split('Keys: ')[1].split('\n')[0]);
      return JSON.stringify(Object.fromEntries(keys.map(key => [key, 'Model draft ' + key])));
    }})
  }}));
  await page.goto('/studio/researchlab/');
  await page.getByRole('textbox').fill('Evaluate urban gardens');
  await page.getByRole('checkbox').check();
  await page.getByText('Start research').click();
  await expect(page.locator('article')).toContainText('Model draft Conclusion');
  await expect(page.locator('article')).toContainText('10.1234/example');
});

test('unavailable services do not fabricate a paper', async ({page}) => {
  await page.addInitScript(() => Object.defineProperty(window, 'LanguageModel', {value: undefined}));
  await page.route('https://api.crossref.org/**', route => route.abort());
  await page.goto('/studio/researchlab/');
  await page.getByRole('textbox').fill('Evaluate urban gardens');
  await page.getByRole('checkbox').check();
  await page.getByText('Start research').click();
  await expect(page.locator('article')).toContainText('Manuscript unavailable');
  await expect(page.locator('article')).toContainText('Crossref unavailable');
});
