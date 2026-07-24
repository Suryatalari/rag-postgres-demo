/**
 * Splits a document into overlapping chunks so that semantically related
 * sentences are retrieved together. Overlap preserves context across chunk
 * boundaries (a fact split across two chunks is still recoverable).
 *
 * Pure function: no IO, deterministic, trivially unit-testable.
 */
export interface Chunk {
  index: number;
  content: string;
}

export function chunkText(
  text: string,
  chunkSize: number,
  overlap: number,
): Chunk[] {
  if (chunkSize <= 0) {
    throw new Error('chunkSize must be greater than 0');
  }
  if (overlap < 0 || overlap >= chunkSize) {
    throw new Error('overlap must be >= 0 and less than chunkSize');
  }

  const normalized = text.replace(/\s+/g, ' ').trim();
  if (normalized.length === 0) {
    return [];
  }

  const chunks: Chunk[] = [];
  const step = chunkSize - overlap;
  let start = 0;
  let index = 0;

  while (start < normalized.length) {
    const end = Math.min(start + chunkSize, normalized.length);
    const content = normalized.slice(start, end).trim();
    if (content.length > 0) {
      chunks.push({ index, content });
      index += 1;
    }
    if (end === normalized.length) {
      break;
    }
    start += step;
  }

  return chunks;
}
