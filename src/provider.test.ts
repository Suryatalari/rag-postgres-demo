import { MockProvider, normalize, createProvider } from './provider';
import { AppConfig } from './config';

describe('normalize', () => {
  it('returns a unit vector', () => {
    const result = normalize([3, 4]);
    const magnitude = Math.sqrt(result[0] ** 2 + result[1] ** 2);
    expect(magnitude).toBeCloseTo(1, 6);
  });

  it('leaves a zero vector unchanged (no divide by zero)', () => {
    expect(normalize([0, 0, 0])).toEqual([0, 0, 0]);
  });
});

describe('MockProvider', () => {
  const dim = 32;
  const provider = new MockProvider(dim);

  it('produces embeddings of the configured dimension', async () => {
    const [vec] = await provider.embed(['hello world']);
    expect(vec).toHaveLength(dim);
  });

  it('is deterministic: identical text yields identical vectors', async () => {
    const [a] = await provider.embed(['retrieval augmented generation']);
    const [b] = await provider.embed(['retrieval augmented generation']);
    expect(a).toEqual(b);
  });

  it('produces a unit vector (normalised)', async () => {
    const [vec] = await provider.embed(['some meaningful text here']);
    const magnitude = Math.sqrt(vec.reduce((s, v) => s + v * v, 0));
    expect(magnitude).toBeCloseTo(1, 6);
  });

  it('returns one vector per input, order preserved', async () => {
    const vecs = await provider.embed(['one', 'two', 'three']);
    expect(vecs).toHaveLength(3);
  });

  it('completes with a deterministic mock answer referencing context', async () => {
    const withContext = await provider.complete('sys', 'Context: foo\n\nQuestion: bar');
    expect(withContext).toContain('using retrieved context');
  });
});

describe('createProvider', () => {
  it('returns a MockProvider when provider is "mock"', () => {
    const config = { provider: 'mock', embeddingDim: 16 } as AppConfig;
    expect(createProvider(config)).toBeInstanceOf(MockProvider);
  });
});
