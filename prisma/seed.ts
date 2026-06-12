import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../lib/password";

const prisma = new PrismaClient();

const rfpText = `
ArcWorks is piloting Snaptrude for a 72,000 SF high school concept study in Austin.
The RFP requires classrooms, science labs, administration, media center, cafeteria, gymnasium,
student commons, special education rooms, secure vestibule, outdoor learning court, and service access.
The district expects a first concept package in 10 business days with area summary, adjacency diagram,
massing options, sun exposure notes, and a Revit-ready export path.
Classrooms should average 850 SF. Science labs should average 1,200 SF and sit near prep/storage.
Administration must be near the secure entry. Student commons should connect media center, cafeteria,
and outdoor learning. Gym should have after-hours access without opening the full school.
`;

const standardsText = `
ArcWorks room naming uses title case and avoids abbreviations in client-facing outputs.
Departments are grouped as Learning, Administration, Community, Athletics, Support, and Outdoor.
Area tables should show net area, quantity, department, target area, and notes.
Preferred presentation style is clean white sheets with muted blue accents, one key diagram per sheet,
and clear source notes for any code or RFP-driven assumption.
Revit exports should preserve room names, department parameters, levels, floor objects, wall types,
and furniture placeholders where available.
`;

const excelText = `
Department,Space,Quantity,Target Area SF,Notes
Learning,General Classroom,24,850,Cluster by grade level
Learning,Science Lab,6,1200,Near prep storage
Learning,Small Group Room,8,250,Near classrooms
Administration,Reception,1,450,Near secure vestibule
Administration,Principal Office,1,180,Near reception
Community,Media Center,1,4200,Connect to student commons
Community,Cafeteria,1,6200,Connect kitchen and commons
Athletics,Gymnasium,1,9600,After-hours access
Support,Kitchen,1,1800,Service access required
Outdoor,Outdoor Learning Court,1,5000,Connect commons and classrooms
`;

function metadata(type: string, tags: string[]) {
  return JSON.stringify({ parser: "seed", type, tags });
}

async function createDocument(firmId: string, type: string, filename: string, text: string, tags: string[]) {
  const document = await prisma.uploadedDocument.create({
    data: {
      firmId,
      type,
      filename,
      extractedText: text.trim(),
      parsedMetadata: metadata(type, tags)
    }
  });

  const paragraphs = text
    .split(/\n+/)
    .map((part) => part.trim())
    .filter(Boolean);

  await prisma.documentChunk.createMany({
    data: paragraphs.map((paragraph, index) => ({
      firmId,
      uploadedDocumentId: document.id,
      category: type,
      text: paragraph,
      tags: JSON.stringify([...tags, `chunk_${index + 1}`])
    }))
  });

  return document;
}

async function main() {
  await prisma.toolCall.deleteMany();
  await prisma.agentRun.deleteMany();
  await prisma.pilotMetric.deleteMany();
  await prisma.qAReport.deleteMany();
  await prisma.demoPlan.deleteMany();
  await prisma.workflowTemplate.deleteMany();
  await prisma.programTemplate.deleteMany();
  await prisma.firmMemory.deleteMany();
  await prisma.documentChunk.deleteMany();
  await prisma.uploadedDocument.deleteMany();
  await prisma.firm.deleteMany();

  const firm = await prisma.firm.create({
    data: {
      name: "ArcWorks Studio",
      slug: "arcworks-studio",
      email: "pilot@snaptrude.test",
      passwordHash: hashPassword("demo123", "snaptrude-demo-salt"),
      size: "85-person architecture firm",
      region: "Texas and Southeast US",
      projectTypes: "education, healthcare, workplace, mixed-use, renovation",
      currentTools: "Revit, Rhino, Excel, PowerPoint, Bluebeam",
      pilotGoals:
        "Reduce RFP-to-concept time, standardize school programming, and prove Snaptrude workflows to a 10-person pilot team.",
      targetWorkflows:
        "RFP-to-program, site study, adjacency planning, massing options, presentation, Revit export handoff",
      onboardingStage: "PILOT_READY"
    }
  });

  const rfp = await createDocument(firm.id, "rfp", "Austin High School RFP.txt", rfpText, [
    "education",
    "rfp",
    "program"
  ]);
  const standards = await createDocument(firm.id, "standard", "ArcWorks Design Standards.txt", standardsText, [
    "standards",
    "presentation",
    "revit"
  ]);
  const excel = await createDocument(firm.id, "excel_program", "High School Program.csv", excelText, [
    "excel",
    "education",
    "area_rule"
  ]);

  await prisma.firmMemory.createMany({
    data: [
      {
        firmId: firm.id,
        category: "room_naming",
        key: "client_room_names",
        value: "Use title case and avoid abbreviations in client-facing room names.",
        confidence: 0.92,
        sourceDocumentId: standards.id,
        evidenceText: "ArcWorks room naming uses title case and avoids abbreviations in client-facing outputs.",
        tags: JSON.stringify(["standards", "presentation"])
      },
      {
        firmId: firm.id,
        category: "department_standard",
        key: "education_department_groups",
        value: "Group school programs as Learning, Administration, Community, Athletics, Support, and Outdoor.",
        confidence: 0.9,
        sourceDocumentId: standards.id,
        evidenceText: "Departments are grouped as Learning, Administration, Community, Athletics, Support, and Outdoor.",
        tags: JSON.stringify(["education", "program"])
      },
      {
        firmId: firm.id,
        category: "area_rule",
        key: "classroom_average_area",
        value: "General classrooms should average 850 SF.",
        confidence: 0.88,
        sourceDocumentId: rfp.id,
        evidenceText: "Classrooms should average 850 SF.",
        tags: JSON.stringify(["education", "area"])
      },
      {
        firmId: firm.id,
        category: "adjacency_rule",
        key: "secure_entry_admin",
        value: "Administration should sit near the secure vestibule and reception.",
        confidence: 0.86,
        sourceDocumentId: rfp.id,
        evidenceText: "Administration must be near the secure entry.",
        tags: JSON.stringify(["education", "adjacency"])
      },
      {
        firmId: firm.id,
        category: "presentation_style",
        key: "clean_blue_sheet_style",
        value: "Use clean white presentation sheets with muted blue accents and one key diagram per sheet.",
        confidence: 0.9,
        sourceDocumentId: standards.id,
        evidenceText: "Preferred presentation style is clean white sheets with muted blue accents.",
        tags: JSON.stringify(["presentation"])
      },
      {
        firmId: firm.id,
        category: "revit_export_preference",
        key: "preserve_revit_parameters",
        value: "Revit export handoff should preserve room names, department parameters, levels, floors, wall types, and furniture placeholders.",
        confidence: 0.88,
        sourceDocumentId: standards.id,
        evidenceText: "Revit exports should preserve room names, department parameters, levels, floor objects, wall types, and furniture placeholders.",
        tags: JSON.stringify(["revit", "handoff"])
      },
      {
        firmId: firm.id,
        category: "pilot_goal",
        key: "ten_day_concept_package",
        value: "Pilot success means producing a first concept package within 10 business days.",
        confidence: 0.82,
        sourceDocumentId: rfp.id,
        evidenceText: "The district expects a first concept package in 10 business days.",
        tags: JSON.stringify(["pilot", "success"])
      }
    ]
  });

  const memoryKeys = JSON.stringify([
    "client_room_names",
    "education_department_groups",
    "classroom_average_area",
    "secure_entry_admin"
  ]);

  const program = await prisma.programTemplate.create({
    data: {
      firmId: firm.id,
      title: "High School Pilot Program Template",
      projectType: "school",
      departments: JSON.stringify(["Learning", "Administration", "Community", "Athletics", "Support", "Outdoor"]),
      spaces: JSON.stringify([
        { department: "Learning", name: "General Classroom", quantity: 24, targetArea: 850 },
        { department: "Learning", name: "Science Lab", quantity: 6, targetArea: 1200 },
        { department: "Community", name: "Media Center", quantity: 1, targetArea: 4200 },
        { department: "Athletics", name: "Gymnasium", quantity: 1, targetArea: 9600 }
      ]),
      memoryKeysUsed: memoryKeys,
      status: "DRAFT"
    }
  });

  const workflow = await prisma.workflowTemplate.create({
    data: {
      firmId: firm.id,
      title: "Education RFP-to-Concept Workflow",
      projectType: "school",
      stages: JSON.stringify([
        "Upload RFP and program CSV",
        "Generate program table",
        "Create adjacency graph",
        "Explore massing options",
        "Prepare concept sheets",
        "Validate Revit export handoff"
      ]),
      promptPack: JSON.stringify([
        "Create a school program using ArcWorks department naming.",
        "Generate adjacency options that place admin near secure entry and commons near media/cafeteria.",
        "Create massing options that preserve after-hours gym access."
      ]),
      checklist: JSON.stringify([
        "RFP spaces mapped",
        "Area targets checked",
        "Adjacency assumptions cited",
        "Presentation style applied",
        "Revit handoff notes included"
      ]),
      memoryKeysUsed: memoryKeys,
      status: "DRAFT"
    }
  });

  await prisma.qAReport.create({
    data: {
      firmId: firm.id,
      title: "High School Pilot QA Report",
      projectType: "school",
      findings: JSON.stringify([
        "Program template includes required core departments.",
        "Classroom and lab area targets align with uploaded RFP.",
        "Workflow cites secure entry and after-hours gym access requirements."
      ]),
      missingItems: JSON.stringify(["Confirm special education room quantities before firm-ready approval."]),
      riskLevel: "MEDIUM",
      memoryKeysUsed: JSON.stringify(["classroom_average_area", "secure_entry_admin", "preserve_revit_parameters"]),
      status: "DRAFT"
    }
  });

  await prisma.demoPlan.create({
    data: {
      firmId: firm.id,
      title: "ArcWorks School Pilot Training Demo",
      projectType: "school",
      agenda: JSON.stringify([
        "Open with RFP upload and document extraction.",
        "Generate program table from CSV.",
        "Review adjacency graph with firm standards.",
        "Create two massing options.",
        "Assemble concept sheets and export handoff checklist."
      ]),
      successCriteria: JSON.stringify([
        "Pilot team can reproduce workflow in under 45 minutes.",
        "Generated program uses ArcWorks naming standards.",
        "QA report catches at least one missing RFP requirement."
      ]),
      memoryKeysUsed: JSON.stringify(["client_room_names", "clean_blue_sheet_style", "ten_day_concept_package"]),
      status: "DRAFT"
    }
  });

  await prisma.pilotMetric.createMany({
    data: [
      { firmId: firm.id, metricName: "documents_processed", value: 3, unit: "documents", source: "seed" },
      { firmId: firm.id, metricName: "structured_memories", value: 7, unit: "memories", source: "seed" },
      { firmId: firm.id, metricName: "estimated_hours_saved", value: 18, unit: "hours", source: "seed" },
      { firmId: firm.id, metricName: "pilot_users_ready", value: 10, unit: "users", source: "seed" },
      { firmId: firm.id, metricName: "workflow_readiness", value: 82, unit: "percent", source: "seed" }
    ]
  });

  const agentRun = await prisma.agentRun.create({
    data: {
      firmId: firm.id,
      agent: "workflow",
      provider: "openai",
      mode: "demo",
      prompt: "Create a Snaptrude-ready education workflow for ArcWorks.",
      contextSnapshot: JSON.stringify({ firm: firm.name, documents: [rfp.filename, standards.filename, excel.filename] }),
      retrievedMemory: JSON.stringify({ memoryKeysUsed: JSON.parse(memoryKeys) }),
      output: JSON.stringify({
        summary: "Created an education RFP-to-concept workflow grounded in ArcWorks standards.",
        recommendations: ["Run QA before marking the workflow firm-ready.", "Use the school pilot demo with the 10-person pilot team."],
        nextActions: ["Review draft workflow.", "Confirm special education quantities."],
        risks: ["Special education room quantities need human confirmation."]
      }),
      handoff: JSON.stringify({
        firmId: firm.id,
        sourceDocumentIds: [rfp.id, standards.id, excel.id],
        memoryKeysUsed: JSON.parse(memoryKeys),
        artifactsCreated: [{ type: "workflow_template", id: workflow.id }],
        openQuestions: ["Confirm special education room quantities."],
        risks: ["Some RFP requirements need owner confirmation."]
      })
    }
  });

  await prisma.toolCall.create({
    data: {
      agentRunId: agentRun.id,
      name: "retrieveMemory",
      input: JSON.stringify({ task: "workflow_generation", projectType: "school" }),
      output: JSON.stringify({ memoryKeysUsed: JSON.parse(memoryKeys) }),
      status: "COMPLETED"
    }
  });

  console.log("Seeded Snaptrude Firm Onboarding Copilot workspace.");
  console.log("Login: pilot@snaptrude.test / demo123");
  console.log(`Seeded source program: ${program.title}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
