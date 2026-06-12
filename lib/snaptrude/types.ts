export const copilotAgents = [
  {
    key: "intake",
    name: "Intake Agent",
    role: "Extracts firm standards, project requirements, terminology, and reusable memory."
  },
  {
    key: "program",
    name: "Program Agent",
    role: "Converts RFP and Excel/program inputs into reusable Snaptrude-ready program templates."
  },
  {
    key: "workflow",
    name: "Workflow Agent",
    role: "Creates prompt packs, workflow stages, and onboarding checklists for Snaptrude workflows."
  },
  {
    key: "qa",
    name: "QA Agent",
    role: "Checks templates and workflows against source requirements and firm standards."
  },
  {
    key: "demo",
    name: "Demo Agent",
    role: "Generates project-type-specific training demos for pilot teams."
  },
  {
    key: "analytics",
    name: "Analytics Agent",
    role: "Summarizes pilot progress, adoption readiness, and time-saved signals."
  }
] as const;

export type CopilotAgentKey = (typeof copilotAgents)[number]["key"];

export type RetrievalTask =
  | "intake"
  | "program_generation"
  | "workflow_generation"
  | "qa"
  | "demo_generation"
  | "analytics";

export type AgentArtifactType =
  | "program_template"
  | "workflow_template"
  | "demo_plan"
  | "qa_report"
  | "pilot_report";

export type AgentHandoff = {
  firmId: string;
  sourceDocumentIds: string[];
  memoryKeysUsed: string[];
  artifactsCreated: Array<{
    type: AgentArtifactType;
    id: string;
  }>;
  openQuestions: string[];
  risks: string[];
};

export type CopilotOutput = {
  summary: string;
  recommendations: string[];
  nextActions: string[];
  risks: string[];
};
