import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRestaurant } from "@/lib/auth";
import { readMemory, writeMemory } from "@/lib/agent/tools";

const schema = z.object({
  type: z.string().default("preference"),
  key: z.string().min(2),
  value: z.string().min(3),
  confidence: z.coerce.number().min(0).max(1).default(0.8),
  source: z.string().default("manual")
});

export async function GET() {
  try {
    const restaurant = await requireRestaurant();
    const memories = await readMemory(restaurant.id, {});
    return NextResponse.json({ memories });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load memory.";
    return NextResponse.json({ error: message }, { status: message === "UNAUTHENTICATED" ? 401 : 400 });
  }
}

export async function POST(request: Request) {
  try {
    const restaurant = await requireRestaurant();
    const body = schema.parse(await request.json());
    const memory = await writeMemory(restaurant.id, body);
    return NextResponse.json({ memory }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to write memory.";
    return NextResponse.json({ error: message }, { status: message === "UNAUTHENTICATED" ? 401 : 400 });
  }
}
