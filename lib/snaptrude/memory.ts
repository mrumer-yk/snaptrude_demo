import { prisma } from "@/lib/prisma";
import type { RetrievalTask } from "@/lib/snaptrude/types";

const taskCategories: Record<RetrievalTask, string[]> = {
  intake: [
    "room_naming",
    "area_rule",
    "adjacency_rule",
    "department_standard",
    "presentation_style",
    "revit_export_preference",
    "workflow_preference",
    "pilot_goal"
  ],
  program_generation: ["room_naming", "area_rule", "department_standard", "pilot_goal"],
  workflow_generation: [
    "workflow_preference",
    "department_standard",
    "adjacency_rule",
    "presentation_style",
    "revit_export_preference",
    "pilot_goal"
  ],
  qa: ["area_rule", "adjacency_rule", "department_standard", "revit_export_preference", "pilot_goal"],
  demo_generation: ["presentation_style", "workflow_preference", "pilot_goal", "department_standard"],
  analytics: ["pilot_goal", "workflow_preference"]
};

function words(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 2);
}

function parseTags(tags: string) {
  try {
    const parsed = JSON.parse(tags);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function scoreText(text: string, queryWords: string[]) {
  const target = text.toLowerCase();
  return queryWords.reduce((score, word) => score + (target.includes(word) ? 1 : 0), 0);
}

export async function retrieveFirmMemory(
  firmId: string,
  input: {
    task: RetrievalTask;
    projectType?: string;
    query?: string;
  }
) {
  const categories = taskCategories[input.task] ?? taskCategories.intake;
  const query = `${input.projectType ?? ""} ${input.query ?? ""} ${categories.join(" ")}`;
  const queryWords = words(query);

  const [memories, chunks] = await Promise.all([
    prisma.firmMemory.findMany({
      where: { firmId },
      orderBy: [{ confidence: "desc" }, { updatedAt: "desc" }]
    }),
    prisma.documentChunk.findMany({
      where: { firmId },
      include: { uploadedDocument: true },
      orderBy: { createdAt: "desc" }
    })
  ]);

  const structuredMemories = memories
    .map((memory) => {
      const tags = parseTags(memory.tags);
      const categoryBoost = categories.includes(memory.category) ? 4 : 0;
      const projectBoost =
        input.projectType && tags.includes(input.projectType.toLowerCase()) ? 3 : 0;
      const textScore = scoreText(`${memory.key} ${memory.value} ${tags.join(" ")}`, queryWords);
      return { ...memory, tags, retrievalScore: categoryBoost + projectBoost + textScore };
    })
    .filter((memory) => memory.retrievalScore > 0 || categories.includes(memory.category))
    .sort((a, b) => b.retrievalScore - a.retrievalScore || b.confidence - a.confidence)
    .slice(0, 8);

  const sourceChunks = chunks
    .map((chunk) => {
      const tags = parseTags(chunk.tags);
      const projectBoost =
        input.projectType && tags.includes(input.projectType.toLowerCase()) ? 3 : 0;
      const categoryBoost = categories.includes(chunk.category) ? 2 : 0;
      const textScore = scoreText(`${chunk.text} ${tags.join(" ")}`, queryWords);
      return { ...chunk, tags, retrievalScore: projectBoost + categoryBoost + textScore };
    })
    .filter((chunk) => chunk.retrievalScore > 0)
    .sort((a, b) => b.retrievalScore - a.retrievalScore)
    .slice(0, 6);

  return {
    structuredMemories,
    sourceChunks,
    memoryKeysUsed: structuredMemories.map((memory) => memory.key)
  };
}
