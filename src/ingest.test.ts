import { ingestDocument } from './ingest';
import { VectorStore } from './vectorStore';
import { EmbeddingProvider } from './provider';

describe('ingestDocument', () => {
  const makeStore = (): VectorStore =>
    ({
      insertDocument: jest.fn().mockResolvedValue(42),
      insertChunks: jest.fn().mockResolvedValue(undefined),
    } as unknown as VectorStore);

  const makeEmbedder = (vectors: number[][]): EmbeddingProvider =>
    ({
      embed: jest.fn().mockResolvedValue(vectors),
    } as unknown as EmbeddingProvider);

  it('chunks, embeds, and stores a document', async () => {
    const store = makeStore();
    const embedder = makeEmbedder([[1], [2]]);

    const result = await ingestDocument(
      'doc.txt',
      'a'.repeat(150),
      store,
      embedder,
      { chunkSize: 100, chunkOverlap: 20 },
    );

    expect(result.documentId).toBe(42);
    expect(result.chunksStored).toBe(2);
    expect(store.insertDocument).toHaveBeenCalledWith('doc.txt');
    expect(store.insertChunks).toHaveBeenCalledTimes(1);
  });

  it('throws when the document produces no chunks', async () => {
    await expect(
      ingestDocument('empty.txt', '   ', makeStore(), makeEmbedder([]), {
        chunkSize: 100,
        chunkOverlap: 20,
      }),
    ).rejects.toThrow('no chunks');
  });

  it('throws when embedding count does not match chunk count', async () => {
    const embedder = makeEmbedder([[1]]); // only 1 vector for 2 chunks
    await expect(
      ingestDocument('doc.txt', 'a'.repeat(150), makeStore(), embedder, {
        chunkSize: 100,
        chunkOverlap: 20,
      }),
    ).rejects.toThrow('does not match');
  });
});
