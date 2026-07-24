import { Pool } from 'pg';
import { loadConfig } from './config';
import { VectorStore } from './vectorStore';

/**
 * Standalone migration runner: enables pgvector and creates the schema.
 * Usage: npm run migrate
 */
async function main(): Promise<void> {
  const config = loadConfig();
  const pool = new Pool({ connectionString: config.databaseUrl });
  const store = new VectorStore(pool);
  try {
    await store.migrate(config.embeddingDim);
    // eslint-disable-next-line no-console
    console.log(`Migration complete. Vector dimension = ${config.embeddingDim}.`);
  } finally {
    await store.close();
  }
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('Migration failed:', err.message);
  process.exit(1);
});
