import { cookies } from "next/headers";
import { nanoid } from "nanoid";
import { getSessionStore } from "@/lib/session";
import { SESSION_TTL_SECONDS } from "@/lib/session/session-store";
import { logger, newErrorId } from "@/lib/logger";
import type { ShoppingState } from "@/lib/types/shopping";

const SCOPE = "api/session";

/**
 * Session persistence endpoint (Phase 8 + session persistence).
 *
 * Reads/writes the per-session `ShoppingState` via the `SessionStore`
 * abstraction (`getSessionStore()` → Vercel KV when configured, in-memory
 * otherwise). The session id is reconciled across three places:
 *
 *   1. The client Zustand store's persisted `sessionId` (sent as `?sessionId=`
 *      on GET or in the POST body) — this is the SAME id `/api/chat` keys its
 *      `onFinish` save on, so reads here see writes from the chat route.
 *   2. An HTTP-only `kapruka_session_id` cookie, so the server can still
 *      identify the session if the client doesn't supply one.
 *   3. A freshly generated id as a last resort.
 *
 * The resolved id is always written back to the cookie and returned to the
 * client so the two stay in sync.
 */

const SESSION_COOKIE = "kapruka_session_id";

interface SessionPostBody {
  sessionId?: string;
  state?: Partial<ShoppingState>;
}

async function resolveSessionId(preferred?: string | null): Promise<string> {
  const cookieStore = await cookies();
  const sessionId =
    preferred?.trim() || cookieStore.get(SESSION_COOKIE)?.value || nanoid();

  cookieStore.set(SESSION_COOKIE, sessionId, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });

  return sessionId;
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const sessionId = await resolveSessionId(url.searchParams.get("sessionId"));
    const state = await getSessionStore().get(sessionId);
    return Response.json({ sessionId, state });
  } catch (error) {
    const errorId = newErrorId();
    logger.error(SCOPE, "Failed to load session", { errorId, error });
    return Response.json(
      { error: "Failed to load session.", errorId },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  let body: SessionPostBody = {};
  try {
    body = (await req.json()) as SessionPostBody;
  } catch {
    // Empty / invalid body — fall back to cookie-based session resolution.
  }

  try {
    const sessionId = await resolveSessionId(body.sessionId);

    if (body.state) {
      await getSessionStore().save(sessionId, body.state);
    }

    return Response.json({ sessionId, ok: true });
  } catch (error) {
    const errorId = newErrorId();
    logger.error(SCOPE, "Failed to save session", {
      errorId,
      hasState: Boolean(body.state),
      error,
    });
    return Response.json(
      { ok: false, error: "Failed to save session.", errorId },
      { status: 500 }
    );
  }
}
