import { buildDemoOutput } from "@/lib/snaptrude/demo";
import { generateCopilotOutput } from "@/lib/snaptrude/openai";
import {
  buildFirmContext,
  createDemoPlanFromWorkflow,
  createProgramTemplateFromMemory,
  createQAReportFromArtifacts,
  createWorkflowTemplateFromMemory,
  extractAndWriteMemories,
  refreshPilotMetrics,
  retrieveForAgent
} from "@/lib/snaptrude/tools";
import type {
  AgentArtifactType,
  AgentHandoff,
  CopilotAgentKey,
  CopilotOutput,
  RetrievalTask
} from "@/lib/snaptrude/types";
import { prisma } from "@/lib/prisma";

type ToolTrace = {
  name: string;
  input: unknown;
  output: unknown;
  status: string;
};

const taskByAgent: Record<CopilotAgentKey, RetrievalTask> = {
  intake: "intake",
  program: "program_generation",
  workflow: "workflow_generation",
  qa: "qa",
  demo: "demo_generation",
  analytics: "analytics"
};

async function runTool<T>(
  traces: ToolTrace[],
  name: string,
  input: unknown,
  work: () => Promise<T>
) {
  try {
    const output = await work();
    traces.push({ name, input, output, status: "COMPLETED" });
    return output;
  } catch (error) {
    traces.push({
      name,
      input,
      output: error instanceof Error ? error.message : "Unknown tool failure",
      status: "FAILED"
    });
    throw error;
  }
}

function buildHandoff(input: {
  firmId: string;
  sourceDocumentIds: string[];
  memoryKeysUsed: string[];
  artifactsCreated: Array<{ type: AgentArtifactType; id: string }>;
  openQuestions?: string[];
  risks?: string[];
}): AgentHandoff {
  return {
    firmId: input.firmId,
    sourceDocumentIds: input.sourceDocumentIds,
    memoryKeysUsed: input.memoryKeysUsed,
    artifactsCreated: input.artifactsCreated,
    openQuestions: input.openQuestions ?? [],
    risks: input.risks ?? []
  };
}

export async function runCopilotAgent(input: {
  firmId: string;
  agent: CopilotAgentKey;
  prompt: string;
  sourceDocumentIds?: string[];
  projectType?: string;
}) {
  const traces: ToolTrace[] = [];
  const context = await buildFirmContext(input.firmId);
  const retrieval = await runTool(
    traces,
    "retrieveMemory",
    { task: taskByAgent[input.agent], projectType: input.projectType, query: input.prompt },
    () => retrieveForAgent(input.firmId, taskByAgent[input.agent], input.prompt, input.projectType)
  );
  const memoryKeysUsed = retrieval.memoryKeysUsed;
  const sourceDocumentIds =
    input.sourceDocumentIds?.length
      ? input.sourceDocumentIds
      : retrieval.sourceChunks.map((chunk) => chunk.uploadedDocumentId);
  const artifactsCreated: AgentHandoff["artifactsCreated"] = [];
  const toolResults: Record<string, unknown> = { retrieval };
  const openQuestions: string[] = [];
  const risks: string[] = [];

  if (input.agent === "intake") {
    const memories = await runTool(
      traces,
      "extractAndWriteMemories",
      { sourceDocumentIds: input.sourceDocumentIds },
      () => extractAndWriteMemories(input.firmId, input.sourceDocumentIds)
    );
    toolResults.memoriesCreated = memories;
    openQuestions.push("Confirm low-confidence memories with the firm BIM manager.");
    risks.push("Uploaded binary files are only useful in v1 when readable text or metadata is available.");
  }

  if (input.agent === "program") {
    const program = await runTool(traces, "createProgramTemplate", { memoryKeysUsed }, () =>
      createProgramTemplateFromMemory(input.firmId, memoryKeysUsed)
    );
    artifactsCreated.push({ type: "program_template", id: program.id });
    toolResults.programTemplate = program;
    openQuestions.push("Confirm final room quantities and area targets before firm-ready approval.");
  }

  if (input.agent === "workflow") {
    const workflow = await runTool(traces, "createWorkflowTemplate", { memoryKeysUsed }, () =>
      createWorkflowTemplateFromMemory(input.firmId, memoryKeysUsed)
    );
    artifactsCreated.push({ type: "workflow_template", id: workflow.id });
    toolResults.workflowTemplate = workflow;
    risks.push("This prepares Snaptrude workflow assets but does not call private Snaptrude APIs.");
  }

  if (input.agent === "qa") {
    const report = await runTool(traces, "createQAReport", { memoryKeysUsed }, () =>
      createQAReportFromArtifacts(input.firmId, memoryKeysUsed)
    );
    artifactsCreated.push({ type: "qa_report", id: report.id });
    toolResults.qaReport = report;
    openQuestions.push("Resolve any missing items before marking outputs firm-ready.");
  }

  if (input.agent === "demo") {
    const demo = await runTool(traces, "createDemoPlan", { memoryKeysUsed }, () =>
      createDemoPlanFromWorkflow(input.firmId, memoryKeysUsed)
    );
    artifactsCreated.push({ type: "demo_plan", id: demo.id });
    toolResults.demoPlan = demo;
  }

  if (input.agent === "analytics") {
    const metrics = await runTool(traces, "refreshPilotMetrics", {}, () =>
      refreshPilotMetrics(input.firmId)
    );
    artifactsCreated.push({ type: "pilot_report", id: `metrics-${Date.now()}` });
    toolResults.pilotReport = metrics;
    risks.push("Time-saved values are estimates until connected to actual Snaptrude usage telemetry.");
  }

  const handoff = buildHandoff({
    firmId: input.firmId,
    sourceDocumentIds: Array.from(new Set(sourceDocumentIds)),
    memoryKeysUsed,
    artifactsCreated,
    openQuestions,
    risks
  });

  let mode = "demo";
  let output: CopilotOutput = buildDemoOutput(input.agent, memoryKeysUsed, artifactsCreated.length);

  try {
    const openAIOutput = await generateCopilotOutput({
      agent: input.agent,
      prompt: input.prompt,
      context,
      retrieval,
      toolResults
    });

    if (openAIOutput) {
      mode = "openai";
      output = openAIOutput;
    }
  } catch (error) {
    mode = "demo-fallback";
    output.risks = [
      ...output.risks,
      error instanceof Error ? `OpenAI fallback: ${error.message}` : "OpenAI fallback: unknown error"
    ];
  }

  const agentRun = await prisma.agentRun.create({
    data: {
      firmId: input.firmId,
      agent: input.agent,
      provider: "openai",
      mode,
      prompt: input.prompt,
      contextSnapshot: JSON.stringify(context),
      retrievedMemory: JSON.stringify(retrieval),
      output: JSON.stringify(output),
      handoff: JSON.stringify(handoff),
      status: "COMPLETED"
    }
  });

  await prisma.toolCall.createMany({
    data: traces.map((trace) => ({
      agentRunId: agentRun.id,
      name: trace.name,
      input: JSON.stringify(trace.input),
      output: JSON.stringify(trace.output),
      status: trace.status
    }))
  });

  return {
    agentRunId: agentRun.id,
    provider: "openai",
    mode,
    output,
    handoff,
    toolCalls: traces
  };
}

export async function runFullPipeline(firmId: string, prompt: string) {
  const sequence: CopilotAgentKey[] = ["intake", "program", "workflow", "qa", "demo", "analytics"];
  const results = [];

  for (const agent of sequence) {
    results.push(
      await runCopilotAgent({
        firmId,
        agent,
        prompt: `${prompt}\n\nPipeline step: ${agent}.`
      })
    );
  }

  return results;
}
