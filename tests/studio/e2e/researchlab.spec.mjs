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
  await page.getByText('Experiment status').click();
  await page.locator('input[type=file]').setInputFiles({name:'pairs.csv', mimeType:'text/csv',
    buffer:Buffer.from('id,baseline,candidate,unit\na,1,2,ms\nb,2,5,ms')});
  await expect(page.locator('.conference')).toContainText('2 ms with standard error 1 ms');
  const pendingWord = page.waitForEvent('download');
  await page.getByText('Download Word draft').click();
  const word = await pendingWord;
  expect(word.suggestedFilename()).toBe('conference-draft.docx');
  expect((await readFile(await word.path())).subarray(0,2).toString()).toBe('PK');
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

test('timeout keeps Crossref and completed stages, then resumes without repeating them', async ({page}) => {
  await page.clock.install();
  await page.addInitScript(() => {
    let calls = 0;
    let searches = 0;
    const native = window.fetch;
    window.fetch = (url, options) => {
      if (!String(url).startsWith('https://api.crossref.org/')) return native(url,options);
      if (++searches > 1) throw Error();
      return Promise.resolve(Response.json({message:{items:[{title:['Saved source'], DOI:'10.1234/kept'}]}}));
    };
    Object.defineProperty(window,'LanguageModel',{value:{
      availability: async () => 'available',
      create: async () => ({
        destroy() { throw Error('cleanup'); },
        prompt: async (_, options) => {
          if (++calls === 2) return new Promise((_,reject) => options.signal.addEventListener('abort',reject));
          return JSON.stringify(Object.fromEntries(options.responseConstraint.required.map(k => [k,k+' stage '+calls])));
        }
      })
    }});
  });
  await page.goto('/studio/researchlab/');
  await page.getByRole('textbox').fill('I want to work on evals frameworks and metrics for voice agents');
  await page.getByRole('checkbox').check();
  await expect(page.locator('form strong')).toHaveText('evaluation frameworks and metrics for voice agents');
  await page.getByText('Start research').click();
  await expect(page.getByRole('status')).toContainText('Reviewing the evidence');
  await page.clock.fastForward(181000);
  await expect(page.getByRole('status')).toContainText('timed out');
  await expect(page.locator('article h2')).toHaveText('Title stage 1');
  await page.getByText('Resume writing').click();
  await expect(page.locator('article')).toContainText('Author review stage 7');
  await expect(page.locator('article h2')).toHaveText('Title stage 1');
  await expect(page.locator('article')).toContainText('Saved source');
});

test('partial prose appears before a stage completes and cancellation clears it', async ({page}) => {
  await page.addInitScript(() => Object.defineProperty(window,'LanguageModel',{value:{
    availability: async () => 'available',
    create: async () => ({
      destroy() {},
      promptStreaming(_, {responseConstraint,signal}) {
        const keys = responseConstraint.required;
        const raw = JSON.stringify(Object.fromEntries(keys.map(key => [key,'Streaming "study" draft'])));
        return new ReadableStream({start(controller) {
          const cut = raw.indexOf('study') + 3;
          controller.enqueue(raw.slice(0,cut));
          const finish = () => {controller.enqueue(raw.slice(cut));controller.close();};
          if (keys.includes('Title')) window.finishStage = finish;
          else finish();
          signal.addEventListener('abort', () => controller.error(signal.reason));
        }});
      }
    })
  }}));
  await page.goto('/studio/researchlab/');
  await page.getByRole('textbox').fill('How does rainfall change soil erosion?');
  await page.getByText('Start research').click();
  await expect(page.locator('.live-text p')).toHaveText('Streaming "stu');
  await expect(page.locator('.live-heading')).toContainText('Stage 1 of 6');
  await expect(page.locator('article')).toHaveCount(0);
  await page.evaluate(() => window.finishStage());
  await expect(page.locator('article h2')).toHaveText('Streaming "study" draft');
  await page.getByText('Start research').click();
  await expect(page.locator('.live-text')).toBeVisible();
  await page.getByText('Cancel', {exact:true}).click();
  await expect(page.locator('.live-progress')).toHaveCount(0);
});
