import { getSessionStore } from "@/lib/session";
import type { ShoppingState } from "@/lib/types/shopping";
import { cookies } from "next/headers";
import { nanoid } from "nanoid";

const SESSION_COOKIE = "kapruka_session_id";

export async function GET() {
  const cookieStore = await cookies();
  let sessionId = cookieStore.get(SESSION_COOKIE)?.value;
  if (!sessionId) {
    sessionId = nanoid();
    cookieStore.set(SESSION_COOKIE, sessionId, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24,
    });
  }
  const state = await getSessionStore().get(sessionId);
  return Response.json({ sessionId, state });
}

export async function POST(req: Request) {
  const cookieStore = await cookies();
  let sessionId = cookieStore.get(SESSION_COOKIE)?.value;
  if (!sessionId) {
    sessionId = nanoid();
    cookieStore.set(SESSION_COOKIE, sessionId, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24,
    });
  }
  const body = (await req.json()) as Partial<ShoppingState>;
  await getSessionStore().save(sessionId, body);
  return Response.json({ sessionId, ok: true });
}
