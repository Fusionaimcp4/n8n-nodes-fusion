/** Node version 1 only, from the published 0.6.31: drops empty values that models put in lists. */
type Args = Record<string, any>;

const isEmpty = (value: unknown) => value === '' || value === null || value === undefined;

function normalizeArgs(args: any): any {
  if (args === null || args === undefined) return {};
  if (typeof args !== 'object') return args;
  if (Array.isArray(args)) return args.filter((item) => !isEmpty(item));
  const normalized: Args = {};
  for (const [key, value] of Object.entries(args as Args)) {
    if (value === null || value === undefined) continue;
    normalized[key] = Array.isArray(value) ? value.filter((item) => !isEmpty(item)) : typeof value === 'object' ? normalizeArgs(value) : value;
  }
  return normalized;
}

export function normalizeToolCalls(toolCalls: any): Array<{ id: string; name: string; args: Args }> {
  if (!Array.isArray(toolCalls)) return [];
  return toolCalls.filter((call) => call?.id && call?.name).map((call) => ({ id: call.id, name: call.name, args: normalizeArgs(call.args || {}) }));
}
