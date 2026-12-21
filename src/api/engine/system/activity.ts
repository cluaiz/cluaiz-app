import { callCep } from '../../client/cep';
import { ApiError } from '../../client/errors';

/** One action the Engine recorded: a model call, a tool step, a file change, a git command, an agent run … */
export interface ActivityLine {
  ts: string; kind: string; session?: string; user?: string; agent?: string; model?: string; automation?: string; project?: string; where?: string;
  input_tokens?: number; output_tokens?: number; ms?: number; tool?: string; status?: string;
  path?: string; added?: number; removed?: number; command?: string;
}
export interface ActivityModelTotals { actions: number; input_tokens: number; output_tokens: number; ms: number }
export interface ActivityTotals {
  actions: number; input_tokens: number; output_tokens: number; commits: number; pushes: number; lines_added: number;
  kinds: Record<string, number>; models: Record<string, ActivityModelTotals>; automations: Record<string, ActivityModelTotals>;
}

const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const number = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : 0);
const invalid = (method: string) => new ApiError('Engine returned an invalid activity response', 200, 'INVALID_ACTIVITY_RESPONSE', method);

/** The month's totals; fields the Engine leaves out count as zero */
function totals(value: Record<string, unknown>): ActivityTotals {
  const counts = (entry: unknown) => (object(entry) ? Object.fromEntries(Object.entries(entry).map(([key, n]) => [key, number(n)])) : {});
  // Per model or per automation: actions, tokens and time
  const group = (entry: unknown): Record<string, ActivityModelTotals> => (object(entry) ? Object.fromEntries(Object.entries(entry).filter(([, m]) => object(m)).map(([id, m]) => {
    const row = m as Record<string, unknown>;
    return [id, { actions: number(row.actions), input_tokens: number(row.input_tokens), output_tokens: number(row.output_tokens), ms: number(row.ms) }];
  })) : {});
  return { actions: number(value.actions), input_tokens: number(value.input_tokens), output_tokens: number(value.output_tokens),
    commits: number(value.commits), pushes: number(value.pushes), lines_added: number(value.lines_added), kinds: counts(value.kinds), models: group(value.models), automations: group(value.automations) };
}

/** What the Engine did, from its activity log (`activity.*`): one line per action, with day and month totals. */
export const activityApi = {
  month: async (month?: string, signal?: AbortSignal): Promise<{ month: string; totals: ActivityTotals }> => {
    const result = await callCep<unknown>('activity.month', month ? { month } : {}, { signal });
    if (!object(result) || typeof result.month !== 'string' || !object(result.totals)) throw invalid('activity.month');
    return { month: result.month, totals: totals(result.totals) };
  },
  day: async (date?: string, signal?: AbortSignal): Promise<{ date: string; lines: ActivityLine[] }> => {
    const result = await callCep<unknown>('activity.day', date ? { date } : {}, { signal });
    if (!object(result) || typeof result.date !== 'string' || !Array.isArray(result.lines)
      || result.lines.some(line => !object(line) || typeof line.ts !== 'string' || typeof line.kind !== 'string')) throw invalid('activity.day');
    return { date: result.date, lines: result.lines as ActivityLine[] };
  },
};
