import { chunksText } from "../utils/chunk.js";
import { GoogleGenAI } from "@google/genai";
import { safeExecute } from "../db/db.config.js";

const ApiKEY = process.env.API_KEY;
const GEMINI_EMBEDDING_MODEL = process.env.GEMINI_EMBEDDING_MODEL;

const ai = new GoogleGenAI({
  apiKey: ApiKEY,
});

const embeddingResult = async (text) => {
  const response = await ai.models.embedContent({
    model: GEMINI_EMBEDDING_MODEL,
    contents: text,
  });

  return response?.embeddings?.[0]?.values;
};

const cosineSimilarity = (a, b) => {
  if (
    !Array.isArray(a) ||
    !Array.isArray(b) ||
    a.length !== b.length ||
    a.length === 0
  ) {
    return -1;
  }

  let dotProduct = 0;
  let magnitudeA = 0;
  let magnitudeB = 0;

  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];

    magnitudeA += a[i] * a[i];

    magnitudeB += b[i] * b[i];
  }

  if (magnitudeA === 0 || magnitudeB === 0) {
    return -1;
  }

  return dotProduct / (Math.sqrt(magnitudeA) * Math.sqrt(magnitudeB));
};

export const ingestRagService = async (text) => {
  if (!GEMINI_EMBEDDING_MODEL) {
    throw new Error("Embedding model is not configured");
  }

  const cleanedText = text.replace(/(\r\n|\n|\r)/gm, " ");

  const chunks = chunksText(cleanedText);

  if (chunks.length === 0) {
    const error = new Error("No text chunks found in the uploaded file");

    error.statusCode = 400;

    throw error;
  }

  console.log("Generating embeddings and saving in MySQL...");

  try {
    for (const chunk of chunks) {
      // Generate embedding
      const embeddedChunk = await embeddingResult(chunk);

      if (!embeddedChunk?.length) {
        throw new Error("Failed to generate embedding");
      }

      // Save chunk and embedding in MySQL
      await safeExecute(
        `INSERT INTO constitution_chunks
                (chunk_text, embedding)
                VALUES (?, ?)`,
        [chunk, JSON.stringify(embeddedChunk)],
      );
    }

    return {
      chunkCount: chunks.length,
      store: "mysql",
      message: "Documents successfully stored in MySQL",
    };
  } catch (error) {
    console.error("MySQL ingestion error:", error);

    throw error;
  }
};

export const retrieveLegalContext = async (query, limit = 5) => {
  if (!GEMINI_EMBEDDING_MODEL) {
    throw new Error("Embedding model is not configured");
  }

  // Step 1: Generate query embedding
  const queryEmbedding = await embeddingResult(query);

  if (!queryEmbedding?.length) {
    throw new Error("Failed to generate query embedding");
  }

  // Step 2: Get stored chunks and embeddings from MySQL
  const results = await safeExecute(
    `SELECT id, chunk_text, embedding
         FROM constitution_chunks`,
    [],
  );

  if (!results.length) {
    return "";
  }

  // Step 3: Calculate similarity
  const rankedResults = results.map((row) => {
    const storedEmbedding =
      typeof row.embedding === "string" ?
        JSON.parse(row.embedding)
      : row.embedding;

    const similarity = cosineSimilarity(queryEmbedding, storedEmbedding);

    return {
      id: row.id,
      document: row.chunk_text,
      similarity: similarity,
    };
  });

  // Step 4: Sort by highest similarity
  const relevantChunks = rankedResults
    .filter((item) => item.similarity >= 0)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, Math.max(1, Number(limit) || 5));

  // Step 5: Return top relevant chunks
  return relevantChunks
    .map((item) => {
      return `
[Retrieved Legal Source: ${item.id}]
[Similarity: ${item.similarity.toFixed(4)}]

${item.document}
        `;
    })
    .join("\n\n");
};
