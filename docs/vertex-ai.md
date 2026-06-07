# Google Vertex AI Provider

Reference docs: [https://sdk.vercel.ai/providers/ai-sdk-providers/google-vertex](https://sdk.vercel.ai/providers/ai-sdk-providers/google-vertex)

Kapruka Genie uses **Google Vertex AI Gemini** as its language model via the
`@ai-sdk/google-vertex` provider (`lib/ai/model.ts`).

## TODO — Architecture notes

- [ ] `lib/ai/model.ts` creates the provider with `createVertex({ project, location })`
  ```
  and exposes `genieModel = vertex('gemini-2.0-flash')`.
  ```
- [ ] Authentication uses Application Default Credentials via a service-account
  ```
  JSON key (`GOOGLE_APPLICATION_CREDENTIALS`). The chat route runs on the
  Node.js runtime because `google-auth-library` is not Edge-compatible.
  ```
- [ ] Model id is centralized so it can be bumped to a newer Gemini flash model
  ```
  without touching the route handler.
  ```

## Vertex AI setup steps

1. Create or select a GCP project with the **Vertex AI API** enabled.
2. Create a service account and grant it the **Vertex AI User** (`roles/aiplatform.user`) role.
3. Create and download a JSON key for that service account, then point
  `GOOGLE_APPLICATION_CREDENTIALS` at the file path.
4. Set `GOOGLE_VERTEX_PROJECT` (your GCP project id) and `GOOGLE_VERTEX_LOCATION`
  (e.g. `us-central1`).
5. Install the provider (already in `package.json`):
  `npm install @ai-sdk/google-vertex`. Instantiate with
   `createVertex({ project, location })`.
6. Choose the model: `vertex('gemini-2.0-flash')` (or the latest Gemini flash
  model per the provider docs).

> Local tip: if `GOOGLE_APPLICATION_CREDENTIALS` is unset, the provider falls
> back to ADC (`gcloud auth application-default login`). A clear error is thrown
> in dev when credentials are missing.

## Vercel KV setup

Session state is persisted with `@vercel/kv` (`lib/session/kv-session-store.ts`).

1. In the Vercel dashboard, add a **KV** (or Upstash Redis) store and link it to
  the project. `KV_REST_API_URL` and `KV_REST_API_TOKEN` are auto-populated on
   Vercel.
2. For local dev, create an Upstash Redis database and copy the REST URL + token
  into `.env.local`:
3. Session TTL defaults to **24h** (configurable in `lib/session/kv-session-store.ts`).
  If KV env vars are absent, the session store degrades gracefully (no-op) so the
   app still runs locally without a KV store.

## Vercel deployment

Locally, `GOOGLE_APPLICATION_CREDENTIALS` points at a **file path**. Vercel
serverless functions have no persistent filesystem, so use one of these instead:

### Option A — Service account JSON env var (recommended)

Matches local service-account auth. `lib/ai/model.ts` reads
`GOOGLE_APPLICATION_CREDENTIALS_JSON`.

1. In GCP, create a service account with **Vertex AI User**
  (`roles/aiplatform.user`) and download the JSON key.
2. Minify the JSON to a **single line** (keep `\n` inside `private_key` as-is in
  the JSON string).
3. In Vercel → Project → Settings → Environment Variables, add:

  | Name                                  | Value                                  |
  | ------------------------------------- | -------------------------------------- |
  | `GOOGLE_VERTEX_PROJECT`               | Your GCP project id                    |
  | `GOOGLE_VERTEX_LOCATION`              | e.g. `us-central1`                     |
  | `GOOGLE_APPLICATION_CREDENTIALS_JSON` | Entire service account JSON (one line) |

4. Do **not** set `GOOGLE_APPLICATION_CREDENTIALS` on Vercel (file paths do not
  work).
5. Redeploy after saving env vars.

Quick minify (local machine):

```bash
node -e "console.log(JSON.stringify(require('./path-to-key.json')))"
```

Copy the output into `GOOGLE_APPLICATION_CREDENTIALS_JSON`.

### Option B — Vertex API key (express mode)

If your GCP project supports Vertex express mode:


| Name                     | Value                     |
| ------------------------ | ------------------------- |
| `GOOGLE_VERTEX_API_KEY`  | API key from Google Cloud |
| `GOOGLE_VERTEX_PROJECT`  | Project id                |
| `GOOGLE_VERTEX_LOCATION` | Region                    |


The AI SDK uses API key auth automatically when `GOOGLE_VERTEX_API_KEY` is set.

### Vercel checklist

- Chat route uses `runtime = "nodejs"` (required for `google-auth-library`).
- `maxDuration = 60` on `/api/chat` needs a Vercel plan that allows 60s functions
(Hobby max is 10s).
- Enable **Vertex AI API** on the GCP project used in production.

## Key links

- Provider docs: [https://sdk.vercel.ai/providers/ai-sdk-providers/google-vertex](https://sdk.vercel.ai/providers/ai-sdk-providers/google-vertex)
- Vertex authentication: [https://cloud.google.com/vertex-ai/docs/authentication](https://cloud.google.com/vertex-ai/docs/authentication)
- Vercel KV: [https://vercel.com/docs/storage/vercel-kv](https://vercel.com/docs/storage/vercel-kv)

