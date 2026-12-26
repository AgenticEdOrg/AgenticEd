// One paired observation per independent unit. No code or formulas are evaluated.
export function pairedAnalysis(csv: string) {
  const lines = csv.trim().split(/\r?\n/);
  if (csv.length > 1000000 || lines.length < 3 || lines.length > 10001 ||
      lines.shift()?.trim() !== 'id,baseline,candidate,unit') throw Error('Use the specified CSV header and 2–10,000 pairs.');
  let unit = '';
  const ids = new Set<string>();
  let baseline = 0, candidate = 0, mean = 0, m2 = 0, positive = 0, negative = 0;
  for (const line of lines) {
    const cells = line.split(',').map(x => x.trim());
    const [id,a,b,u] = cells;
    if (cells.length !== 4 || !id || ids.has(id) || !/^[\p{L}%][\p{L}0-9% /._-]{0,29}$/u.test(u) ||
      (unit && u !== unit) || ![a,b].every(x => /^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i.test(x) && Math.abs(Number(x)) <= 1e100))
      throw Error('Invalid pair on row ' + (ids.size+2) + '. Check unique IDs, numeric values and consistent units.');
    ids.add(id);
    unit = u;
    baseline += Number(a);
    candidate += Number(b);
    const delta = Number(b) - Number(a);
    if (delta > 0) positive++;
    if (delta < 0) negative++;
    const change = delta - mean;
    mean += change / ids.size;
    m2 += change * (delta - mean);
  }
  const n = ids.size;
  const se = Math.sqrt(m2 / (n*(n-1)));
  const fmt = (x:number) => String(Number(x.toPrecision(6)));
  return ['Local paired analysis of imported observations. Data provenance unverified.',
    'Across ' + n + ' matched pairs, the baseline mean was ' + fmt(baseline/n) + ' ' + unit + ' and the candidate mean was ' + fmt(candidate/n) + ' ' + unit + '.',
    'Mean paired difference (candidate minus baseline) was ' + fmt(mean) + ' ' + unit + ' with standard error ' + fmt(se) + ' ' + unit + ', assuming independent pairs.',
    'The candidate value was higher in ' + positive + ' pairs, lower in ' + negative + ' and equal in ' + (n-positive-negative) + '.'].join(' ');
}

type RecordPair = {title: string; abstract: string};

function terms(text: string) {
  return new Set(text.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) ?? []);
}

// Retrieve the paired abstract from its title. Credit tied ranks fractionally.
export function retrievalCheck(records: RecordPair[]) {
  const pairs = records.filter(row => terms(row.abstract).size && terms(row.title).size);
  if (pairs.length < 2) return null;
  const abstracts = pairs.map(row => terms(row.abstract));
  let credit = 0;
  for (const [i,row] of pairs.entries()) {
    const query = terms(row.title);
    const scores = abstracts.map(words => {
      const shared = [...query].filter(t => words.has(t)).length;
      return shared / (query.size + words.size - shared);
    });
    const best = Math.max(...scores);
    if (scores[i] === best) credit += 1 / scores.filter(x => x === best).length;
  }
  return {pairs:pairs.length, accuracy:credit/pairs.length, chance:1/pairs.length};
}
