import { toVectorLiteral } from './vectorStore';

describe('toVectorLiteral', () => {
  it('formats a vector as a pgvector literal', () => {
    expect(toVectorLiteral([0.1, 0.2, 0.3])).toBe('[0.1,0.2,0.3]');
  });

  it('handles a single-element vector', () => {
    expect(toVectorLiteral([1])).toBe('[1]');
  });

  it('handles negative values', () => {
    expect(toVectorLiteral([-0.5, 0, 0.5])).toBe('[-0.5,0,0.5]');
  });
});
