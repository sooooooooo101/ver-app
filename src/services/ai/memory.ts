import { prisma } from "@/lib/prisma";
import { generateEmbedding } from "./embeddings";

export async function saveMemory(
  userId: string,
  content: string,
  metadata?: Record<string, unknown>
): Promise<void> {
  const embedding = await generateEmbedding(content);
  const embeddingStr = `[${embedding.join(",")}]`;
  const id = crypto.randomUUID();

  await prisma.$executeRaw`
    INSERT INTO "Memory" (id, "userId", content, embedding, metadata, "createdAt")
    VALUES (${id}, ${userId}, ${content}, ${embeddingStr}::vector, ${
      metadata ? JSON.stringify(metadata) : null
    }::jsonb, now())
  `;
}

export async function findRelevantMemories(
  userId: string,
  query: string,
  limit: number = 5
): Promise<string[]> {
  const embedding = await generateEmbedding(query);
  const embeddingStr = `[${embedding.join(",")}]`;

  const results = await prisma.$queryRaw<Array<{ content: string }>>`
    SELECT content FROM "Memory"
    WHERE "userId" = ${userId}
    ORDER BY embedding <=> ${embeddingStr}::vector
    LIMIT ${limit}
  `;

  return results.map((r) => r.content);
}
