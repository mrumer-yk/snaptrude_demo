import { cookies } from "next/headers";

const BACKEND_URL = process.env.PYTHON_BACKEND_URL ?? "http://127.0.0.1:8000";

async function cookieHeader() {
  const cookieStore = await cookies();
  return cookieStore.toString();
}

async function backendFetch(path: string) {
  return fetch(`${BACKEND_URL}${path}`, {
    cache: "no-store",
    headers: {
      Cookie: await cookieHeader()
    }
  });
}

export async function getSessionFirm() {
  try {
    const response = await backendFetch("/api/session");
    if (!response.ok) {
      return null;
    }
    const payload = await response.json();
    return payload.firm ?? null;
  } catch {
    return null;
  }
}

export async function getDashboardData(firmId: string) {
  const response = await backendFetch(`/api/firms/${firmId}/dashboard`);
  if (!response.ok) {
    throw new Error("Python backend dashboard request failed.");
  }
  return response.json();
}

