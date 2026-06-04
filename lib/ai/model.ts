import { createVertex } from "@ai-sdk/google-vertex";

/**
 * TODO — Architecture: Google Vertex AI model for Kapruka Genie.
 * See docs/vertex-ai.md for GCP setup.
 */
const project = process.env.GOOGLE_VERTEX_PROJECT;
const location = process.env.GOOGLE_VERTEX_LOCATION ?? "us-central1";

export const GENIE_MODEL_ID =
  process.env.GOOGLE_VERTEX_MODEL ?? "gemini-2.0-flash";

let vertexProvider: ReturnType<typeof createVertex> | null = null;

function getVertex() {
  if (!project) {
    throw new Error(
      "GOOGLE_VERTEX_PROJECT is not set. Configure Vertex AI — see docs/vertex-ai.md"
    );
  }
  vertexProvider ??= createVertex({ project, location });
  return vertexProvider;
}

/** Lazy model factory so builds succeed without GCP credentials at import time. */
export function getGenieModel() {
  return getVertex()(GENIE_MODEL_ID);
}
