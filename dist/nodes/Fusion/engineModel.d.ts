import { ChatOpenAI } from '@langchain/openai';
interface EngineModelArgs {
    baseUrl: string;
    apiKey: string;
    /** As Fusion lists it, with or without n8n's prefix: "OpenAI:openai/gpt-4o-mini". */
    model: string;
    options: {
        temperature?: number;
        maxTokens?: number;
        timeout?: number;
    };
    workflowId?: string;
}
/**
 * Node version 2: a standard OpenAI-style client pointed at Fusion. Messages, roles and tool
 * definitions go out unchanged, and Fusion handles the differences between providers.
 */
export declare function createEngineModel({ baseUrl, apiKey, model, options, workflowId }: EngineModelArgs): ChatOpenAI;
export {};
//# sourceMappingURL=engineModel.d.ts.map