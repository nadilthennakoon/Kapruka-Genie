# Kapruka Genie

**Kapruka Genie** is an AI-powered shopping concierge for [Kapruka](https://www.kapruka.com) — Sri Lanka’s leading online store for gifts, cakes, flowers, groceries, and island-wide delivery. Customers chat naturally with a proactive assistant that searches the catalog, recommends products, manages the cart, validates delivery, places orders, and tracks shipments — in English, Sinhala, Tamil, Tanglish, or Singlish.

Built with **Next.js**, the **Vercel AI SDK**, **Google Vertex AI (Gemini)**, and the **Kapruka MCP** tool server.

---

## Table of contents

- [Overview](#overview)
- [Features](#features)
- [What makes Genie unique](#what-makes-genie-unique)
- [Architecture](#architecture)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Database setup](#database-setup)
- [Development](#development)
- [Deployment](#deployment)
- [Documentation](#documentation)
- [License](#license)

---

## Overview

Kapruka Genie is not a generic product search box. It behaves like a **personal shopper**: it understands occasions, budgets, recipients, and preferences; asks one thoughtful question at a time; curates a small set of recommendations with reasoning; and guides customers through delivery validation and checkout.

The assistant connects to Kapruka’s live commerce APIs through **Model Context Protocol (MCP)** tools. Tool results are parsed into typed domain objects and rendered as rich UI — product cards, delivery quotes, order confirmations, and tracking timelines — never as raw JSON in the chat.

Guests can shop without signing in. Signed-in users get **persistent conversation history**, AI-generated chat titles, and seamless migration of guest sessions after login.

---

## Features

### Conversational shopping

- Natural-language chat powered by **Google Vertex AI Gemini** (`gemini-2.5-flash` by default).
- **Multi-step tool orchestration** — search → product detail → delivery check → cart → order in a single conversation.
- **Hero starter chips** for common intents: order a cake, send flowers, find a gift, track an order, grocery delivery.
- **Streaming responses** with markdown, reasoning blocks, and live tool-status indicators.

### Generative UI

Tool outputs are transformed into polished components:


| Tool                      | UI component                                               |
| ------------------------- | ---------------------------------------------------------- |
| `kapruka_search_products` | Product grid with image, price, stock, and add-to-cart     |
| `kapruka_get_product`     | Expanded product card                                      |
| `kapruka_check_delivery`  | Delivery quote card (city, date, fee, perishable warnings) |
| `kapruka_create_order`    | Order success screen                                       |
| `kapruka_track_order`     | Human-readable order timeline                              |


The model also uses a **client-side `add_to_cart` tool** so it can add items to the live Zustand cart before directing the user to checkout.

### Advisor journeys

Structured shopping flows for common categories:

- **Gift** — recipient → budget → occasion → preferences (chocolates, perfume, personalized, etc.)
- **Cake** — occasion → party size → flavor → delivery date
- **Flower** — purpose → recipient → budget → delivery date

Journey state is tracked in the shopping store and injected into the system prompt on every request so the model knows what is still missing before searching.

### Cart and checkout

- Persistent **shopping cart** with add/remove and quantity.
- **Checkout stepper** in the cart drawer: delivery validation → recipient details → payment summary.
- Delivery fee and perishable warnings surfaced from Kapruka’s delivery API.
- Optional gift message and sender details for gift orders.

### Multilingual support

- **Five session languages**: English, Sinhala (සිංහල), Tamil (தமிழ்), Tanglish, and Singlish.
- Language is detected from the conversation and locked for the session unless the customer switches.
- Localized greetings and advisor copy; commerce labels (Cart, Checkout) stay in English for consistency.
- The system prompt enforces reply language and includes examples of natural Tanglish/Singlish phrasing.

### Authentication and history

- **Clerk** for sign-in / sign-out.
- **Supabase** stores conversations (messages, shopping state, cart) per user.
- **AI-generated conversation titles** (short Gemini summary, not just the first message).
- **Guest mode** — full chat without login; session migrates to Supabase on sign-in.
- **History tab** with searchable past chats, rename, and delete.
- Sign-out starts a fresh chat; sign-in restores the last session or migrated guest chat.

### Session and state

- **Vercel KV** (Upstash Redis) persists ephemeral shopping session state server-side (24h TTL).
- Client-side **Zustand** stores for cart, shopping journey, and UI (cart drawer, checkout step).
- Conversation snapshots restore cart and journey when loading history.

---

## What makes Genie unique

1. **Sri Lanka–first concierge** — Built for Kapruka’s catalog, delivery cities, LKR pricing, and local gifting culture—not a generic e-commerce chatbot.
2. **MCP-native commerce** — Seven Kapruka tools are discovered at runtime from the MCP server with schema-accurate `params` wrapping, so the model calls real APIs instead of hallucinating products.
3. **Generative UI, not JSON dumps** — Parsers in `lib/kapruka/parsers.ts` normalize messy MCP payloads; the UI never shows raw tool output.
4. **Gift vs. self intent** — The assistant distinguishes buying for someone else from buying for yourself and skips unnecessary recipient questions on self-purchases.
5. **Tanglish and Singlish** — First-class support for how Sri Lankans actually text (romanized Sinhala/Tamil mixed with English), not just script switching.
6. **Hybrid tool execution** — Server MCP tools (search, order, track) plus a browser `add_to_cart` tool for instant cart updates without a round trip.
7. **Vertex compatibility layer** — Custom fetch middleware strips unsupported `function_call` IDs from Vertex API requests so multi-turn tool history works reliably on Google Cloud.
8. **Guest-to-user continuity** — Shop anonymously, then sign in to keep the same conversation, cart, and journey.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│  Browser (React 19)                                             │
│  GenieApp → GenieChat (useChat) → MessageRenderer (generative UI)│
│  Zustand: cart · shopping journey · UI                          │
└───────────────────────────┬─────────────────────────────────────┘
                            │ POST /api/chat
                            ▼
┌─────────────────────────────────────────────────────────────────┐
│  Next.js API (Node.js runtime)                                │
│  streamText(Gemini via Vertex) + system prompt + shoppingState  │
│  MCP client → Kapruka tools (HTTP)                              │
│  onFinish → close MCP · persist session to Vercel KV            │
└───────────┬─────────────────────────────┬───────────────────────┘
            │                             │
            ▼                             ▼
   Google Vertex AI                  Kapruka MCP Server
   (Gemini 2.5 Flash)               (search · order · track · …)

┌─────────────────────────────────────────────────────────────────┐
│  Clerk (auth)          Supabase (conversations)                 │
│  /api/conversations    messages · shopping · cart · titles      │
└─────────────────────────────────────────────────────────────────┘
```

**Chat request pipeline**

1. Client sends `messages`, `shoppingState`, `sessionId`, and optional `conversationId`.
2. Server resolves session language, opens the Kapruka MCP client, and loads tools.
3. `streamText` runs with up to **8 tool steps** per turn (`stepCountIs(8)`).
4. Stream returns UI message parts (text, tool calls, tool results) to the client.
5. Client renders tools via `MessageRenderer`; `add_to_cart` runs in the browser.
6. On finish, MCP client closes and session state saves to KV.
7. Signed-in users auto-save conversation snapshots to Supabase (with AI title generation).

---

## Tech stack


| Layer         | Technology                                                                                                                        |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Framework     | [Next.js 16](https://nextjs.org) (App Router)                                                                                     |
| UI            | React 19, Tailwind CSS 4, [shadcn/ui](https://ui.shadcn.com), [AI Elements](https://ai-sdk.dev/elements)                          |
| AI            | [Vercel AI SDK 6](https://sdk.vercel.ai), [@ai-sdk/google-vertex](https://sdk.vercel.ai/providers/ai-sdk-providers/google-vertex) |
| Model         | Google Vertex AI — Gemini 2.5 Flash                                                                                               |
| Tools         | [MCP](https://modelcontextprotocol.io) over HTTP (`@ai-sdk/mcp`)                                                                  |
| Auth          | [Clerk](https://clerk.com)                                                                                                        |
| Database      | [Supabase](https://supabase.com) (PostgreSQL + JSONB)                                                                             |
| Session cache | [Vercel KV](https://vercel.com/docs/storage/vercel-kv) / Upstash Redis                                                            |
| State         | [Zustand](https://zustand.docs.pmnd.rs)                                                                                           |
| Animation     | [Motion](https://motion.dev)                                                                                                      |
| Validation    | [Zod](https://zod.dev)                                                                                                            |


---

## Project structure

```
kapruka-chat/
├── app/
│   ├── api/
│   │   ├── chat/              # Main AI streaming endpoint
│   │   ├── conversations/     # CRUD for saved chats (Clerk + Supabase)
│   │   ├── delivery/          # Delivery validation proxy
│   │   ├── order/             # Order placement proxy
│   │   └── session/           # Session state API
│   ├── globals.css            # Kapruka design tokens and component styles
│   ├── layout.tsx
│   └── page.tsx
├── components/
│   ├── kapruka/               # Genie-specific UI (chat, cart, products, checkout)
│   ├── ai-elements/           # AI SDK UI primitives
│   └── ui/                    # shadcn components
├── hooks/                     # Guest chat migration, etc.
├── lib/
│   ├── ai/                    # Model, system prompt, MCP client, Vertex helpers
│   ├── conversation/          # Supabase store, titles, client API
│   ├── i18n/                  # Language detection and labels
│   ├── journeys/              # Gift / cake / flower journey definitions
│   ├── kapruka/               # MCP output parsers
│   ├── session/               # KV / in-memory session stores
│   └── types/                 # Shopping and conversation types
├── stores/                    # Zustand stores (cart, shopping, UI)
├── supabase/migrations/       # Conversation table schema
└── docs/                      # Vertex AI, AI SDK notes
```

---

## Prerequisites

- **Node.js** 20+
- **npm** (or pnpm / yarn)
- A **Google Cloud** project with Vertex AI enabled
- A **Kapruka MCP** server URL
- **Clerk** application (for auth)
- **Supabase** project (for conversation history)
- **Vercel KV** or **Upstash Redis** (optional locally; recommended for production)

---

## Getting started

### 1. Clone and install

```bash
git clone https://github.com/Nadil-Dulnidu/kapruka-chat.git
cd kapruka-chat
npm install
```

### 2. Configure environment

Copy the example file and fill in your values:

```bash
cp .env.example .env.local
```

See [Environment variables](#environment-variables) below.

### 3. Run database migration

Apply `supabase/migrations/001_conversations.sql` in your Supabase SQL editor (or via the Supabase CLI).

### 4. Start the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Environment variables


| Variable                              | Required | Description                              |
| ------------------------------------- | -------- | ---------------------------------------- |
| `GOOGLE_VERTEX_PROJECT`               | Yes      | GCP project ID                           |
| `GOOGLE_VERTEX_LOCATION`              | No       | Region (default: `us-central1`)          |
| `GOOGLE_VERTEX_MODEL`                 | No       | Model ID (default: `gemini-2.5-flash`)   |
| `GOOGLE_APPLICATION_CREDENTIALS`      | Local    | Path to service account JSON file        |
| `GOOGLE_APPLICATION_CREDENTIALS_JSON` | Vercel   | Minified service account JSON (one line) |
| `GOOGLE_VERTEX_API_KEY`               | Optional | Vertex express mode API key              |
| `KAPRUKA_MCP_URL`                     | Yes      | Kapruka MCP server HTTP endpoint         |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`   | Yes      | Clerk publishable key                    |
| `CLERK_SECRET_KEY`                    | Yes      | Clerk secret key                         |
| `NEXT_PUBLIC_SUPABASE_URL`            | Yes      | Supabase project URL                     |
| `SUPABASE_SERVICE_ROLE_KEY`           | Yes      | Supabase service role key (server only)  |
| `KV_REST_API_URL`                     | Prod     | Vercel KV / Upstash REST URL             |
| `KV_REST_API_TOKEN`                   | Prod     | Vercel KV / Upstash REST token           |


Full Vertex and Vercel setup details: `[docs/vertex-ai.md](docs/vertex-ai.md)`.

---

## Database setup

Conversations are stored in Supabase with this shape:

- `id` — UUID primary key
- `user_id` — Clerk user ID
- `title` — AI-generated or user-edited chat title
- `messages` — JSONB array of AI SDK `UIMessage` objects
- `shopping` — JSONB snapshot of journey / recipient / budget / language
- `cart` — JSONB array of cart line items
- `created_at`, `updated_at`

Row-level security policies are included for optional direct client access; API routes use the service role with an explicit `user_id` filter from Clerk.

---

## Development

```bash
npm run dev      # Start dev server (http://localhost:3000)
npm run build    # Production build
npm run start    # Start production server
npm run lint     # ESLint
```

### Key files to know


| File                                      | Purpose                                    |
| ----------------------------------------- | ------------------------------------------ |
| `app/api/chat/route.ts`                   | Streaming chat + MCP tool loop             |
| `lib/ai/system-prompt.ts`                 | Genie personality, journeys, tool rules    |
| `components/kapruka/genie-chat.tsx`       | `useChat` hook, persistence, tool handling |
| `components/kapruka/message-renderer.tsx` | Maps message parts → UI components         |
| `lib/kapruka/parsers.ts`                  | Normalizes MCP tool output                 |


### Local Vertex AI auth

**Option A — Service account file**

```bash
GOOGLE_APPLICATION_CREDENTIALS=./path/to/service-account.json
GOOGLE_VERTEX_PROJECT=your-gcp-project
GOOGLE_VERTEX_LOCATION=us-central1
```

**Option B — Application Default Credentials**

```bash
gcloud auth application-default login
```

---

## Deployment

Optimized for **Vercel**:

1. Push to GitHub and import the repo in Vercel.
2. Set all environment variables (use `GOOGLE_APPLICATION_CREDENTIALS_JSON` on Vercel, not a file path).
3. Link a **Vercel KV** store for session persistence.
4. Run the Supabase migration on your production database.
5. Deploy.

**Important**

- `/api/chat` uses `runtime = "nodejs"` (required for `google-auth-library`).
- `maxDuration = 60` on the chat route requires a Vercel plan that supports 60s functions (Hobby max is 10s).
- Enable the **Vertex AI API** on your GCP project.

See `[docs/vertex-ai.md](docs/vertex-ai.md)` for the full Vercel checklist.

---

## Documentation


| Document                                     | Contents                                        |
| -------------------------------------------- | ----------------------------------------------- |
| `[docs/vertex-ai.md](docs/vertex-ai.md)`     | GCP setup, Vercel credentials, KV configuration |
| `[docs/ai-sdk-core.md](docs/ai-sdk-core.md)` | `streamText`, tools, multi-step notes           |
| `[docs/ai-sdk-ui.md](docs/ai-sdk-ui.md)`     | `useChat`, message parts, generative UI         |


External references:

- [Vercel AI SDK](https://sdk.vercel.ai)
- [AI SDK MCP tools](https://ai-sdk.dev/docs/ai-sdk-core/mcp-tools)
- [Google Vertex provider](https://sdk.vercel.ai/providers/ai-sdk-providers/google-vertex)

---

## License

This project is **private** (`"private": true` in `package.json`). All rights reserved unless otherwise specified by the repository owner.