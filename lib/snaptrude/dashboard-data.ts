import { prisma } from "@/lib/prisma";

export async function getFirmDashboardData(firmId: string) {
  const firm = await prisma.firm.findUniqueOrThrow({ where: { id: firmId } });

  const [
    documents,
    chunks,
    memories,
    programTemplates,
    workflowTemplates,
    qaReports,
    demoPlans,
    pilotMetrics,
    agentRuns
  ] = await Promise.all([
    prisma.uploadedDocument.findMany({ where: { firmId }, orderBy: { createdAt: "desc" } }),
    prisma.documentChunk.findMany({ where: { firmId }, orderBy: { createdAt: "desc" } }),
    prisma.firmMemory.findMany({ where: { firmId }, orderBy: { updatedAt: "desc" } }),
    prisma.programTemplate.findMany({ where: { firmId }, orderBy: { createdAt: "desc" } }),
    prisma.workflowTemplate.findMany({ where: { firmId }, orderBy: { createdAt: "desc" } }),
    prisma.qAReport.findMany({ where: { firmId }, orderBy: { createdAt: "desc" } }),
    prisma.demoPlan.findMany({ where: { firmId }, orderBy: { createdAt: "desc" } }),
    prisma.pilotMetric.findMany({ where: { firmId }, orderBy: { recordedAt: "desc" } }),
    prisma.agentRun.findMany({
      where: { firmId },
      include: { toolCalls: true },
      orderBy: { createdAt: "desc" },
      take: 10
    })
  ]);

  return JSON.parse(
    JSON.stringify({
      firm,
      documents,
      chunks,
      memories,
      programTemplates,
      workflowTemplates,
      qaReports,
      demoPlans,
      pilotMetrics,
      agentRuns
    })
  );
}
