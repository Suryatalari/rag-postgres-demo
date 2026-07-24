import { buildPrompt, answerQuestion } from './rag';
import { DocumentChunkRow, VectorStore } from './vectorStore';
import { AiProvider } from './provider';

function chunk(id: number, content: string): DocumentChunkRow {
  return { id, document_id: 1, chunk_index: id, content, distance: 0.1 * id };
}

describe('buildPrompt', () => {
  it('numbers each context chunk and appends the question', () => {
    const prompt = buildPrompt('What is RAG?', [chunk(1, 'alpha'), chunk(2, 'beta')]);
    expect(prompt).toContain('[1] alpha');
    expect(prompt).toContain('[2] beta');
    expect(prompt).toContain('Question: What is RAG?');
  });
});

describe('answerQuestion', () => {
  // Fake store + provider: hermetic, no DB or network.
  const fakeChunks = [chunk(1, 'RAG grounds an LLM in retrieved context.')];

  const makeStore = (chunks: DocumentChunkRow[]): VectorStore =>
    ({
      search: jest.fn().mockResolvedValue(chunks),
    } as unknown as VectorStore);

  const makeProvider = (): AiProvider =>
    ({
      embed: jest.fn().mockResolvedValue([[0.1, 0.2, 0.3]]),
      complete: jest.fn().mockResolvedValue('A grounded answer.'),
    } as unknown as AiProvider);

  it('throws on empty question', async () => {
    await expect(
      answerQuestion('   ', makeStore(fakeChunks), makeProvider(), 4),
    ).rejects.toThrow('Question must not be empty');
  });

  it('returns a fallback answer when no chunks are found', async () => {
    const result = await answerQuestion('anything', makeStore([]), makeProvider(), 4);
    expect(result.answer).toContain('no documents have been ingested');
    expect(result.sources).toEqual([]);
  });

  it('embeds the question, searches, and generates an answer', async () => {
    const store = makeStore(fakeChunks);
    const provider = makeProvider();
    const result = await answerQuestion('What is RAG?', store, provider, 4);

    expect(provider.embed).toHaveBeenCalledWith(['What is RAG?']);
    expect(store.search).toHaveBeenCalledWith([0.1, 0.2, 0.3], 4);
    expect(result.answer).toBe('A grounded answer.');
    expect(result.sources).toEqual(fakeChunks);
  });
});
