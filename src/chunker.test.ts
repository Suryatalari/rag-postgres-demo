import { chunkText } from './chunker';

describe('chunkText', () => {
  it('returns an empty array for empty input', () => {
    expect(chunkText('', 100, 10)).toEqual([]);
    expect(chunkText('   \n\t  ', 100, 10)).toEqual([]);
  });

  it('returns a single chunk when text is shorter than chunkSize', () => {
    const chunks = chunkText('hello world', 100, 10);
    expect(chunks).toHaveLength(1);
    expect(chunks[0]).toEqual({ index: 0, content: 'hello world' });
  });

  it('normalises whitespace', () => {
    const chunks = chunkText('hello    world\n\nfoo', 100, 10);
    expect(chunks[0].content).toBe('hello world foo');
  });

  it('splits long text into multiple overlapping chunks', () => {
    const text = 'a'.repeat(250);
    const chunks = chunkText(text, 100, 20);
    // step = 80, so starts at 0, 80, 160, 240
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks[0].content.length).toBe(100);
    // sequential indexes
    chunks.forEach((c, i) => expect(c.index).toBe(i));
  });

  it('produces overlapping content between consecutive chunks', () => {
    const text = 'abcdefghijklmnopqrstuvwxyz0123456789';
    const chunks = chunkText(text, 10, 4);
    // overlap of 4 means the tail of chunk[0] equals the head of chunk[1]
    const tail = chunks[0].content.slice(-4);
    const head = chunks[1].content.slice(0, 4);
    expect(tail).toBe(head);
  });

  it('throws when chunkSize is not positive', () => {
    expect(() => chunkText('x', 0, 0)).toThrow('chunkSize must be greater than 0');
  });

  it('throws when overlap is invalid', () => {
    expect(() => chunkText('x', 10, 10)).toThrow('overlap must be');
    expect(() => chunkText('x', 10, -1)).toThrow('overlap must be');
  });
});
