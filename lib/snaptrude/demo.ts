import type { CopilotAgentKey, CopilotOutput } from "@/lib/snaptrude/types";

export function buildDemoOutput(
  agent: CopilotAgentKey,
  memoryKeysUsed: string[],
  artifactCount: number
): CopilotOutput {
  const memoryNote = memoryKeysUsed.length
    ? `Used firm memory: ${memoryKeysUsed.slice(0, 4).join(", ")}.`
    : "No firm memory was available yet.";

  const outputs: Record<CopilotAgentKey, CopilotOutput> = {
    intake: {
      summary: `Extracted firm standards and wrote structured onboarding memory. ${memoryNote}`,
      recommendations: [
        "Review extracted memories before marking them firm-ready.",
        "Upload at least one RFP, one program spreadsheet, and one standards document for a richer onboarding profile."
      ],
      nextActions: ["Run Program Agent after intake.", "Confirm low-confidence memories with the BIM manager."],
      risks: ["Native Revit parsing is not included in v1; use uploaded notes or mock metadata."]
    },
    program: {
      summary: `Created a draft program template grounded in retrieved memory. ${memoryNote}`,
      recommendations: [
        "Validate room quantities and target areas against the original RFP.",
        "Keep department naming consistent before exporting the template to a Snaptrude workflow."
      ],
      nextActions: ["Run Workflow Agent.", "Run QA Agent before marking the template firm-ready."],
      risks: ["Ambiguous RFP requirements need human confirmation."]
    },
    workflow: {
      summary: `Created a Snaptrude-ready workflow template with prompt pack and checklist. ${memoryNote}`,
      recommendations: [
        "Use this workflow as the sales/customer-success pilot script.",
        "Tie every generated stage back to source documents or firm memory."
      ],
      nextActions: ["Run QA Agent.", "Generate a training demo for the pilot team."],
      risks: ["This does not call Snaptrude private APIs; it prepares workflow assets for adoption."]
    },
    qa: {
      summary: `Generated a QA report for drafts against firm memory and source documents. ${memoryNote}`,
      recommendations: [
        "Resolve missing requirements before using artifacts with a client.",
        "Treat medium/high risk findings as onboarding follow-up items."
      ],
      nextActions: ["Review missing items.", "Update program or workflow drafts as needed."],
      risks: ["QA is advisory and should be reviewed by a domain expert."]
    },
    demo: {
      summary: `Generated a firm-specific training demo plan. ${memoryNote}`,
      recommendations: [
        "Use one project type per demo to keep the pilot focused.",
        "End the demo with a measurable pilot success criterion."
      ],
      nextActions: ["Schedule the pilot walkthrough.", "Capture participant feedback as new memory."],
      risks: ["Training plans assume Snaptrude access and basic team familiarity."]
    },
    analytics: {
      summary: `Created a pilot readiness summary from ${artifactCount} onboarding artifacts. ${memoryNote}`,
      recommendations: [
        "Report time saved and workflow readiness to customer success weekly.",
        "Track which generated templates become firm-ready."
      ],
      nextActions: ["Review pilot metrics.", "Run the full pipeline after new uploads."],
      risks: ["Time-saved metrics are estimated until connected to actual usage data."]
    }
  };

  return outputs[agent];
}
