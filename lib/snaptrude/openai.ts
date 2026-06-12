import type { CopilotAgentKey, CopilotOutput } from "@/lib/snaptrude/types";

type OpenAIInput = {
  agent: CopilotAgentKey;
  prompt: string;
  context: unknown;
  retrieval: unknown;
  toolResults: unknown;
};

type ResponsesPayload = {
  output_text?: string;
  output?: Array<{ content?: Array<{ text?: string }> }>;
};

type ChatPayload = {
  choices?: Array<{ message?: { content?: string } }>;
};

function parseOutput(text: string): CopilotOutput | null {
  try {
    const cleaned = text.replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();
    const parsed = JSON.parse(cleaned) as Partial<CopilotOutput>;

    if (!parsed.summary) {
      return null;
    }

    return {
      summary: String(parsed.summary),
      recommendations: Array.isArray(parsed.recommendations)
        ? parsed.recommendations.map(String)
        : [],
      nextActions: Array.isArray(parsed.nextActions) ? parsed.nextActions.map(String) : [],
      risks: Array.isArray(parsed.risks) ? parsed.risks.map(String) : []
    };
  } catch {
    return null;
  }
}

function extractResponsesText(payload: ResponsesPayload) {
  if (payload.output_text) {
    return payload.output_text;
  }

  return (payload.output ?? [])
    .flatMap((item) => item.content ?? [])
    .map((part) => part.text ?? "")
    .join("\n")
    .trim();
}

function buildPrompt(input: OpenAIInput) {
  return [
    "You are an agent in Snaptrude Firm Onboarding Copilot.",
    "The product helps architecture firms adopt Snaptrude faster by converting firm knowledge into workflows, templates, QA, demos, and pilot analytics.",
    "Return only valid JSON with keys: summary, recommendations, nextActions, risks.",
    "Every recommendation must stay beside Snaptrude's BIM product; do not claim to modify Snaptrude private APIs.",
    `Agent: ${input.agent}`,
    `Prompt: ${input.prompt}`,
    `Firm context: ${JSON.stringify(input.context)}`,
    `Retrieved memory: ${JSON.stringify(input.retrieval)}`,
    `Tool results: ${JSON.stringify(input.toolResults)}`
  ].join("\n\n");
}

async function requestOpenAI(path: string, body: unknown) {
  const apiKey = process.env.OPENAI_API_KEY;
  const baseUrl = process.env.OPENAI_BASE_URL || "https://api.openai.com/v1";

  const response = await fetch(`${baseUrl.replace(/\/$/, "")}${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    throw new Error(`OpenAI-compatible request failed with ${response.status}`);
  }

  return response.json();
}

export async function generateCopilotOutput(input: OpenAIInput) {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    return null;
  }

  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
  const prompt = buildPrompt(input);

  try {
    const payload = (await requestOpenAI("/responses", {
      model,
      input: [
        {
          role: "user",
          content: prompt
        }
      ],
      temperature: 0.2,
      max_output_tokens: 900
    })) as ResponsesPayload;
    const parsed = parseOutput(extractResponsesText(payload));

    if (parsed) {
      return parsed;
    }
  } catch {
    // Fall through to Chat Completions for compatible providers without Responses support.
  }

  const chatPayload = (await requestOpenAI("/chat/completions", {
    model,
    messages: [
      {
        role: "system",
        content: "Return only valid JSON with keys: summary, recommendations, nextActions, risks."
      },
      {
        role: "user",
        content: prompt
      }
    ],
    temperature: 0.2,
    max_tokens: 900,
    response_format: { type: "json_object" }
  })) as ChatPayload;

  const parsed = parseOutput(chatPayload.choices?.[0]?.message?.content ?? "");

  if (!parsed) {
    throw new Error("OpenAI-compatible provider returned an unparseable copilot payload");
  }

  return parsed;
}

