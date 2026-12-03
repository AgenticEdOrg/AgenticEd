import { z } from '@agenticed/experiment-core';
import { experimentContracts, experiments } from './index.ts';

/**
 * Local, versioned ConceptLab progress: saved scenarios and completed challenges.
 * Everything stays in this browser under one Studio-namespaced key; nothing is sent anywhere.
 * Legacy Academy keys are never read or written here.
 */

export const PROGRESS_STORAGE_KEY = 'agenticed:studio:conceptlab:v1';
export const PROGRESS_FORMAT = 'agenticed-studio-conceptlab';
export const PROGRESS_VERSION = 1;
export const MAX_SCENARIOS_PER_EXPERIMENT = 10;
export const MAX_IMPORT_BYTES = 200_000;

type ExperimentId = keyof typeof experimentContracts;
const experimentIds = Object.keys(experimentContracts) as [ExperimentId, ...ExperimentId[]];
const versionOf = (id: string) => experiments.find(item => item.id === id)?.version;
const major = (version: string) => version.split('.')[0];

export const SavedScenarioSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]{1,40}$/),
  experimentId: z.enum(experimentIds),
  experimentVersion: z.string().regex(/^\d+\.\d+\.\d+$/),
  name: z.string().trim().min(1).max(60),
  savedAt: z.string().min(1).max(40),
  parameters: z.unknown()
});
export type SavedScenario = z.infer<typeof SavedScenarioSchema>;

export const ProgressStateSchema = z.strictObject({
  format: z.literal(PROGRESS_FORMAT),
  version: z.literal(PROGRESS_VERSION),
  scenarios: z.array(SavedScenarioSchema).max(MAX_SCENARIOS_PER_EXPERIMENT * experimentIds.length),
  challenges: z.record(z.string(), z.strictObject({ completedAt: z.string().min(1).max(40) }))
});
export type ProgressState = z.infer<typeof ProgressStateSchema>;

export const emptyProgress = (): ProgressState => ({ format: PROGRESS_FORMAT, version: PROGRESS_VERSION, scenarios: [], challenges: {} });

/** Why a saved scenario cannot be used, or null when it is valid for the current experiment version. */
export function scenarioProblem(scenario: SavedScenario): string | null {
  const current = versionOf(scenario.experimentId);
  if (!current) return 'This experiment no longer exists.';
  if (major(current) !== major(scenario.experimentVersion)) return `Saved with version ${scenario.experimentVersion}; the experiment is now ${current}.`;
  return experimentContracts[scenario.experimentId].input.safeParse(scenario.parameters).success ? null : 'Its settings are not valid for this experiment.';
}

/** Reads stored progress. Corrupt or unknown data is never trusted: it is reported and replaced by an empty state. */
export function parseProgress(raw: string | null): { state: ProgressState; problem: string | null } {
  if (raw === null) return { state: emptyProgress(), problem: null };
  try {
    const parsed = ProgressStateSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return { state: emptyProgress(), problem: 'Saved ConceptLab data was not recognised and was ignored.' };
    return { state: { ...parsed.data, scenarios: parsed.data.scenarios.filter(item => scenarioProblem(item) === null) }, problem: null };
  } catch { return { state: emptyProgress(), problem: 'Saved ConceptLab data was unreadable and was ignored.' }; }
}

export function saveScenario(state: ProgressState, experimentId: ExperimentId, name: string, parameters: unknown, now: Date, id: string): ProgressState {
  const scenario = SavedScenarioSchema.parse({ id, experimentId, experimentVersion: versionOf(experimentId), name, savedAt: now.toISOString(), parameters });
  const problem = scenarioProblem(scenario);
  if (problem) throw new Error(problem);
  const others = state.scenarios.filter(item => item.experimentId !== experimentId);
  const mine = [...state.scenarios.filter(item => item.experimentId === experimentId), scenario].slice(-MAX_SCENARIOS_PER_EXPERIMENT);
  return { ...state, scenarios: [...others, ...mine] };
}

export const removeScenario = (state: ProgressState, id: string): ProgressState => ({ ...state, scenarios: state.scenarios.filter(item => item.id !== id) });

export function completeChallenge(state: ProgressState, experimentId: ExperimentId, now: Date): ProgressState {
  if (state.challenges[experimentId]) return state;
  return { ...state, challenges: { ...state.challenges, [experimentId]: { completedAt: now.toISOString() } } };
}

export const exportProgress = (state: ProgressState, now: Date) => JSON.stringify({ ...state, exportedAt: now.toISOString() }, null, 2);

/**
 * Merges an exported file into the current state. The whole file is rejected if it is too large,
 * not JSON, or not this format/version. Individual scenarios that are stale or invalid are skipped
 * and counted; duplicates (same ID) are not imported twice.
 */
export function importProgress(state: ProgressState, text: string): { state: ProgressState; imported: number; skipped: number; error: string | null } {
  const fail = (error: string) => ({ state, imported: 0, skipped: 0, error });
  if (text.length > MAX_IMPORT_BYTES) return fail('That file is too large to be a ConceptLab export.');
  let data: unknown;
  try { data = JSON.parse(text); } catch { return fail('That file is not valid JSON.'); }
  const header = z.object({ format: z.string(), version: z.number() }).safeParse(data);
  if (!header.success || header.data.format !== PROGRESS_FORMAT) return fail('That file is not a ConceptLab export.');
  if (header.data.version !== PROGRESS_VERSION) return fail(`That export uses format version ${header.data.version}; this Studio reads version ${PROGRESS_VERSION}.`);
  const body = z.object({ scenarios: z.array(z.unknown()).max(500), challenges: z.record(z.string(), z.unknown()) }).safeParse(data);
  if (!body.success) return fail('That export is missing its scenarios or challenges.');
  let next = state, imported = 0, skipped = 0;
  for (const candidate of body.data.scenarios) {
    const parsed = SavedScenarioSchema.safeParse(candidate);
    if (!parsed.success || scenarioProblem(parsed.data) !== null || next.scenarios.some(item => item.id === parsed.data.id)) { skipped += 1; continue; }
    const mine = [...next.scenarios.filter(item => item.experimentId === parsed.data.experimentId), parsed.data].slice(-MAX_SCENARIOS_PER_EXPERIMENT);
    next = { ...next, scenarios: [...next.scenarios.filter(item => item.experimentId !== parsed.data.experimentId), ...mine] };
    imported += 1;
  }
  const challenges = { ...next.challenges };
  for (const [id, value] of Object.entries(body.data.challenges)) {
    const parsed = z.strictObject({ completedAt: z.string().min(1).max(40) }).safeParse(value);
    if (parsed.success && id in experimentContracts && !challenges[id]) challenges[id] = parsed.data;
  }
  return { state: ProgressStateSchema.parse({ ...next, challenges }), imported, skipped, error: null };
}

/** Return context for cross-lab links: only a registered experiment ID, never user text. */
export function returnContext(search: string): { id: string; title: string; route: string } | null {
  const from = new URLSearchParams(search).get('from');
  const experiment = experiments.find(item => item.id === from);
  return experiment ? { id: experiment.id, title: experiment.title, route: experiment.route } : null;
}
