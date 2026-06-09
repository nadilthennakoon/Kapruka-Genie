import { upsertUserProfile } from "@/lib/profile/supabase-profile-store";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { logger } from "@/lib/logger";
import type { UserDeliveryProfile } from "@/lib/types/user-profile";

const SCOPE = "save-from-order";

export function isSelfPurchaseOrder(
  recipientName: string,
  senderName?: string
): boolean {
  if (!senderName || senderName.trim().length === 0) {
    return true;
  }
  return (
    senderName.trim().toLowerCase() === recipientName.trim().toLowerCase()
  );
}

/**
 * Persist delivery profile after a successful self-purchase order.
 * Failures are logged but never block the order response.
 */
export async function trySaveProfileFromOrder(
  userId: string,
  profile: UserDeliveryProfile,
  options: { senderName?: string } = {}
): Promise<void> {
  if (!getSupabaseAdmin()) {
    return;
  }

  if (!isSelfPurchaseOrder(profile.name, options.senderName)) {
    return;
  }

  try {
    await upsertUserProfile(userId, profile);
    logger.info(SCOPE, "Saved user delivery profile", { userId });
  } catch (error) {
    logger.error(SCOPE, "Failed to save user delivery profile", {
      userId,
      error,
    });
  }
}
