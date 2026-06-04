# Google Vertex AI (Kapruka Genie)

> TODO: Expand operational runbook for production Vertex setup.

Official reference: [Google Vertex provider](https://sdk.vercel.ai/providers/ai-sdk-providers/google-vertex)

## Setup steps

1. Create or select a GCP project with the Vertex AI API enabled.
2. Create a service account with the **Vertex AI User** role.
3. Download the JSON key and set `GOOGLE_APPLICATION_CREDENTIALS` to its path.
4. Set `GOOGLE_VERTEX_PROJECT` and `GOOGLE_VERTEX_LOCATION` (e.g. `us-central1`).
5. Install `@ai-sdk/google-vertex` and configure `createVertex` in `lib/ai/model.ts`.
6. Use a Gemini flash model (e.g. `gemini-2.0-flash`) for low-latency concierge chat.

## Vercel KV (sessions)

1. Add a KV / Redis integration in the Vercel dashboard and link it to the project.
2. For local development, create an Upstash Redis database and copy REST URL + token into `.env.local`.
3. Session TTL defaults to 24 hours in `lib/session/kv-session-store.ts`.
