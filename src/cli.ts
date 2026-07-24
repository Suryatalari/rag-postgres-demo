import { readFileSync } from 'fs';
import { Pool } from 'pg';
import { loadConfig } from './config';
import { createProvider } from './provider';
import { VectorStore } from './vectorStore';
import { ingestDocument } from './ingest';
import { answerQuestion } from './rag';

/**
 * Minimal CLI to exercise the RAG pipeline end to end.
 *
 *   npm run ingest -- ./data/sample.txt
 *   npm run ask    -- "What is retrieval-augmented generation?"
 */
async function main(): Promise<void> {
  const [, , command, ...rest] = process.argv;
  const config = loadConfig();
  const pool = new Pool({ connectionString: config.databaseUrl });
  const store = new VectorStore(pool);
  const provider = createProvider(config);

  try {
    switch (command) {
      case 'ingest': {
        const filePath = rest[0];
        if (!filePath) throw new Error('Usage: ingest <path-to-file>');
        const text = readFileSync(filePath, 'utf-8');
        const result = await ingestDocument(filePath, text, store, provider, {
          chunkSize: config.chunkSize,
          chunkOverlap: config.chunkOverlap,
        });
        log(`Ingested "${filePath}": document #${result.documentId}, ${result.chunksStored} chunks.`);
        break;
      }
      case 'ask': {
        const question = rest.join(' ');
        if (!question) throw new Error('Usage: ask <question>');
        const { answer, sources } = await answerQuestion(question, store, provider, config.topK);
        log(`\nAnswer:\n${answer}\n`);
        log('Sources:');
        sources.forEach((s, i) =>
          log(`  [${i + 1}] doc#${s.document_id} chunk#${s.chunk_index} (distance ${s.distance.toFixed(4)})`),
        );
        break;
      }
      default:
        log('Commands:');
        log('  ingest <file>     Chunk, embed and store a document');
        log('  ask <question>    Retrieve context and generate a grounded answer');
    }
  } finally {
    await store.close();
  }
}

function log(msg: string): void {
  // eslint-disable-next-line no-console
  console.log(msg);
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('Error:', err.message);
  process.exit(1);
});
