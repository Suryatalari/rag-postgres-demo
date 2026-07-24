import { AiProvider } from './provider';
import { VectorStore, DocumentChunkRow } from './vectorStore';

/**
 * The RAG "read path":
 *   1. embed the question
 *   2. retrieve the most similar chunks (vector search)
 *   3. build a grounded prompt with the retrieved context
 *   4. ask the LLM to answer using ONLY that context
 *
 * Grounding the model in retrieved text is what reduces hallucination and
 * lets a general LLM answer questions about your private data.
 */
export interface RagAnswer {
  answer: string;
  sources: DocumentChunkRow[];
}

const SYSTEM_PROMPT =
  'You are a precise assistant. Answer the question using ONLY the provided context. ' +
  'If the context does not contain the answer, say you do not know. Be concise.';

/** Assembles the user prompt from retrieved chunks + the question. */
export function buildPrompt(question: string, chunks: DocumentChunkRow[]): string {
  const context = chunks
    .map((c, i) => `[${i + 1}] ${c.content}`)
    .join('\n\n');
  return `Context:\n${context}\n\nQuestion: ${question}`;
}

export async function answerQuestion(
  question: string,
  store: VectorStore,
  provider: AiProvider,
  topK: number,
): Promise<RagAnswer> {
  const trimmed = question.trim();
  if (trimmed.length === 0) {
    throw new Error('Question must not be empty');
  }

  const [queryEmbedding] = await provider.embed([trimmed]);
  const chunks = await store.search(queryEmbedding, topK);

  if (chunks.length === 0) {
    return {
      answer: 'I do not know — no documents have been ingested yet.',
      sources: [],
    };
  }

  const prompt = buildPrompt(trimmed, chunks);
  const answer = await provider.complete(SYSTEM_PROMPT, prompt);

  return { answer, sources: chunks };
}
