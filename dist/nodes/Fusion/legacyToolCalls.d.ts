/** Node version 1 only, from the published 0.6.31: drops empty values that models put in lists. */
type Args = Record<string, any>;
export declare function normalizeToolCalls(toolCalls: any): Array<{
    id: string;
    name: string;
    args: Args;
}>;
export {};
//# sourceMappingURL=legacyToolCalls.d.ts.map