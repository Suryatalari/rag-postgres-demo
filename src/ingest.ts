import { chunkText } from './chunker';
import { EmbeddingProvider } from './provider';
import { VectorStore } from './vectorStore';

/**
 * Ingestion pipeline: text -> chunks -> embeddings -> stored vectors.
 * This is the "write path" of a RAG system.
 */
export interface IngestOptions {
  chunkSize: number;
  chunkOverlap: number;
}

export interface IngestResult {
  documentId: number;
  chunksStored: number;
}

export async function ingestDocument(
  source: string,
  text: string,
  store: VectorStore,
  embedder: EmbeddingProvider,
  options: IngestOptions,
): Promise<IngestResult> {
  const chunks = chunkText(text, options.chunkSize, options.chunkOverlap);
  if (chunks.length === 0) {
    throw new Error('Document produced no chunks (empty input?)');
  }

  const embeddings = await embedder.embed(chunks.map((c) => c.content));
  if (embeddings.length !== chunks.length) {
    throw new Error('Embedding count does not match chunk count');
  }

  const documentId = await store.insertDocument(source);
  await store.insertChunks(
    documentId,
    chunks.map((c, i) => ({
      index: c.index,
      content: c.content,
      embedding: embeddings[i],
    })),
  );

  return { documentId, chunksStored: chunks.length };
}
