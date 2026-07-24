import { AppConfig } from './config';

/**
 * Provider-agnostic embedding + chat interfaces.
 *
 * Abstracting the LLM behind an interface means:
 *  - business logic (ingest/retrieve/rag) never depends on OpenAI directly
 *  - unit tests use a deterministic mock (no network, hermetic, fast)
 *  - swapping providers (Anthropic, local models) is a one-file change
 */
export interface EmbeddingProvider {
  /** Returns one embedding vector per input string, order preserved. */
  embed(texts: string[]): Promise<number[][]>;
}

export interface ChatProvider {
  /** Generates a grounded answer from a system + user prompt. */
  complete(system: string, user: string): Promise<string>;
}

export interface AiProvider extends EmbeddingProvider, ChatProvider {}

/**
 * Deterministic, offline provider used for local dev and tests.
 * Produces a stable pseudo-embedding from a token hash so that identical
 * text always yields an identical vector and similar text overlaps.
 */
export class MockProvider implements AiProvider {
  constructor(private readonly dim: number) {}

  async embed(texts: string[]): Promise<number[][]> {
    return texts.map((t) => this.hashEmbed(t));
  }

  async complete(_system: string, user: string): Promise<string> {
    // Echo a deterministic, obviously-mock answer that references the context.
    const contextMarker = user.includes('Context:') ? 'using retrieved context' : 'without context';
    return `[mock answer ${contextMarker}] This is a deterministic response for local testing.`;
  }

  private hashEmbed(text: string): number[] {
    const vec = new Array<number>(this.dim).fill(0);
    const tokens = text.toLowerCase().split(/\W+/).filter(Boolean);
    for (const token of tokens) {
      let h = 2166136261;
      for (let i = 0; i < token.length; i += 1) {
        h ^= token.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
      const bucket = Math.abs(h) % this.dim;
      vec[bucket] += 1;
    }
    return normalize(vec);
  }
}

/** L2-normalises a vector so cosine similarity behaves well. */
export function normalize(vec: number[]): number[] {
  const magnitude = Math.sqrt(vec.reduce((sum, v) => sum + v * v, 0));
  if (magnitude === 0) return vec;
  return vec.map((v) => v / magnitude);
}

/** Factory: picks the provider based on config. */
export function createProvider(config: AppConfig): AiProvider {
  if (config.provider === 'openai') {
    // Lazy require keeps the network-bound provider out of the unit-test path.
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { OpenAiProvider } = require('./openaiProvider') as typeof import('./openaiProvider');
    return new OpenAiProvider(config.openaiApiKey, config.embeddingModel, config.chatModel);
  }
  return new MockProvider(config.embeddingDim);
}
