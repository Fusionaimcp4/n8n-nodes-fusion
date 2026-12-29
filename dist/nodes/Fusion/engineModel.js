"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createEngineModel = void 0;
const openai_1 = require("@langchain/openai");
/**
 * Node version 2: a standard OpenAI-style client pointed at Fusion. Messages, roles and tool
 * definitions go out unchanged, and Fusion handles the differences between providers.
 */
function createEngineModel({ baseUrl, apiKey, model, options, workflowId }) {
    return new openai_1.ChatOpenAI({
        model,
        apiKey,
        temperature: options.temperature,
        maxTokens: options.maxTokens,
        timeout: options.timeout ?? 120000,
        maxRetries: 0,
        configuration: {
            baseURL: `${baseUrl.replace(/\/+$/, '')}/v1`,
            // Only tells Fusion which agent called, for the usage records
            defaultHeaders: workflowId ? { 'x-fusion-workflow-id': workflowId } : undefined,
        },
    });
}
exports.createEngineModel = createEngineModel;
//# sourceMappingURL=engineModel.js.map