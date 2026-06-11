import { getSupabaseAdmin } from "@/lib/supabase/server";
import { logger } from "@/lib/logger";
import type {
  UserDeliveryProfile,
  UserProfileRow,
} from "@/lib/types/user-profile";

const SCOPE = "profile-store";

function requireClient() {
  const client = getSupabaseAdmin();
  if (!client) {
    throw new Error("Supabase is not configured.");
  }
  return client;
}

export async function getUserProfile(
  userId: string
): Promise<UserDeliveryProfile | null> {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return null;
  }
  const { data, error } = await supabase
    .from("user_profiles")
    .select("name, phone, address, city")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    logger.error(SCOPE, "get failed", { userId, error });
    throw error;
  }

  if (!data) {
    return null;
  }

  return data as UserDeliveryProfile;
}

export async function upsertUserProfile(
  userId: string,
  profile: UserDeliveryProfile
): Promise<UserProfileRow> {
  const supabase = requireClient();
  const { data, error } = await supabase
    .from("user_profiles")
    .upsert(
      {
        user_id: userId,
        name: profile.name.trim(),
        phone: profile.phone.trim(),
        address: profile.address.trim(),
        city: profile.city.trim(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" }
    )
    .select("*")
    .single();

  if (error) {
    logger.error(SCOPE, "upsert failed", { userId, error });
    throw error;
  }

  return data as UserProfileRow;
}

export function isValidProfile(
  profile: Partial<UserDeliveryProfile>
): profile is UserDeliveryProfile {
  return (
    typeof profile.name === "string" &&
    profile.name.trim().length > 0 &&
    typeof profile.phone === "string" &&
    profile.phone.trim().length > 0 &&
    typeof profile.address === "string" &&
    profile.address.trim().length > 0 &&
    typeof profile.city === "string" &&
    profile.city.trim().length > 0
  );
}
