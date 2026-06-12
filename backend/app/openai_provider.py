import json
import re
import urllib.error
import urllib.request
from typing import Any

from .config import OPENAI_API_KEY, OPENAI_BASE_URL, OPENAI_MODEL


SYSTEM_PROMPT = """
You are the AI brain for Snaptrude Firm Onboarding Copilot.
You help architecture firms convert RFPs, program notes, firm standards, and BIM workflow
knowledge into Snaptrude-ready onboarding outputs.

Return only valid JSON with these keys:
- summary: string
- recommendations: string[]
- nextActions: string[]
- risks: string[]
- memoryKeysUsed: string[]
""".strip()


def _request_json(url: str, body: dict[str, Any]) -> dict[str, Any]:
  request = urllib.request.Request(
    url,
    data=json.dumps(body).encode(),
    headers={
      "Authorization": f"Bearer {OPENAI_API_KEY}",
      "Content-Type": "application/json",
    },
  )
  with urllib.request.urlopen(request, timeout=30) as response:
    return json.loads(response.read().decode())


def _extract_responses_text(payload: dict[str, Any]) -> str:
  if isinstance(payload.get("output_text"), str):
    return payload["output_text"]

  parts: list[str] = []
  for item in payload.get("output", []):
    for content in item.get("content", []):
      text = content.get("text")
      if isinstance(text, str):
        parts.append(text)
  return "\n".join(parts)


def _extract_chat_text(payload: dict[str, Any]) -> str:
  return payload["choices"][0]["message"]["content"]


def _parse_json_text(text: str) -> dict[str, Any]:
  cleaned = text.strip()
  if cleaned.startswith("```"):
    cleaned = re.sub(r"^```(?:json)?", "", cleaned).strip()
    cleaned = re.sub(r"```$", "", cleaned).strip()

  try:
    return json.loads(cleaned)
  except json.JSONDecodeError:
    start = cleaned.find("{")
    end = cleaned.rfind("}")
    if start >= 0 and end > start:
      return json.loads(cleaned[start:end + 1])
    raise


def _normalize_output(payload: dict[str, Any], fallback_memory_keys: list[str]) -> dict[str, Any]:
  return {
    "summary": str(payload.get("summary", ""))[:1200],
    "recommendations": [str(item) for item in payload.get("recommendations", [])][:6],
    "nextActions": [str(item) for item in payload.get("nextActions", [])][:6],
    "risks": [str(item) for item in payload.get("risks", [])][:6],
    "memoryKeysUsed": [str(item) for item in payload.get("memoryKeysUsed", fallback_memory_keys)] or fallback_memory_keys,
  }


def generate_openai_output(prompt: str, memory_keys: list[str]) -> dict[str, Any] | None:
  if not OPENAI_API_KEY:
    return None

  responses_body = {
    "model": OPENAI_MODEL,
    "input": [
      {"role": "system", "content": SYSTEM_PROMPT},
      {"role": "user", "content": prompt},
    ],
    "temperature": 0.2,
    "max_output_tokens": 900,
  }

  try:
    payload = _request_json(f"{OPENAI_BASE_URL}/responses", responses_body)
    return _normalize_output(_parse_json_text(_extract_responses_text(payload)), memory_keys)
  except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError, KeyError, json.JSONDecodeError):
    pass

  chat_body = {
    "model": OPENAI_MODEL,
    "messages": [
      {"role": "system", "content": SYSTEM_PROMPT},
      {"role": "user", "content": prompt},
    ],
    "temperature": 0.2,
    "max_tokens": 900,
    "response_format": {"type": "json_object"},
  }

  try:
    payload = _request_json(f"{OPENAI_BASE_URL}/chat/completions", chat_body)
    return _normalize_output(_parse_json_text(_extract_chat_text(payload)), memory_keys)
  except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError, KeyError, json.JSONDecodeError):
    return None
