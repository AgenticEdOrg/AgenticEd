// Versioned scenario files: save, export and import experiment inputs.
// A file only carries inputs. Results are always recomputed from them, never read from the file.
import { z } from 'zod';

export const SCENARIO_FORMAT = 'agenticed-studio-scenario';
export const SCENARIO_FORMAT_VERSION = 1;
/** Files larger than this are refused before they are read (64 KiB). */
export const MAX_SCENARIO_BYTES = 64 * 1024;
/** PROPOSED IL-D11: local saves use this prefix, written only when the user presses Save. */
export const SCENARIO_STORAGE_PREFIX = 'agenticed:studio:inferencelab:';
export const scenarioStorageKey = (experimentId: string) => `${SCENARIO_STORAGE_PREFIX}scenario:${experimentId}:v${SCENARIO_FORMAT_VERSION}`;

const text = (max: number) => z.string().max(max);
export const ScenarioFileSchema = z.strictObject({
  format: z.literal(SCENARIO_FORMAT),
  formatVersion: z.literal(SCENARIO_FORMAT_VERSION),
  experimentId: z.string().regex(/^[a-z0-9-]{1,64}$/),
  experimentVersion: z.string().regex(/^\d{1,4}\.\d{1,4}\.\d{1,4}$/),
  savedAt: z.iso.datetime(),
  evidenceType: text(40),
  units: text(2000),
  /** Always 'browser' for now: computed locally, no GPU, no provider. */
  executionMode: z.literal('browser').optional(),
  assumptions: z.array(text(1000)).max(30).optional(),
  parameters: z.record(z.string(), z.unknown()),
  /** For people reading the file. Ignored on import. */
  summary: z.array(z.tuple([text(200), text(200)])).max(40).optional()
});
export type ScenarioFile = z.infer<typeof ScenarioFileSchema>;
type ExperimentInfo = { id: string; version: string; evidenceType: string; units: string; assumptions?: readonly string[] };

export function createScenario(experiment: ExperimentInfo, parameters: object, summary?: readonly (readonly [string, string])[], now = new Date()): ScenarioFile {
  return ScenarioFileSchema.parse({
    format: SCENARIO_FORMAT, formatVersion: SCENARIO_FORMAT_VERSION, experimentId: experiment.id, experimentVersion: experiment.version,
    savedAt: now.toISOString(), evidenceType: experiment.evidenceType, units: experiment.units, executionMode: 'browser',
    ...(experiment.assumptions ? { assumptions: [...experiment.assumptions] } : {}), parameters,
    ...(summary ? { summary: summary.map(([a, b]) => [a, b]) } : {})
  });
}

export const serializeScenario = (file: ScenarioFile) => JSON.stringify(file, null, 2);

export type ScenarioImport<T> = { ok: true; parameters: T; file: ScenarioFile } | { ok: false; error: string };
const forbiddenKeys = new Set(['__proto__', 'constructor', 'prototype']);
const major = (version: string) => version.split('.')[0];
const where = (issue: { path: readonly PropertyKey[] }) => issue.path.length ? `${issue.path.map(String).join('.')}: ` : '';

/** Check size, JSON, format, experiment, version and inputs, in that order. Never throws. */
export function parseScenario<T>(raw: string, experiment: ExperimentInfo, inputSchema: z.ZodType<T>): ScenarioImport<T> {
  if (new TextEncoder().encode(raw).length > MAX_SCENARIO_BYTES) return { ok: false, error: `File is larger than ${MAX_SCENARIO_BYTES / 1024} KiB.` };
  let json: unknown;
  let forbidden = false;
  try { json = JSON.parse(raw, (key, value) => { if (forbiddenKeys.has(key)) forbidden = true; return value; }); } catch { return { ok: false, error: 'File is not valid JSON.' }; }
  if (forbidden) return { ok: false, error: 'File contains a forbidden key (__proto__, constructor or prototype).' };
  const file = ScenarioFileSchema.safeParse(json);
  if (!file.success) return { ok: false, error: `Not an AgenticEd scenario file (${where(file.error.issues[0])}${file.error.issues[0].message}).` };
  if (file.data.experimentId !== experiment.id) return { ok: false, error: `This file is for the "${file.data.experimentId}" experiment, not "${experiment.id}".` };
  if (major(file.data.experimentVersion) !== major(experiment.version)) return { ok: false, error: `File was saved with version ${file.data.experimentVersion}; this page needs version ${major(experiment.version)}.x.` };
  const inputs = inputSchema.safeParse(file.data.parameters);
  if (!inputs.success) return { ok: false, error: `Inputs in the file are not valid (${where(inputs.error.issues[0])}${inputs.error.issues[0].message}).` };
  return { ok: true, parameters: inputs.data, file: file.data };
}
