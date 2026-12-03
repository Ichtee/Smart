// The only place that knows Groq's HTTP shape (OpenAI-compatible, plain fetch, no SDK).
// Takes the same Gemini-shaped options as gemini.generate so callers can swap freely. Text only.
const { AiError } = require('./gemini');

const BAD_REPLY = 'AI không phản hồi hợp lệ, vui lòng thử lại.';
const OVERLOADED = 'AI đang quá tải, vui lòng thử lại sau.';
const NOT_CONFIGURED = 'Tính năng AI chưa được cấu hình.';

// The free plan allows 8000 tokens per minute, and Groq counts max_completion_tokens up front:
// a bigger ceiling gets the request refused (413) before it runs. A 7-day meal plan needs ~5700.
const MAX_OUTPUT = 6500;

// Gemini schema types are upper case (OBJECT, STRING); JSON schema wants lower case.
const toJsonSchema = (s) => {
  if (Array.isArray(s)) return s.map(toJsonSchema);
  if (!s || typeof s !== 'object') return s;
  return Object.fromEntries(Object.entries(s).map(([k, v]) => [k, k === 'type' ? String(v).toLowerCase() : toJsonSchema(v)]));
};

const toMessages = (system, contents) => [
  { role: 'system', content: system },
  ...contents.map(c => ({
    role: c.role === 'model' ? 'assistant' : 'user',
    content: c.parts.map(p => {
      if (p.inlineData) throw new AiError(500, BAD_REPLY); // callers send photos to Gemini
      return p.text;
    }).join('\n'),
  })),
];

// -> the model's text (or the parsed JSON object when a schema is given); throws AiError.
// Never log the request: it holds health data.
const generate = async ({ system, contents, schema, maxOutputTokens = 1024 }) => {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new AiError(503, NOT_CONFIGURED);
  const model = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';

  const body = {
    model,
    messages: toMessages(system, contents),
    max_completion_tokens: Math.min(maxOutputTokens, MAX_OUTPUT),
    include_reasoning: false, // gpt-oss thinks before answering; we only want the answer
  };
  if (schema) body.response_format = { type: 'json_schema', json_schema: { name: 'reply', strict: false, schema: toJsonSchema(schema) } };

  let res;
  try {
    res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(60000), // a 7-day meal plan can take ~35s
    });
  } catch (err) {
    console.error(`Groq ${model} request failed:`, err.message);
    throw new AiError(502, BAD_REPLY);
  }

  if (!res.ok) {
    console.error('Groq error status:', res.status);
    // 413 = over the per-minute token budget, same as 429 for the caller
    const busy = res.status === 413 || res.status === 429 || res.status === 503;
    throw new AiError(busy ? 503 : 502, busy ? OVERLOADED : BAD_REPLY);
  }

  const json = await res.json().catch(() => null);
  const choice = json && json.choices && json.choices[0];
  const text = choice && choice.message && choice.message.content;
  if (!text) {
    console.error('Groq returned no text, finish_reason:', choice && choice.finish_reason);
    throw new AiError(502, BAD_REPLY);
  }
  if (!schema) return text;

  try {
    return JSON.parse(text);
  } catch (err) {
    console.error('Groq returned invalid JSON, finish_reason:', choice.finish_reason);
    throw new AiError(502, BAD_REPLY);
  }
};

module.exports = { generate };
