import { Pool } from 'pg';

/**
 * Formats a JS number[] as a pgvector literal: "[0.1,0.2,0.3]".
 * pgvector accepts this text form for both inserts and similarity queries.
 */
export function toVectorLiteral(vec: number[]): string {
  return `[${vec.join(',')}]`;
}

export interface DocumentChunkRow {
  id: number;
  document_id: number;
  chunk_index: number;
  content: string;
  distance: number;
}

/**
 * Thin data-access layer around Postgres + pgvector.
 * Keeps SQL in one place and the rest of the app database-agnostic.
 */
export class VectorStore {
  constructor(private readonly pool: Pool) {}

  /** Enables the pgvector extension and creates tables + an ANN index. */
  async migrate(embeddingDim: number): Promise<void> {
    await this.pool.query('CREATE EXTENSION IF NOT EXISTS vector');
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS documents (
        id         SERIAL PRIMARY KEY,
        source     TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS document_chunks (
        id          SERIAL PRIMARY KEY,
        document_id INTEGER NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
        chunk_index INTEGER NOT NULL,
        content     TEXT NOT NULL,
        embedding   vector(${embeddingDim}) NOT NULL
      )
    `);
    // HNSW index for approximate nearest-neighbour search (cosine distance).
    // HNSW is chosen over IVFFlat because it needs no training step and returns
    // correct results even on small datasets — IVFFlat with many lists over few
    // rows can miss results at the default probes=1.
    await this.pool.query(`
      CREATE INDEX IF NOT EXISTS document_chunks_embedding_idx
      ON document_chunks USING hnsw (embedding vector_cosine_ops)
    `);
  }

  /** Inserts a document row and returns its id. */
  async insertDocument(source: string): Promise<number> {
    const res = await this.pool.query<{ id: number }>(
      'INSERT INTO documents (source) VALUES ($1) RETURNING id',
      [source],
    );
    return res.rows[0].id;
  }

  /** Bulk-inserts chunk rows with their embeddings. */
  async insertChunks(
    documentId: number,
    chunks: { index: number; content: string; embedding: number[] }[],
  ): Promise<void> {
    for (const chunk of chunks) {
      await this.pool.query(
        `INSERT INTO document_chunks (document_id, chunk_index, content, embedding)
         VALUES ($1, $2, $3, $4)`,
        [documentId, chunk.index, chunk.content, toVectorLiteral(chunk.embedding)],
      );
    }
  }

  /** Returns the top-k most similar chunks to a query embedding (cosine). */
  async search(queryEmbedding: number[], topK: number): Promise<DocumentChunkRow[]> {
    const res = await this.pool.query<DocumentChunkRow>(
      `SELECT id, document_id, chunk_index, content,
              embedding <=> $1 AS distance
       FROM document_chunks
       ORDER BY embedding <=> $1
       LIMIT $2`,
      [toVectorLiteral(queryEmbedding), topK],
    );
    return res.rows;
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}
