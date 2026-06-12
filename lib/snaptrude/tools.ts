import { prisma } from "@/lib/prisma";
import { createUploadedDocument } from "@/lib/snaptrude/documents";
import { retrieveFirmMemory } from "@/lib/snaptrude/memory";
import type { RetrievalTask } from "@/lib/snaptrude/types";
import type { FirmMemory } from "@prisma/client";

const memoryPatterns = [
  {
    category: "room_naming",
    key: "client_room_names",
    terms: ["room naming", "avoid abbreviations", "title case"],
    fallback: "Use client-facing room names that are clear and presentation-ready."
  },
  {
    category: "department_standard",
    key: "department_grouping",
    terms: ["department", "grouped", "learning", "administration", "community"],
    fallback: "Group spaces into the firm's preferred departments before generating Snaptrude program templates."
  },
  {
    category: "area_rule",
    key: "area_targets",
    terms: ["area", "sf", "square", "target"],
    fallback: "Preserve target area rules from RFPs and program spreadsheets."
  },
  {
    category: "adjacency_rule",
    key: "adjacency_requirements",
    terms: ["adjacency", "near", "connect", "access"],
    fallback: "Capture adjacency requirements as first-class workflow constraints."
  },
  {
    category: "presentation_style",
    key: "presentation_style",
    terms: ["presentation", "sheet", "diagram", "style"],
    fallback: "Apply the firm's presentation style to demo and proposal outputs."
  },
  {
    category: "revit_export_preference",
    key: "revit_export_handoff",
    terms: ["revit", "export", "parameters", "levels"],
    fallback: "Document Revit export expectations before handoff."
  },
  {
    category: "workflow_preference",
    key: "snaptrude_workflow_preference",
    terms: ["workflow", "snaptrude", "massing", "site", "program"],
    fallback: "Prioritize workflows that connect RFP, program, massing, presentation, and export handoff."
  },
  {
    category: "pilot_goal",
    key: "pilot_success_goal",
    terms: ["pilot", "success", "time saved", "business days", "team"],
    fallback: "Track pilot success through time saved, user readiness, and workflow completion."
  }
];

function parseJsonArray<T>(value: string, fallback: T[] = []) {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? (parsed as T[]) : fallback;
  } catch {
    return fallback;
  }
}

function extractRelevantLine(text: string, terms: string[]) {
  const lines = text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  return (
    lines.find((line) => {
      const lower = line.toLowerCase();
      return terms.some((term) => lower.includes(term));
    }) ?? lines[0] ?? text.slice(0, 240)
  );
}

export async function buildFirmContext(firmId: string) {
  const firm = await prisma.firm.findUniqueOrThrow({
    where: { id: firmId },
    include: {
      documents: { take: 8, orderBy: { createdAt: "desc" } },
      memories: { take: 12, orderBy: { updatedAt: "desc" } },
      programTemplates: { take: 5, orderBy: { createdAt: "desc" } },
      workflowTemplates: { take: 5, orderBy: { createdAt: "desc" } },
      pilotMetrics: true
    }
  });

  return {
    firm: {
      id: firm.id,
      name: firm.name,
      size: firm.size,
      region: firm.region,
      projectTypes: firm.projectTypes,
      currentTools: firm.currentTools,
      pilotGoals: firm.pilotGoals,
      targetWorkflows: firm.targetWorkflows,
      onboardingStage: firm.onboardingStage
    },
    documents: firm.documents.map((document) => ({
      id: document.id,
      type: document.type,
      filename: document.filename
    })),
    memories: firm.memories.map((memory) => ({
      category: memory.category,
      key: memory.key,
      value: memory.value,
      confidence: memory.confidence
    })),
    artifacts: {
      programTemplates: firm.programTemplates.length,
      workflowTemplates: firm.workflowTemplates.length
    },
    pilotMetrics: firm.pilotMetrics
  };
}

export async function createTextDocument(input: {
  firmId: string;
  filename: string;
  type?: string;
  extractedText: string;
}) {
  return createUploadedDocument(input);
}

export async function extractAndWriteMemories(firmId: string, sourceDocumentIds?: string[]) {
  const documents = await prisma.uploadedDocument.findMany({
    where: { firmId, id: sourceDocumentIds?.length ? { in: sourceDocumentIds } : undefined },
    orderBy: { createdAt: "desc" }
  });

  const created: FirmMemory[] = [];

  for (const document of documents) {
    for (const pattern of memoryPatterns) {
      const line = extractRelevantLine(document.extractedText, pattern.terms);
      const lowerText = document.extractedText.toLowerCase();
      const matched = pattern.terms.some((term) => lowerText.includes(term));

      if (!matched && created.some((memory) => memory.category === pattern.category)) {
        continue;
      }

      const key = `${pattern.key}_${document.type}`.replace(/[^a-z0-9_]/gi, "_").toLowerCase();
      const existing = await prisma.firmMemory.findFirst({ where: { firmId, key } });

      if (existing) {
        continue;
      }

      created.push(
        await prisma.firmMemory.create({
          data: {
            firmId,
            category: pattern.category,
            key,
            value: matched ? line : pattern.fallback,
            confidence: matched ? 0.82 : 0.62,
            sourceDocumentId: document.id,
            evidenceText: line,
            tags: JSON.stringify([document.type, pattern.category])
          }
        })
      );
    }
  }

  return created;
}

function projectTypeFromFirm(projectTypes: string) {
  const lower = projectTypes.toLowerCase();

  for (const type of ["school", "hospital", "office", "housing", "renovation", "mixed-use"]) {
    if (lower.includes(type) || (type === "school" && lower.includes("education"))) {
      return type;
    }
  }

  return "school";
}

export async function retrieveForAgent(
  firmId: string,
  task: RetrievalTask,
  query: string,
  projectType?: string
) {
  const firm = await prisma.firm.findUniqueOrThrow({ where: { id: firmId } });
  return retrieveFirmMemory(firmId, {
    task,
    projectType: projectType ?? projectTypeFromFirm(firm.projectTypes),
    query
  });
}

export async function createProgramTemplateFromMemory(firmId: string, memoryKeysUsed: string[]) {
  const firm = await prisma.firm.findUniqueOrThrow({ where: { id: firmId } });
  const projectType = projectTypeFromFirm(firm.projectTypes);
  const departments = ["Learning", "Administration", "Community", "Athletics", "Support", "Outdoor"];
  const spaces = [
    { department: "Learning", name: "General Classroom", quantity: 24, targetArea: 850 },
    { department: "Learning", name: "Science Lab", quantity: 6, targetArea: 1200 },
    { department: "Administration", name: "Reception", quantity: 1, targetArea: 450 },
    { department: "Community", name: "Media Center", quantity: 1, targetArea: 4200 },
    { department: "Athletics", name: "Gymnasium", quantity: 1, targetArea: 9600 }
  ];

  return prisma.programTemplate.create({
    data: {
      firmId,
      title: `${firm.name} ${projectType} Program Template`,
      projectType,
      departments: JSON.stringify(departments),
      spaces: JSON.stringify(spaces),
      memoryKeysUsed: JSON.stringify(memoryKeysUsed),
      status: "DRAFT"
    }
  });
}

export async function createWorkflowTemplateFromMemory(firmId: string, memoryKeysUsed: string[]) {
  const firm = await prisma.firm.findUniqueOrThrow({ where: { id: firmId } });
  const projectType = projectTypeFromFirm(firm.projectTypes);
  return prisma.workflowTemplate.create({
    data: {
      firmId,
      title: `${firm.name} Snaptrude Onboarding Workflow`,
      projectType,
      stages: JSON.stringify([
        "Upload RFP and firm standards",
        "Retrieve firm memory",
        "Generate program template",
        "Create adjacency and massing prompts",
        "Prepare proposal sheets",
        "Review Revit/Rhino export handoff"
      ]),
      promptPack: JSON.stringify([
        "Generate a program table using firm room naming and department standards.",
        "Create an adjacency strategy with cited source requirements.",
        "Prepare a concept presentation checklist aligned to firm style."
      ]),
      checklist: JSON.stringify([
        "Source documents uploaded",
        "Structured memory reviewed",
        "Program areas validated",
        "Workflow prompts generated",
        "QA report completed",
        "Pilot demo scheduled"
      ]),
      memoryKeysUsed: JSON.stringify(memoryKeysUsed),
      status: "DRAFT"
    }
  });
}

export async function createQAReportFromArtifacts(firmId: string, memoryKeysUsed: string[]) {
  const [program, workflow] = await Promise.all([
    prisma.programTemplate.findFirst({ where: { firmId }, orderBy: { createdAt: "desc" } }),
    prisma.workflowTemplate.findFirst({ where: { firmId }, orderBy: { createdAt: "desc" } })
  ]);

  return prisma.qAReport.create({
    data: {
      firmId,
      title: "Onboarding Artifact QA Report",
      projectType: program?.projectType ?? workflow?.projectType ?? "school",
      findings: JSON.stringify([
        program ? "Program template exists and includes structured spaces." : "No program template found.",
        workflow ? "Workflow template exists with prompt pack and checklist." : "No workflow template found.",
        "Generated artifacts cite retrieved firm memory keys."
      ]),
      missingItems: JSON.stringify([
        "Confirm any low-confidence memories with the firm BIM manager.",
        "Validate native Revit family expectations outside v1."
      ]),
      riskLevel: program && workflow ? "MEDIUM" : "HIGH",
      memoryKeysUsed: JSON.stringify(memoryKeysUsed),
      status: "DRAFT"
    }
  });
}

export async function createDemoPlanFromWorkflow(firmId: string, memoryKeysUsed: string[]) {
  const firm = await prisma.firm.findUniqueOrThrow({ where: { id: firmId } });
  const workflow = await prisma.workflowTemplate.findFirst({
    where: { firmId },
    orderBy: { createdAt: "desc" }
  });
  const projectType = workflow?.projectType ?? projectTypeFromFirm(firm.projectTypes);

  return prisma.demoPlan.create({
    data: {
      firmId,
      title: `${firm.name} ${projectType} Pilot Training Demo`,
      projectType,
      agenda: JSON.stringify([
        "Introduce firm onboarding goals",
        "Show uploaded RFP and standards",
        "Generate program template",
        "Review Snaptrude workflow prompt pack",
        "Walk through QA findings",
        "Define pilot success metrics"
      ]),
      successCriteria: JSON.stringify([
        "Pilot team understands RFP-to-program workflow",
        "Generated outputs reflect firm standards",
        "Customer success has a repeatable demo script"
      ]),
      memoryKeysUsed: JSON.stringify(memoryKeysUsed),
      status: "DRAFT"
    }
  });
}

export async function refreshPilotMetrics(firmId: string) {
  const [documents, memories, programs, workflows, demos, reports] = await Promise.all([
    prisma.uploadedDocument.count({ where: { firmId } }),
    prisma.firmMemory.count({ where: { firmId } }),
    prisma.programTemplate.count({ where: { firmId } }),
    prisma.workflowTemplate.count({ where: { firmId } }),
    prisma.demoPlan.count({ where: { firmId } }),
    prisma.qAReport.count({ where: { firmId } })
  ]);

  const readiness = Math.min(100, documents * 12 + memories * 4 + programs * 10 + workflows * 12 + demos * 8 + reports * 8);
  const hoursSaved = documents * 3 + programs * 5 + workflows * 4 + reports * 2;

  await prisma.pilotMetric.createMany({
    data: [
      { firmId, metricName: "documents_processed", value: documents, unit: "documents", source: "analytics-agent" },
      { firmId, metricName: "structured_memories", value: memories, unit: "memories", source: "analytics-agent" },
      { firmId, metricName: "estimated_hours_saved", value: hoursSaved, unit: "hours", source: "analytics-agent" },
      { firmId, metricName: "workflow_readiness", value: readiness, unit: "percent", source: "analytics-agent" }
    ]
  });

  return { documents, memories, programs, workflows, demos, reports, readiness, hoursSaved };
}

export function parseTemplateJson<T>(value: string, fallback: T[] = []) {
  return parseJsonArray<T>(value, fallback);
}
