# RAG on PostgreSQL + pgvector (TypeScript)

A compact, production-shaped **Retrieval-Augmented Generation** pipeline built
with **TypeScript, Node.js, and PostgreSQL** — extended with **pgvector** for
semantic search and an LLM for grounded answers.

Every core AI concept (embeddings, vector search, chunking, grounding, prompt
construction) maps to one small, readable module.

> Runs fully **offline** with a deterministic `mock` provider (no API key needed),
> or against **OpenAI** by flipping one environment variable.

---

## Why this design

| Concern | Decision | Rationale |
|---|---|---|
| Vector store | **pgvector on Postgres** | Keep embeddings next to relational data; one database, familiar SQL, ACID. No separate vector DB to operate. |
| Provider abstraction | `AiProvider` interface with `mock` + `openai` impls | Business logic never imports OpenAI directly; tests are hermetic; swapping to Anthropic/local is a one-file change. |
| Chunking | Overlapping fixed-size chunks | Overlap preserves facts that straddle chunk boundaries. |
| Similarity | Cosine distance (`<=>`) + HNSW index | Fast approximate nearest-neighbour; HNSW needs no training and is correct on small datasets. |
| Grounding | System prompt restricts the model to retrieved context | Reduces hallucination; answers cite sources. |
| Config | 12-factor: all config from env, validated in one place | Rest of the codebase stays pure and testable. |

---

## Architecture

```
                         INGEST (write path)
  document ──► chunkText ──► provider.embed ──► VectorStore.insertChunks ──► Postgres/pgvector
                                                                                    │
                         QUERY (read path)                                          │
  question ──► provider.embed ──► VectorStore.search (cosine top-k) ◄───────────────┘
                                        │
                                        ▼
                       buildPrompt(context + question)
                                        │
                                        ▼
                          provider.complete (LLM) ──► grounded answer + sources
```

Module map:

| File | Responsibility |
|---|---|
| `src/config.ts` | Load + validate environment configuration |
| `src/chunker.ts` | Pure text-chunking (overlapping windows) |
| `src/provider.ts` | `EmbeddingProvider` / `ChatProvider` + `mock` and `openai` implementations |
| `src/vectorStore.ts` | pgvector schema, inserts, and cosine top-k search |
| `src/ingest.ts` | Write path: chunk → embed → store |
| `src/rag.ts` | Read path: embed → retrieve → build prompt → generate |
| `src/cli.ts` | `ingest` / `ask` commands |
| `src/migrate.ts` | Creates the extension, tables, and ANN index |

---

## Quick start

### 1. Start Postgres with pgvector

```bash
docker compose up -d
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure

```bash
cp .env.example .env
# Default PROVIDER=mock runs offline. To use OpenAI:
#   set PROVIDER=openai and OPENAI_API_KEY=sk-...
```

### 4. Migrate the schema

```bash
npm run migrate
```

### 5. Ingest a document

```bash
npm run ingest -- ./data/sample.txt
```

### 6. Ask a question

```bash
npm run ask -- "What is retrieval-augmented generation?"
```

You'll get an answer plus the retrieved source chunks and their distances.

> With `PROVIDER=mock` the answer text is a deterministic placeholder, but the
> **retrieval is real** — you can see semantic search selecting the right chunks.
> Switch to `PROVIDER=openai` for genuine generated answers.

---

## Testing

Unit tests are **pure and hermetic** — no database, no network. The provider and
store are mocked, so `ingest` and `rag` are tested against fakes.

```bash
npm test
```

Coverage is gated at **80%** (branches, functions, lines, statements) via
`jest.config.js`.

---

## Design notes

- **Embeddings**: text → high-dimensional vector; similar meaning → nearby vectors.
  `text-embedding-3-small` is 1536-d.
- **Vector search**: pgvector's `<=>` cosine-distance operator, ordered + `LIMIT k`,
  accelerated by an HNSW index (`vector_cosine_ops`).
- **HNSW over IVFFlat**: IVFFlat with many `lists` over few rows can miss results
  at low `probes`. HNSW requires no training step and is correct on small datasets.
- **Chunking trade-off**: too big wastes context and dilutes relevance; too small
  splits facts — overlap mitigates boundary loss.
- **Grounding / hallucination control**: the system prompt forces the model to
  answer *only* from retrieved context and to admit when it doesn't know.
- **Provider abstraction**: swap OpenAI ↔ Anthropic ↔ local without touching the
  pipeline; enables offline, deterministic tests.
- **Future improvements**: tune HNSW parameters (`m`, `ef_search`) for
  recall/latency, hybrid search (keyword + vector), re-ranking, streaming
  responses, per-tenant row-level security, and evals to measure answer quality.

---

## Security & 12-factor notes

- Secrets (`OPENAI_API_KEY`) come from the environment, never committed (`.gitignore`).
- Config is validated at startup and fails fast on missing/invalid values.
- Parameterised SQL throughout (no string-concatenated queries).
- Stateless process; database is the only state.

## License

MIT
