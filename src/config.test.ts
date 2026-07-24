import { loadConfig } from './config';

describe('loadConfig', () => {
  const original = { ...process.env };

  afterEach(() => {
    process.env = { ...original };
  });

  function reset(): void {
    delete process.env.PROVIDER;
    delete process.env.OPENAI_API_KEY;
    delete process.env.EMBEDDING_MODEL;
    delete process.env.CHAT_MODEL;
    delete process.env.EMBEDDING_DIM;
    delete process.env.CHUNK_SIZE;
    delete process.env.CHUNK_OVERLAP;
    delete process.env.TOP_K;
    process.env.DATABASE_URL = 'postgres://localhost/test';
  }

  it('defaults to the mock provider with sensible defaults', () => {
    reset();
    const config = loadConfig();
    expect(config.provider).toBe('mock');
    expect(config.openaiApiKey).toBe('');
    expect(config.embeddingModel).toBe('text-embedding-3-small');
    expect(config.chatModel).toBe('gpt-4o-mini');
    expect(config.embeddingDim).toBe(1536);
    expect(config.chunkSize).toBe(500);
    expect(config.chunkOverlap).toBe(50);
    expect(config.topK).toBe(4);
  });

  it('reads overrides from the environment', () => {
    reset();
    process.env.EMBEDDING_DIM = '256';
    process.env.CHUNK_SIZE = '300';
    process.env.TOP_K = '8';
    const config = loadConfig();
    expect(config.embeddingDim).toBe(256);
    expect(config.chunkSize).toBe(300);
    expect(config.topK).toBe(8);
  });

  it('throws when DATABASE_URL is missing', () => {
    reset();
    delete process.env.DATABASE_URL;
    expect(() => loadConfig()).toThrow('DATABASE_URL');
  });

  it('requires OPENAI_API_KEY when provider is openai', () => {
    reset();
    process.env.PROVIDER = 'openai';
    expect(() => loadConfig()).toThrow('OPENAI_API_KEY');
  });

  it('accepts the openai provider when a key is present', () => {
    reset();
    process.env.PROVIDER = 'openai';
    process.env.OPENAI_API_KEY = 'sk-test';
    const config = loadConfig();
    expect(config.provider).toBe('openai');
    expect(config.openaiApiKey).toBe('sk-test');
  });

  it('rejects an unknown provider', () => {
    reset();
    process.env.PROVIDER = 'banana';
    expect(() => loadConfig()).toThrow('PROVIDER must be');
  });

  it('rejects a non-integer numeric env var', () => {
    reset();
    process.env.EMBEDDING_DIM = 'not-a-number';
    expect(() => loadConfig()).toThrow('must be an integer');
  });
});
