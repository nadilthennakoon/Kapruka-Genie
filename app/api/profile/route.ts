import { auth } from "@clerk/nextjs/server";
import {
  getUserProfile,
  isValidProfile,
  upsertUserProfile,
} from "@/lib/profile/supabase-profile-store";
import { logger, newErrorId } from "@/lib/logger";
import type { UserDeliveryProfile } from "@/lib/types/user-profile";

const SCOPE = "api/profile";

export const runtime = "nodejs";

export async function GET() {
  const { userId } = await auth();
  if (!userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const profile = await getUserProfile(userId);
    return Response.json({ profile });
  } catch (error) {
    const errorId = newErrorId();
    logger.error(SCOPE, "GET failed", { errorId, userId, error });
    return Response.json(
      { error: "Failed to load profile.", errorId },
      { status: 500 }
    );
  }
}

export async function PUT(req: Request) {
  const { userId } = await auth();
  if (!userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: Partial<UserDeliveryProfile>;
  try {
    body = (await req.json()) as Partial<UserDeliveryProfile>;
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (!isValidProfile(body)) {
    return Response.json(
      { error: "name, phone, address, and city are required." },
      { status: 400 }
    );
  }

  try {
    const profile = await upsertUserProfile(userId, body);
    return Response.json({ profile });
  } catch (error) {
    const errorId = newErrorId();
    logger.error(SCOPE, "PUT failed", { errorId, userId, error });
    return Response.json(
      { error: "Failed to save profile.", errorId },
      { status: 500 }
    );
  }
}
