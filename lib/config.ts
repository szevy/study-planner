/**
 * LLM configuration. Open models only, no billing:
 *   LLM_PROVIDER=groq   -> Groq free tier (hosted open models), needs free key
 *   LLM_PROVIDER=ollama -> local Ollama, free, no key (slow on weak machines)
 *   LLM_PROVIDER=openai -> any OpenAI-compatible endpoint
 */

type LLMProvider = 'groq' | 'ollama' | 'openai';

const LLM_PROVIDER = (process.env.LLM_PROVIDER ?? 'groq') as LLMProvider;

const PRESETS: Record<LLMProvider, { baseUrl: string; model: string; needsKey: boolean }> = {
  groq: { baseUrl: 'https://api.groq.com/openai/v1', model: 'llama-3.3-70b-versatile', needsKey: true },
  ollama: { baseUrl: 'http://localhost:11434/v1', model: 'llama3.1', needsKey: false },
  openai: { baseUrl: '', model: '', needsKey: true },
};

const preset = PRESETS[LLM_PROVIDER];

export const config = {
  provider: LLM_PROVIDER,
  baseUrl: process.env.LLM_BASE_URL || preset.baseUrl,
  apiKey: process.env.LLM_API_KEY || process.env.GROQ_API_KEY || (preset.needsKey ? '' : 'local'),
  needsKey: preset.needsKey,
  model: process.env.STUDY_MODEL || preset.model,
} as const;

export function assertLLMConfigured(): void {
  if (!config.baseUrl) {
    throw new Error('LLM_BASE_URL is not set. Set LLM_PROVIDER (groq|ollama|openai) in .env.local.');
  }
  if (config.needsKey && !config.apiKey) {
    const hint =
      config.provider === 'groq'
        ? 'Get a free key at https://console.groq.com/keys and set GROQ_API_KEY.'
        : 'Set LLM_API_KEY for your provider.';
    throw new Error(`No API key for LLM_PROVIDER=${config.provider}. ${hint}`);
  }
  if (!config.model) throw new Error('STUDY_MODEL is not set and no preset applied.');
}
