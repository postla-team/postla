export type ByokAiProviderId =
  | 'cloudflare'
  | 'openrouter'
  | 'zai'
  | 'gemini'
  | 'nvidia'
  | 'groq'
  | 'openai'
  | 'ollama';

export interface ByokRemoteModel {
  id: string;
  name: string;
  isFree?: boolean;
  supportsTools?: boolean;
  contextLength?: number;
  inputPricePerMillion?: number;
}

export interface ByokAiProviderConfig {
  id: ByokAiProviderId;
  name: string;
  badge: string;
  description: string;
  baseUrl: string;
  baseUrlPlaceholder?: string;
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
    id: 'cloudflare',
    name: 'Cloudflare Workers AI',
    badge: '10K Neuron/gün · Ticari · ZDR',
    description:
      'Cloudflare hesabınızla günlük 10.000 ücretsiz Neuron, ticari kullanım izni ve sıfır veri saklama (ZDR) ile 262K bağlamlı modelleri çalıştırın.',
    baseUrl: '',
    baseUrlPlaceholder:
      'https://api.cloudflare.com/client/v4/accounts/<ACCOUNT_ID>/ai/v1',
    docsUrl: 'https://dash.cloudflare.com/profile/api-tokens',
    docsLabel: 'dash.cloudflare.com',
    defaultModel: '@cf/qwen/qwen3.8-27b',
    suggestedModels: [
      '@cf/qwen/qwen3.8-27b',
      '@cf/openai/gpt-oss-120b',
      '@cf/zai-org/glm-4.7-flash',
      '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
      '@cf/meta/llama-3.1-8b-instruct-fp8-fast',
    ],
    requiresBaseUrl: true,
    requiresApiKey: true,
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    badge: 'Ücretsiz modeller var',
    description:
      'Tek API anahtarıyla yüzlerce modeli canlı olarak çekin; otomatik ücretsiz rota (`openrouter/free`) ve `:free` etiketli modelleri kullanın.',
    baseUrl: 'https://openrouter.ai/api/v1',
    docsUrl: 'https://openrouter.ai/keys',
    docsLabel: 'openrouter.ai/keys',
    defaultModel: 'openrouter/free',
    suggestedModels: [
      'openrouter/free',
      'nvidia/nemotron-3.5-lightning:free',
      'nvidia/nemotron-3.5-super-vl:free',
      'google/gemma-4-31b-it:free',
      'nvidia/nemotron-3-ultra-550b-a55b:free',
    ],
    requiresBaseUrl: false,
    requiresApiKey: true,
    extraHeaders: {
      'HTTP-Referer': 'https://usepostla.com',
      'X-Title': 'Postla',
    },
  },
  {
    id: 'zai',
    name: 'Z.ai (Zhipu GLM)',
    badge: 'Ücretsiz Flash · 131K',
    description:
      'Kredi kartı gerektirmeden 131K bağlamlı GLM-4.7-Flash modelini ücretsiz kullanın (veri eğitimi yok).',
    baseUrl: 'https://api.z.ai/api/paas/v4',
    docsUrl: 'https://z.ai/manage-apikey/apikey-list',
    docsLabel: 'z.ai',
    defaultModel: 'glm-4.7-flash',
    suggestedModels: ['glm-4.7-flash', 'glm-4.5-flash', 'glm-4.6v-flash'],
    requiresBaseUrl: false,
    requiresApiKey: true,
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
      'gemini-3.8-flash',
      'gemini-3.6-flash',
      'gemini-2.5-flash',
      'gemini-2.5-pro',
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
    defaultModel: 'deepseek-ai/deepseek-v4.1-flash',
    suggestedModels: [
      'deepseek-ai/deepseek-v4.1-flash',
      'z-ai/glm-5.3-flash',
      'nvidia/nemotron-3.5-super-vl',
      'moonshotai/kimi-k3',
      'meta/llama-3.3-70b-instruct',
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
    defaultModel: 'openai/gpt-oss-120b',
    suggestedModels: [
      'openai/gpt-oss-120b',
      'openai/gpt-oss-20b',
      'qwen/qwen3.8-27b',
      'llama-3.3-70b-versatile',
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
      'Ollama Cloud (https://ollama.com/v1) veya internete açık OpenAI-uyumlu HTTPS sunucunuzu bağlayın (localhost erişilemez).',
    baseUrl: 'https://ollama.com/v1',
    baseUrlPlaceholder: 'https://ollama.com/v1',
    docsUrl: 'https://ollama.com/settings/keys',
    docsLabel: 'ollama.com',
    defaultModel: 'glm-5.3-flash',
    suggestedModels: [
      'glm-5.3-flash',
      'deepseek-v4.1-flash',
      'minimax-m3.1-flash',
      'kimi-k3',
      'qwen3',
      'gpt-oss:120b-cloud',
    ],
    requiresBaseUrl: true,
    requiresApiKey: false,
  },
] as const;

export const BYOK_AI_PROVIDER_MAP = Object.fromEntries(
  BYOK_AI_PROVIDERS.map((provider) => [provider.id, provider])
) as Record<ByokAiProviderId, ByokAiProviderConfig>;
