export const fields = {
  title: 'Working title',
  question: 'Research question',
  gap: 'Motivation and research gap',
  literature: 'Related work with source locators',
  method: 'Method and assumptions',
  setup: 'Data, comparisons and metrics',
  results: 'Findings and evidence locations',
  discussion: 'Interpretation and alternatives',
  limits: 'Limitations and future work',
  ethics: 'Ethics and disclosures',
  conclusion: 'Answer to the question',
  references: 'References with DOI or URL'
};
export type Key = keyof typeof fields;
export type Notes = Partial<Record<Key, string>>;
export const keys = Object.keys(fields) as Key[];
export const example: Notes = {
  title: 'Evaluating failure coverage under a fixed budget',
  question: 'Can dependency-aware selection improve severity-weighted failure recall at equal cost?',
  gap: 'Two evaluators may identify the same failure. Counting both detections could overstate coverage.',
  method: 'We propose comparing evaluator selections by the distinct failures they detect.',
  setup: 'Hold the evaluation budget constant across strategies. Define severity weights before comparison.',
  limits: 'The comparison depends on the quality of independent failure labels.'
};

export function draft(notes: Notes, illustrative: boolean) {
  const value = (k: Key) => notes[k]?.trim() || '[Needed: ' + fields[k] + ']';
  const missing = keys.filter(k => !notes[k]?.trim());
  const findings = notes.results?.trim();
  const sections = [
    ['Abstract', [value('question'), value('method'), findings ? 'Author-reported findings await verification.' : 'No findings supplied.'].join(' ')],
    ['Introduction', value('gap') + '\n\n' + value('question')],
    ['Related work', value('literature')],
    ['Methodology', value('method')],
    ['Study design', value('setup')],
    ['Results', value('results')],
    ['Discussion', value('discussion')],
    ['Limitations and future work', value('limits')],
    ['Ethics and disclosures', value('ethics')],
    ['Conclusion', value('conclusion')],
    ['References', value('references')]
  ];
  const status = illustrative ? 'Illustrative RAEval example' : 'Author notes';
  const text = ['DRAFT — ' + status + ' · All claims and references unverified',
    '# ' + value('title'), ...sections.map(([name, body]) => '## ' + name + '\n\n' + body)].join('\n\n');
  return { text, missing, brief: JSON.stringify({ status, evidence: 'unverified', notes }, null, 2) };
}
