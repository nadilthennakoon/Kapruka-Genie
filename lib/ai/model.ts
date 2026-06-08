import { createVertex } from "@ai-sdk/google-vertex";
import type { GoogleAuthOptions } from "google-auth-library";
import { createVertexStripFunctionCallIdsFetch } from "@/lib/ai/vertex-strip-function-call-ids-fetch";

/**
 * Google Vertex AI for Kapruka Genie.
 * Local: GOOGLE_APPLICATION_CREDENTIALS=/path/to/key.json
 * Vercel: GOOGLE_APPLICATION_CREDENTIALS_JSON={"type":"service_account",...}
 * Or: GOOGLE_VERTEX_API_KEY for Vertex express mode.
 *
 * See docs/vertex-ai.md
 */
const project = process.env.GOOGLE_VERTEX_PROJECT;
const location = process.env.GOOGLE_VERTEX_LOCATION ?? "us-central1";

export const GENIE_MODEL_ID =
  process.env.GOOGLE_VERTEX_MODEL ?? "gemini-3.5-flash";

/** Cheaper model for short background tasks (e.g. conversation titles). */
export const TITLE_MODEL_ID =
  process.env.GOOGLE_VERTEX_TITLE_MODEL ?? "gemini-2.5-flash";

let vertexProvider: ReturnType<typeof createVertex> | null = null;

function getGoogleAuthOptions(): GoogleAuthOptions | undefined {
  const credentialsJson = process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON;
  if (!credentialsJson) {
    return undefined;
  }

  try {
    return { credentials: JSON.parse(credentialsJson) };
  } catch {
    throw new Error(
      "GOOGLE_APPLICATION_CREDENTIALS_JSON is set but is not valid JSON."
    );
  }
}

function getVertex() {
  if (!project) {
    throw new Error(
      "GOOGLE_VERTEX_PROJECT is not set. Configure Vertex AI — see docs/vertex-ai.md"
    );
  }

  vertexProvider ??= createVertex({
    project,
    location,
    googleAuthOptions: getGoogleAuthOptions(),
    fetch: createVertexStripFunctionCallIdsFetch(),
  });
  return vertexProvider;
}

/** Lazy model factory so builds succeed without GCP credentials at import time. */
export function getGenieModel() {
  return getVertex()(GENIE_MODEL_ID);
}

export function getTitleModel() {
  return getVertex()(TITLE_MODEL_ID);
}
