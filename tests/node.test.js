const assert = require('node:assert/strict');
const http = require('node:http');
const { test, before, after } = require('node:test');
const { HumanMessage, SystemMessage, AIMessage, ToolMessage } = require('@langchain/core/messages');
const { DynamicStructuredTool } = require('@langchain/core/tools');
const { z } = require('zod');
const { FusionChatModel } = require('../dist/nodes/Fusion/FusionChatModel.node.js');

/** A stand-in for Fusion that remembers what it received. */
let server, baseUrl, received, reply;
before(async () => {
  server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (part) => (body += part));
    req.on('end', () => {
      received.push({ url: req.url, headers: req.headers, body: body && JSON.parse(body) });
      const [status, answer] = reply(req.url);
      res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(answer));
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/fusion`;
});
after(() => server.close());

async function load(typeVersion, parameters) {
  received = [];
  const context = {
    getCredentials: async () => ({ baseUrl, apiKey: 'sk-fusion-x' }),
    getNode: () => ({ typeVersion }),
    getWorkflow: () => ({ id: 'wf-1' }),
    getNodeParameter: (name, _index, fallback) => parameters[name] ?? fallback,
    helpers: { httpRequest: async () => ({ data: [{ is_active: true, provider: 'OpenAI', name: 'Mini', id_string: 'openai/gpt-4o-mini' }, { is_active: false, provider: 'X', name: 'Off', id_string: 'x/off' }] }) },
  };
  return { context, model: (await new FusionChatModel().supplyData.call(context, 0)).response };
}

const book = new DynamicStructuredTool({
  name: 'book',
  description: 'Books slots',
  schema: z.object({ slots: z.array(z.string()), customer: z.object({ name: z.string() }), note: z.string().optional() }),
  func: async () => 'ok',
});
const chat = [
  new SystemMessage('You are Mia.'),
  new HumanMessage('Book Monday'),
  new AIMessage({ content: '', tool_calls: [{ id: 'c0', name: 'book', args: { slots: ['mon'], customer: { name: 'Ann' } } }] }),
  new ToolMessage({ tool_call_id: 'c0', content: '[{"type":"text","text":"booked"}]' }),
  new HumanMessage('Tuesday too'),
];
const engineAnswer = (message, finish_reason = 'stop') => [200, { id: 'x', object: 'chat.completion', created: 1, model: 'openai/gpt-4o-mini', choices: [{ index: 0, message: { role: 'assistant', ...message }, finish_reason }], usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 } }];

test('version 2 sends real messages and full tool definitions, and nothing it was not asked for', async () => {
  const { model } = await load(2, { model: 'OpenAI:openai/gpt-4o-mini', options: {} });
  reply = () => engineAnswer({ content: null, tool_calls: [{ id: 'c1', type: 'function', function: { name: 'book', arguments: '{"slots":["tue"],"customer":{"name":"Ann"}}' } }] }, 'tool_calls');
  const answer = await model.bindTools([book]).invoke(chat);
  assert.deepEqual(answer.tool_calls.map((c) => [c.id, c.name, c.args]), [['c1', 'book', { slots: ['tue'], customer: { name: 'Ann' } }]]);
  assert.equal(answer.usage_metadata.total_tokens, 15);

  const [{ url, headers, body }] = received;
  assert.equal(url, '/fusion/v1/chat/completions');
  assert.equal(headers.authorization, 'Bearer sk-fusion-x');
  assert.equal(headers['x-fusion-workflow-id'], 'wf-1');
  assert.equal(body.model, 'OpenAI:openai/gpt-4o-mini');
  assert.deepEqual(body.messages.map((m) => m.role), ['system', 'user', 'assistant', 'tool', 'user']);
  assert.equal(body.messages[3].tool_call_id, 'c0');
  const { properties, required } = body.tools[0].function.parameters;
  assert.equal(properties.slots.items.type, 'string');
  assert.equal(properties.customer.properties.name.type, 'string');
  assert.deepEqual(required, ['slots', 'customer']);
  for (const name of ['temperature', 'max_tokens', 'max_completion_tokens', 'top_p', 'reasoning_effort']) assert.equal(name in body, false, name);
});

test('version 2 passes on the options that were set', async () => {
  const { model } = await load(2, { model: 'openai/gpt-4o-mini', options: { temperature: 0, maxTokens: 300 } });
  reply = () => engineAnswer({ content: 'hi' });
  await model.invoke('hello');
  assert.deepEqual([received[0].body.temperature, received[0].body.max_tokens ?? received[0].body.max_completion_tokens], [0, 300]);
});

test('version 2 reports an error once, and does not turn it into an answer', async () => {
  const { model } = await load(2, { model: 'openai/gpt-4o-mini', options: {} });
  for (const status of [429, 503]) {
    received = [];
    reply = () => [status, { error: { message: 'The AI provider is not available at the moment.', code: 'provider_unavailable' } }];
    await assert.rejects(model.invoke('hello'), /not available at the moment/);
    assert.equal(received.length, 1);
  }
});

test('version 2 lists only active models, without NeuroSwitch', async () => {
  const { context } = await load(2, { model: 'x' });
  assert.deepEqual(await new FusionChatModel().methods.loadOptions.getEngineModels.call(context), [{ name: 'OpenAI: Mini', value: 'OpenAI:openai/gpt-4o-mini' }]);
});

test('version 1 still uses the old address and format', async () => {
  const { model } = await load(1, { model: 'Anthropic:anthropic/claude-sonnet-4-6', options: {} });
  reply = () => [200, { response: { text: '', tool_calls: [{ id: 'c1', name: 'book', args: { slots: ['', 'tue'], note: null } }] }, model: 'm', provider: 'claude' }];
  const answer = await model.bindTools([book]).invoke(chat.slice(0, 2));
  assert.deepEqual(answer.tool_calls[0].args, { slots: ['tue'] });
  assert.equal(received[0].url, '/fusion/api/chat');
  assert.equal(received[0].headers.authorization, 'ApiKey sk-fusion-x');
  assert.deepEqual(received[0].body, {
    prompt: 'You are Mia.\nBook Monday', provider: 'claude', model: 'claude-sonnet-4-6', temperature: 0.3, max_tokens: 1024, enable_tools: true,
    tools: [{ type: 'function', function: { name: 'book', description: 'Books slots', parameters: { type: 'object', properties: { slots: { type: 'string', description: '' }, customer: { type: 'string', description: '' }, note: { type: 'string', description: '' } }, required: ['slots', 'customer'] } } }],
  });
});
