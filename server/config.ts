import dotenv from 'dotenv';

dotenv.config();

export const ALLOWED_GROQ_MODELS = [
  'openai/gpt-oss-120b',
  'qwen/qwen3-32b',
] as const;

export type AllowedGroqModel = (typeof ALLOWED_GROQ_MODELS)[number];

const HINDSIGHT_CLOUD_URL = 'https://api.hindsight.vectorize.io';

const rawModel = (process.env.GROQ_MODEL || 'openai/gpt-oss-120b').trim();
const resolvedDefaultModel: AllowedGroqModel = ALLOWED_GROQ_MODELS.includes(
  rawModel as AllowedGroqModel,
)
  ? (rawModel as AllowedGroqModel)
  : 'openai/gpt-oss-120b';

function positiveNumber(raw: string | undefined, fallback: number): number {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

const hindsightApiKey = (process.env.HINDSIGHT_API_KEY || '').trim();
// If only an API key is provided, default to Hindsight Cloud.
const hindsightApiUrl =
  (process.env.HINDSIGHT_API_URL || '').trim() ||
  (hindsightApiKey ? HINDSIGHT_CLOUD_URL : '');

export const serverConfig = {
  port: positiveNumber(process.env.PORT, 8787),
  groqApiKey: (process.env.GROQ_API_KEY || '').trim(),
  groqModel: resolvedDefaultModel,
  groqTimeoutMs: positiveNumber(process.env.GROQ_TIMEOUT_MS, 25000),
  hindsightApiUrl,
  hindsightApiKey,
  hindsightBankId:
    (process.env.HINDSIGHT_BANK_ID || 'recallops-incidents').trim() || 'recallops-incidents',
  hindsightTimeoutMs: positiveNumber(process.env.HINDSIGHT_TIMEOUT_MS, 15000),
  /** Comma-separated list of allowed browser origins (split frontend/backend deployments). */
  corsOrigins: (process.env.CORS_ORIGIN || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  isProduction: process.env.NODE_ENV === 'production',
};

export function isGroqConfigured(): boolean {
  return serverConfig.groqApiKey.length > 0;
}

export function isHindsightConfigured(): boolean {
  return serverConfig.hindsightApiUrl.length > 0;
}
