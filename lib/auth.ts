import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";

export const SESSION_COOKIE = "localbite_session";
const SESSION_TTL_SECONDS = 60 * 60 * 8;

function getSecret() {
  return process.env.AUTH_SECRET || "localbite-dev-secret-change-me";
}

function signPayload(payload: string) {
  return createHmac("sha256", getSecret()).update(payload).digest("base64url");
}

function safeCompare(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function createSessionToken(restaurantId: string) {
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = `${restaurantId}.${expiresAt}`;
  return `${payload}.${signPayload(payload)}`;
}

export function verifySessionToken(token: string | undefined) {
  if (!token) {
    return null;
  }

  const parts = token.split(".");
  if (parts.length !== 3) {
    return null;
  }

  const [restaurantId, expiresText, signature] = parts;
  const payload = `${restaurantId}.${expiresText}`;
  const expected = signPayload(payload);
  const expiresAt = Number(expiresText);

  if (!Number.isFinite(expiresAt) || expiresAt < Math.floor(Date.now() / 1000)) {
    return null;
  }

  if (!safeCompare(signature, expected)) {
    return null;
  }

  return restaurantId;
}

export async function getCurrentRestaurant() {
  const cookieStore = await cookies();
  const restaurantId = verifySessionToken(cookieStore.get(SESSION_COOKIE)?.value);

  if (!restaurantId) {
    return null;
  }

  return prisma.restaurant.findUnique({
    where: { id: restaurantId },
    include: { locations: true }
  });
}

export async function requireRestaurant() {
  const restaurant = await getCurrentRestaurant();

  if (!restaurant) {
    throw new Error("UNAUTHENTICATED");
  }

  return restaurant;
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS
  };
}
