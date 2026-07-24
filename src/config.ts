import dotenv from 'dotenv';

dotenv.config();

/**
 * Centralised, validated configuration (12-factor: config from the environment).
 * Reading env vars in one place keeps the rest of the codebase pure and testable.
 */
export interface AppConfig {
  provider: 'openai' | 'mock';
  openaiApiKey: string;
  embeddingModel: string;
  chatModel: string;
  embeddingDim: number;
  databaseUrl: string;
  chunkSize: number;
  chunkOverlap: number;
  topK: number;
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function intEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (Number.isNaN(parsed)) {
    throw new Error(`Environment variable ${name} must be an integer, got "${raw}"`);
  }
  return parsed;
}

export function loadConfig(): AppConfig {
  const provider = (process.env.PROVIDER ?? 'mock') as 'openai' | 'mock';
  if (provider !== 'openai' && provider !== 'mock') {
    throw new Error(`PROVIDER must be "openai" or "mock", got "${provider}"`);
  }

  return {
    provider,
    openaiApiKey: provider === 'openai' ? requireEnv('OPENAI_API_KEY') : '',
    embeddingModel: process.env.EMBEDDING_MODEL ?? 'text-embedding-3-small',
    chatModel: process.env.CHAT_MODEL ?? 'gpt-4o-mini',
    embeddingDim: intEnv('EMBEDDING_DIM', 1536),
    databaseUrl: requireEnv('DATABASE_URL'),
    chunkSize: intEnv('CHUNK_SIZE', 500),
    chunkOverlap: intEnv('CHUNK_OVERLAP', 50),
    topK: intEnv('TOP_K', 4),
  };
}
