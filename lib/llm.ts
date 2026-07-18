import { config, assertLLMConfigured } from './config';

/**
 * Minimal OpenAI-compatible chat client (Groq / Ollama / any compatible server).
 * Plain fetch, no vendor SDK.
 */

export interface Turn {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

interface CallOpts {
  maxTokens?: number;
  temperature?: number;
  json?: boolean;
}

function headers(): Record<string, string> {
  const h: Record<string, string> = { 'content-type': 'application/json' };
  if (config.apiKey) h.authorization = `Bearer ${config.apiKey}`;
  return h;
}

async function call(messages: Turn[], opts: CallOpts, stream: boolean): Promise<Response> {
  assertLLMConfigured();
  const body: Record<string, unknown> = {
    model: config.model,
    messages,
    max_tokens: opts.maxTokens ?? 1500,
    temperature: opts.temperature ?? 0.5,
    stream,
  };
  if (opts.json) body.response_format = { type: 'json_object' };
  return fetch(`${config.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify(body),
  });
}

async function ensureOk(res: Response): Promise<void> {
  if (!res.ok) {
    const b = await res.text().catch(() => '');
    throw new Error(`LLM request failed (${res.status}) via ${config.provider}. ${b.slice(0, 300)}`);
  }
}

/** Non-streaming completion returning full text. */
export async function complete(messages: Turn[], opts: CallOpts = {}): Promise<string> {
  const res = await call(messages, opts, false);
  await ensureOk(res);
  const json = (await res.json()) as { choices: { message: { content: string } }[] };
  return json.choices?.[0]?.message?.content ?? '';
}

/** JSON completion with lenient parsing and a no-response_format retry. */
export async function completeJSON<T>(messages: Turn[], opts: CallOpts = {}): Promise<T> {
  let res = await call(messages, { temperature: 0.2, maxTokens: 2500, ...opts, json: true }, false);
  if (!res.ok) res = await call(messages, { temperature: 0.2, maxTokens: 2500, ...opts }, false);
  await ensureOk(res);
  const json = (await res.json()) as { choices: { message: { content: string } }[] };
  return parseJSON<T>(json.choices?.[0]?.message?.content ?? '');
}

function parseJSON<T>(text: string): T {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  const slice = start >= 0 && end >= 0 ? text.slice(start, end + 1) : text;
  try {
    return JSON.parse(slice) as T;
  } catch {
    throw new Error(`Model did not return valid JSON. Got:\n${text.slice(0, 400)}`);
  }
}

/** Streaming completion. Calls onDelta for each text chunk (OpenAI SSE). */
export async function streamChat(
  messages: Turn[],
  onDelta: (text: string) => void,
  opts: CallOpts = {},
): Promise<string> {
  const res = await call(messages, { maxTokens: 2000, temperature: 0.5, ...opts }, true);
  await ensureOk(res);
  if (!res.body) throw new Error('No response body from LLM stream.');

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  let full = '';

  // eslint-disable-next-line no-constant-condition
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    const lines = buf.split('\n');
    buf = lines.pop() ?? '';
    for (const line of lines) {
      const t = line.trim();
      if (!t.startsWith('data:')) continue;
      const data = t.slice(5).trim();
      if (data === '[DONE]') return full;
      try {
        const chunk = JSON.parse(data) as { choices?: { delta?: { content?: string } }[] };
        const delta = chunk.choices?.[0]?.delta?.content;
        if (delta) {
          full += delta;
          onDelta(delta);
        }
      } catch {
        // ignore keep-alive / partial lines
      }
    }
  }
  return full;
}
