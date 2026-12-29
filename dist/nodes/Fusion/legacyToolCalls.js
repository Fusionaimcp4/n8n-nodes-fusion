"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.normalizeToolCalls = void 0;
const isEmpty = (value) => value === '' || value === null || value === undefined;
function normalizeArgs(args) {
    if (args === null || args === undefined)
        return {};
    if (typeof args !== 'object')
        return args;
    if (Array.isArray(args))
        return args.filter((item) => !isEmpty(item));
    const normalized = {};
    for (const [key, value] of Object.entries(args)) {
        if (value === null || value === undefined)
            continue;
        normalized[key] = Array.isArray(value) ? value.filter((item) => !isEmpty(item)) : typeof value === 'object' ? normalizeArgs(value) : value;
    }
    return normalized;
}
function normalizeToolCalls(toolCalls) {
    if (!Array.isArray(toolCalls))
        return [];
    return toolCalls.filter((call) => call?.id && call?.name).map((call) => ({ id: call.id, name: call.name, args: normalizeArgs(call.args || {}) }));
}
exports.normalizeToolCalls = normalizeToolCalls;
//# sourceMappingURL=legacyToolCalls.js.map