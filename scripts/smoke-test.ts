import { prisma } from "../lib/prisma";
import { retrieveFirmMemory } from "../lib/snaptrude/memory";

async function assert(condition: unknown, message: string) {
  if (!condition) {
    throw new Error(message);
  }
}

async function main() {
  const firm = await prisma.firm.findUnique({
    where: { email: "pilot@snaptrude.test" },
    include: {
      documents: true,
      memories: true,
      programTemplates: true,
      workflowTemplates: true,
      qaReports: true,
      demoPlans: true,
      pilotMetrics: true
    }
  });

  await assert(firm, "Seeded firm is missing.");
  await assert(firm!.documents.length >= 3, "Expected seeded RFP, standards, and Excel/program documents.");
  await assert(firm!.memories.length >= 5, "Expected at least five structured memories.");
  await assert(firm!.programTemplates.length >= 1, "Expected a seeded program template.");
  await assert(firm!.workflowTemplates.length >= 1, "Expected a seeded workflow template.");
  await assert(firm!.qaReports.length >= 1, "Expected a seeded QA report.");
  await assert(firm!.demoPlans.length >= 1, "Expected a seeded training demo plan.");

  const retrieval = await retrieveFirmMemory(firm!.id, {
    task: "program_generation",
    projectType: "school",
    query: "Generate a school program template using firm standards."
  });

  await assert(retrieval.structuredMemories.length > 0, "Memory retrieval should return structured memories.");
  await assert(retrieval.sourceChunks.length > 0, "Memory retrieval should return source chunks.");
  await assert(
    retrieval.memoryKeysUsed.includes("education_department_groups"),
    "Retrieval should include a relevant department memory."
  );

  const readiness = firm!.pilotMetrics.find((metric) => metric.metricName === "workflow_readiness");
  await assert(readiness && readiness.value >= 80, "Workflow readiness metric should be seeded.");

  console.log("Smoke test passed.");
  console.log(`Firm: ${firm!.name}`);
  console.log(`Memories retrieved: ${retrieval.memoryKeysUsed.join(", ")}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
