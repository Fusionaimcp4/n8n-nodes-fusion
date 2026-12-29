import { ChatOpenAI } from '@langchain/openai';

interface EngineModelArgs {
  baseUrl: string;
  apiKey: string;
  /** As Fusion lists it, with or without n8n's prefix: "OpenAI:openai/gpt-4o-mini". */
  model: string;
  options: { temperature?: number; maxTokens?: number; timeout?: number };
  workflowId?: string;
}

/**
 * Node version 2: a standard OpenAI-style client pointed at Fusion. Messages, roles and tool
 * definitions go out unchanged, and Fusion handles the differences between providers.
 */
export function createEngineModel({ baseUrl, apiKey, model, options, workflowId }: EngineModelArgs): ChatOpenAI {
  return new ChatOpenAI({
    model,
    apiKey,
    temperature: options.temperature,
    maxTokens: options.maxTokens,
    timeout: options.timeout ?? 120_000,
    maxRetries: 0, // Fusion tries again by itself; doing it here too would multiply the calls
    configuration: {
      baseURL: `${baseUrl.replace(/\/+$/, '')}/v1`,
      // Only tells Fusion which agent called, for the usage records
      defaultHeaders: workflowId ? { 'x-fusion-workflow-id': workflowId } : undefined,
    },
  });
}
