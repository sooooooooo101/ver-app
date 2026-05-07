export async function generateEmbedding(text: string): Promise<number[]> {
  console.warn("Embeddings generation is disabled in OpenRouter phase 1. Returning dummy vector.");
  return new Array(1536).fill(0);
}