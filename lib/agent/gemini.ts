import type { AgentKey, AgentOutput } from "@/lib/agent/types";

type GeminiInput = {
  agent: AgentKey;
  prompt: string;
  context: unknown;
  toolResults: unknown;
};

function parseJsonText(text: string): AgentOutput | null {
  try {
    const parsed = JSON.parse(text) as Partial<AgentOutput>;

    if (!parsed.summary) {
      return null;
    }

    return {
      summary: String(parsed.summary),
      recommendations: Array.isArray(parsed.recommendations)
        ? parsed.recommendations.map(String)
        : [],
      nextActions: Array.isArray(parsed.nextActions) ? parsed.nextActions.map(String) : [],
      riskFlags: Array.isArray(parsed.riskFlags) ? parsed.riskFlags.map(String) : []
    };
  } catch {
    return null;
  }
}

type GeminiPayload = {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
};

function extractGeminiText(payload: GeminiPayload) {
  const parts = payload?.candidates?.[0]?.content?.parts ?? [];
  return parts.map((part: { text?: string }) => part.text ?? "").join("\n").trim();
}

export async function generateWithGemini(input: GeminiInput) {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;

  if (!apiKey) {
    return null;
  }

  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash";
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              {
                text: [
                  "You are the selected agent inside LocalBite Agents, an agentic AI stack for restaurants running local creator campaigns.",
                  "Return only valid JSON with keys: summary, recommendations, nextActions, riskFlags.",
                  "Recommendations and nextActions must be arrays of short strings.",
                  "Never claim that invites, schedule changes, or payouts were executed unless an approval record says so.",
                  `Selected agent: ${input.agent}`,
                  `Restaurant and workspace context: ${JSON.stringify(input.context)}`,
                  `Available local tool results: ${JSON.stringify(input.toolResults)}`,
                  `Restaurant user request: ${input.prompt}`
                ].join("\n\n")
              }
            ]
          }
        ],
        generationConfig: {
          temperature: 0.35,
          responseMimeType: "application/json"
        }
      })
    }
  );

  if (!response.ok) {
    throw new Error(`Gemini request failed with ${response.status}`);
  }

  const payload = await response.json();
  const text = extractGeminiText(payload);
  const parsed = parseJsonText(text);

  if (!parsed) {
    throw new Error("Gemini returned an unparseable agent payload");
  }

  return parsed;
}
