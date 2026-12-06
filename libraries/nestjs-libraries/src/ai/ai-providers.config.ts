export type ByokAiProviderId =
  | 'openrouter'
  | 'gemini'
  | 'nvidia'
  | 'groq'
  | 'openai'
  | 'ollama';

export interface ByokAiProviderConfig {
  id: ByokAiProviderId;
  name: string;
  badge: string;
  description: string;
  baseUrl: string;
  docsUrl: string;
  docsLabel: string;
  defaultModel: string;
  suggestedModels: readonly string[];
  requiresBaseUrl: boolean;
  requiresApiKey: boolean;
  extraHeaders?: Record<string, string>;
}

export const BYOK_AI_PROVIDERS: readonly ByokAiProviderConfig[] = [
  {
    id: 'openrouter',
    name: 'OpenRouter',
    badge: 'Ücretsiz modeller var',
    description:
      'Tek API anahtarıyla yüzlerce modeli ve `:free` etiketli ücretsiz modelleri kullanın.',
    baseUrl: 'https://openrouter.ai/api/v1',
    docsUrl: 'https://openrouter.ai/keys',
    docsLabel: 'openrouter.ai/keys',
    defaultModel: 'meta-llama/llama-3.3-70b-instruct:free',
    suggestedModels: [
      'meta-llama/llama-3.3-70b-instruct:free',
      'google/gemma-3-27b-it:free',
      'qwen/qwen3-235b-a22b:free',
      'openai/gpt-4o-mini',
      'anthropic/claude-3.5-sonnet',
    ],
    requiresBaseUrl: false,
    requiresApiKey: true,
    extraHeaders: {
      'HTTP-Referer': 'https://usepostla.com',
      'X-Title': 'Postla',
    },
  },
  {
    id: 'gemini',
    name: 'Google Gemini',
    badge: 'Ücretsiz kota',
    description:
      'Google AI Studio üzerinden alacağınız anahtarla Gemini modellerini bağlayın.',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    docsUrl: 'https://aistudio.google.com/apikey',
    docsLabel: 'aistudio.google.com/apikey',
    defaultModel: 'gemini-2.5-flash',
    suggestedModels: [
      'gemini-2.5-flash',
      'gemini-2.5-pro',
      'gemini-2.0-flash',
    ],
    requiresBaseUrl: false,
    requiresApiKey: true,
  },
  {
    id: 'nvidia',
    name: 'NVIDIA NIM',
    badge: 'Ücretsiz kredi',
    description:
      'NVIDIA developer hesabınızdaki ücretsiz NIM API kredisiyle Llama/Qwen/DeepSeek çalıştırın.',
    baseUrl: 'https://integrate.api.nvidia.com/v1',
    docsUrl: 'https://build.nvidia.com/explore/discover',
    docsLabel: 'build.nvidia.com',
    defaultModel: 'meta/llama-3.3-70b-instruct',
    suggestedModels: [
      'meta/llama-3.3-70b-instruct',
      'qwen/qwen2.5-72b-instruct',
      'deepseek-ai/deepseek-r1',
      'mistralai/mistral-large-2-instruct',
    ],
    requiresBaseUrl: false,
    requiresApiKey: true,
  },
  {
    id: 'groq',
    name: 'Groq',
    badge: 'Ücretsiz + Çok Hızlı',
    description:
      'Düşük gecikmeli Groq LPU altyapısı ve ücretsiz geliştirici kotası.',
    baseUrl: 'https://api.groq.com/openai/v1',
    docsUrl: 'https://console.groq.com/keys',
    docsLabel: 'console.groq.com/keys',
    defaultModel: 'llama-3.3-70b-versatile',
    suggestedModels: [
      'llama-3.3-70b-versatile',
      'llama-3.1-8b-instant',
      'qwen-qwq-32b',
    ],
    requiresBaseUrl: false,
    requiresApiKey: true,
  },
  {
    id: 'openai',
    name: 'OpenAI',
    badge: 'Standart',
    description: 'Kendi OpenAI API anahtarınızla GPT modellerini kullanın.',
    baseUrl: 'https://api.openai.com/v1',
    docsUrl: 'https://platform.openai.com/api-keys',
    docsLabel: 'platform.openai.com',
    defaultModel: 'gpt-4o-mini',
    suggestedModels: ['gpt-4o-mini', 'gpt-4.1-mini', 'gpt-4.1', 'gpt-4o'],
    requiresBaseUrl: false,
    requiresApiKey: true,
  },
  {
    id: 'ollama',
    name: 'Ollama / Özel Sunucu',
    badge: 'Uzak HTTPS',
    description:
      'Ollama Cloud veya internete açık OpenAI-uyumlu HTTPS sunucunuzu bağlayın (localhost erişilemez).',
    baseUrl: '',
    docsUrl: 'https://ollama.com/settings/keys',
    docsLabel: 'ollama.com',
    defaultModel: 'llama3.2',
    suggestedModels: ['llama3.2', 'qwen2.5:14b', 'gemma3:12b', 'mistral'],
    requiresBaseUrl: true,
    requiresApiKey: false,
  },
] as const;

export const BYOK_AI_PROVIDER_MAP: Record<
  ByokAiProviderId,
  ByokAiProviderConfig
> = {
  openrouter: BYOK_AI_PROVIDERS[0],
  gemini: BYOK_AI_PROVIDERS[1],
  nvidia: BYOK_AI_PROVIDERS[2],
  groq: BYOK_AI_PROVIDERS[3],
  openai: BYOK_AI_PROVIDERS[4],
  ollama: BYOK_AI_PROVIDERS[5],
};
