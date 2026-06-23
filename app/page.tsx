import { nanoid } from "nanoid";
import { GenieApp } from "@/components/kapruka/genie-app";

// Force dynamic rendering so Vercel generates a fresh hero seed per request
// instead of serving a cached page where everyone sees the same copy variant.
export const dynamic = "force-dynamic";

export default function Home() {
  return <GenieApp initialMountKey={`draft-${nanoid(8)}`} />;
}
