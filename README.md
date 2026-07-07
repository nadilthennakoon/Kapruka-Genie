# Kapruka Genie

**Kapruka Genie** is an AI-powered shopping concierge for [Kapruka](https://www.kapruka.com) — Sri Lanka's leading online store for gifts, cakes, flowers, groceries, and island-wide delivery. Customers chat naturally with a proactive assistant that searches the catalog, recommends products, manages the cart, validates delivery, places orders, and tracks shipments — in English, Sinhala, Tamil, Tanglish, or Singlish.

Built with **Next.js**, the **Vercel AI SDK**, **Google Vertex AI (Gemini)**, and the **Kapruka MCP** tool server.

---

## Table of contents

- [Overview](#overview)
- [Features](#features)
- [What makes Genie unique](#what-makes-genie-unique)
- [Architecture](#architecture)
- [Subagent architecture](#subagent-architecture)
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

The assistant connects to Kapruka's live commerce APIs through **Model Context Protocol (MCP)** tools. Tool results are parsed into typed domain objects and rendered as rich UI — product cards, delivery quotes, order confirmations, and tracking timelines — never as raw JSON in the chat.

Guests can shop without signing in. Signed-in users get **persistent conversation history**, **saved delivery profiles**, AI-generated chat titles, and seamless migration of guest sessions after login. First-time visitors see a **trilingual welcome dialog** explaining what Genie can do and why signing in helps.

---

## Features

### Conversational shopping

- Natural-language chat powered by **Google Vertex AI Gemini** (`gemini-3.5-flash` by default; configurable via `GOOGLE_VERTEX_MODEL`).
- **Supervisor + 4 subagent architecture** — a lightweight intent classifier routes each request to the right specialist: Product Discovery, Delivery Check, Checkout, or Order Tracking.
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
- Delivery fee and perishable warnings surfaced from Kapruka's delivery API.
- Optional gift message and sender details for gift orders.
- **Saved delivery profile** for signed-in users — name, phone, address, and city auto-saved after self-purchase orders and pre-filled on the next checkout.

### Saved delivery profiles (signed-in)

- Per-user profile stored in Supabase (`user_profiles` table).
- **`GET` / `PUT` `/api/profile`** — read or update saved contact details (Clerk auth required).
- Profile is injected into the **system prompt** so the agent can offer: *"Use your saved details or change them?"* at checkout.
- Auto-saved after successful orders via `/api/order` or chat `kapruka_create_order` (self-purchase only).
- If the migration has not been applied yet, profile features degrade gracefully — chat continues without saved details.

### Product search cache

Reduces redundant `kapruka_search_products` MCP calls (especially under the ~60 req/min rate limit):

| Tier | Scope | Storage key | TTL |
| ---- | ----- | ----------- | --- |
| **L1 — Conversation** | Current chat thread | `kapruka:search-cache:conv:{conversationId \| sessionId}` | 24h |
| **L2 — User** | All chats for a signed-in user | `kapruka:search-cache:user:{userId}` | 7 days |

- Server-side tool wrapper checks L1 → L2 → MCP on each search.
- L2 hits in a new conversation are promoted into L1 for the rest of that chat.
- Cached products are summarized in the system prompt so the model answers follow-up questions without re-searching.
- On rate-limit (429), returns best-effort stale results from cache when available.
- Guests get L1 only; cross-conversation cache requires sign-in.

### Agent Skills System

The system prompt is modular — instead of one monolithic 15K+ character prompt loaded on every request, the **skills engine** selectively activates only the prompt sections relevant to each conversation turn. Each subagent also declares exactly which skill IDs it needs, further reducing token usage.

| Category | Activation | Example skills |
| -------- | ---------- | -------------- |
| **Core** (always-on) | Every request | Identity, tools, language policy, tone, scope boundaries, hidden decision framework, decision leadership |
| **Journey** | `shoppingState.journey.type` or keywords | Gift journey, cake journey, flower journey, journey advisor |
| **Flow** | Cart state or conversation keywords | Checkout flow, delivery validation, order tracking |
| **Behavioral** | Context-triggered | Emotional intelligence, recommendation strategy, conversation memory |
| **Examples** | First 3 conversation turns only | Behavioral few-shot examples |

- **18 skills** across 5 categories in `lib/ai/skills/`.
- Each skill declares a section type (`personality`, `rules`, `examples`, `context`), priority, and optional activation rule.
- `buildAgentSystemPrompt(skillIds, state, options)` — subagents call this with an explicit list of skill IDs instead of running the full activation engine.
- `selectSkillsById()` in `lib/ai/skills/index.ts` picks exactly the requested skills.
- Active skill IDs are logged on every request for observability.
- **~35-45% token reduction** on average; up to ~57% for simple queries like order tracking.

See `docs/skills-system.md` for the full architecture, how to create new skills, and activation rules.

### Welcome onboarding

- **First-visit welcome dialog** (`WelcomeDialog`) shown once per browser (`localStorage`).
- Main content in **English, Sinhala (සිංහල), and Tamil (தமிழ்)** — what Kapruka Genie is, what it can do, and sign-in advantages vs guest mode.
- Actions: **Sign in** (Clerk modal), **Continue as guest**, or **Get started** (signed-in users).

### Content moderation

- Lightweight **in-process profanity filter** on the chat hot path (`lib/moderation/content-moderator.ts`).
- Multilingual blocklists (English, Sinhala, Tamil, Tanglish, Singlish).
- Blocked messages receive a localized refusal response without hitting the model or MCP.

### Voice input with multilingual speech-to-text

- **Integrated voice recording** directly in the chat input via a microphone button.
- **Google Speech-to-Text API** for transcription with support for **Sinhala (si-LK)**, **English (en-US)**, and **Tamil (ta-IN)**.
- Automatic language detection with primary language set to Sinhala and fallback to English and Tamil.
- **Microphone device selector** allows choosing from available audio input devices.
- Real-time visual feedback with animated pulse rings during recording.
- Transcribed text seamlessly appends to the chat input for immediate editing or sending.
- `/api/transcribe` endpoint handles audio upload (up to 5MB), Google Cloud authentication, and transcription.

### Multilingual support

- **Five session languages**: English, Sinhala (සිංහල), Tamil (தமிழ்), Tanglish, and Singlish.
- Language is detected from the conversation and locked for the session unless the customer switches.
- Localized greetings and advisor copy; commerce labels (Cart, Checkout) stay in English for consistency.
- The system prompt enforces reply language and includes examples of natural Tanglish/Singlish phrasing.

### Authentication and history

- **Clerk** for sign-in / sign-out.
- **Supabase** stores conversations (messages, shopping state, cart) and **user delivery profiles** per user.
- **AI-generated conversation titles** (short Gemini summary via `gemini-2.5-flash`, not just the first message).
- **Guest mode** — full chat without login; session migrates to Supabase on sign-in.
- **History tab** with searchable past chats, rename, and delete.
- Sign-out starts a fresh chat; sign-in restores the last session or migrated guest chat.

### Session and state

- **Vercel KV** (Upstash Redis) persists:
  - Ephemeral **shopping session state** (24h TTL)
  - **L1/L2 product search caches** (conversation and per-user)
- Client-side **Zustand** stores for cart, shopping journey, and UI (cart drawer, checkout step).
- Conversation snapshots restore cart and journey when loading history.

---

## What makes Genie unique

1. **Sri Lanka–first concierge** — Built for Kapruka's catalog, delivery cities, LKR pricing, and local gifting culture—not a generic e-commerce chatbot.
2. **Supervisor + subagent routing** — A lightweight LLM classifier routes each turn to the right specialist. Each subagent gets only the tools and prompt skills it actually needs.
3. **MCP-native commerce** — Seven Kapruka tools are discovered at runtime from the MCP server with schema-accurate `params` wrapping, so the model calls real APIs instead of hallucinating products.
4. **Generative UI, not JSON dumps** — Parsers in `lib/kapruka/parsers.ts` normalize messy MCP payloads; the UI never shows raw tool output.
5. **Gift vs. self intent** — The assistant distinguishes buying for someone else from buying for yourself and skips unnecessary recipient questions on self-purchases.
6. **Tanglish and Singlish** — First-class support for how Sri Lankans actually text (romanized Sinhala/Tamil mixed with English), not just script switching.
7. **Hybrid tool execution** — Server MCP tools (search, order, track) plus a browser `add_to_cart` tool for instant cart updates without a round trip.
8. **Voice input** — Native speech-to-text with multilingual support (Sinhala, English, Tamil) and device selection for hands-free shopping.
9. **Vertex compatibility layer** — Custom fetch middleware strips unsupported `function_call` IDs from Vertex API requests so multi-turn tool history works reliably on Google Cloud.
10. **Guest-to-user continuity** — Shop anonymously, then sign in to keep the same conversation, cart, and journey.
11. **Tiered search cache** — Conversation-scoped and cross-chat product caches cut MCP traffic and survive rate limits with stale-result fallback.
12. **Remembered delivery details** — Signed-in customers reuse saved contact info instead of retyping name, phone, and address every order.
13. **Trilingual welcome onboarding** — First-visit dialog in English, Sinhala, and Tamil explains features and benefits with optional sign-in.
14. **Content moderation** — Lightweight in-process profanity filter with multilingual blocklists catches inappropriate messages before model invocation.
15. **Modular skills-based prompt** — 18 skills loaded conditionally based on journey, cart state, and conversation keywords, reducing system prompt token usage by ~35-45% per request.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│  Browser (React 19)                                             │
│  GenieApp → GenieChat (useChat) → MessageRenderer (generative UI)│
│  SpeechInput → /api/transcribe (voice recording & transcription)│
│  Zustand: cart · shopping journey · UI                          │
└───────────────────────────┬─────────────────────────────────────┘
                            │ POST /api/chat
                            │ POST /api/transcribe (audio)
                            ▼
┌─────────────────────────────────────────────────────────────────┐
│  /api/chat — SUPERVISOR (Next.js, Node.js runtime)              │
│                                                                 │
│  1. Auth (Clerk) · load saved profile · load L1/L2 cache        │
│  2. Content moderation (multilingual profanity filter)          │
│  3. Open shared Kapruka MCP client, wrap tools with cache       │
│  4. classifyIntent() → generateText → pick subagent             │
│  5. Build tool subset for chosen agent                          │
│  6. Dispatch → subagent.run(ctx) → stream                       │
│  7. finishReason → close MCP · persist session + cache to KV    │
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │  lib/ai/agents/                                          │   │
│  │                                                          │   │
│  │  product-discovery   delivery-check   checkout   tracking│   │
│  │  15 skills           5 skills         6 skills   5 skills│   │
│  │  3 tools             2 tools          4 tools    1 tool  │   │
│  └──────────────────────────────────────────────────────────┘   │
└───────────┬─────────────────────────────┬───────────────────────┘
            │                             │
            ▼                             ▼
   Google Vertex AI                  Kapruka MCP Server
   (Gemini 3.5 Flash)               (search · order · track · …)
   Google Speech-to-Text API
   (Sinhala · English · Tamil)

┌─────────────────────────────────────────────────────────────────┐
│  Clerk (auth)          Supabase                                 │
│  /api/conversations    conversations · user_profiles            │
│  /api/profile          saved delivery details (signed-in)       │
└─────────────────────────────────────────────────────────────────┘
```

**Chat request pipeline**

1. **Voice input (optional)**: User records audio via `SpeechInput` → browser sends audio blob to `/api/transcribe` → Google Speech-to-Text transcribes (Sinhala/English/Tamil) → text appears in chat input.
2. Client sends `messages`, `shoppingState`, `sessionId`, and optional `conversationId`.
3. Supervisor runs **content moderation**, resolves session language, and loads Clerk `userId`.
4. Loads **saved delivery profile** (Supabase) and **L1/L2 product search cache** (Vercel KV).
5. Opens one shared Kapruka MCP client and wraps tools with tiered cache lookup.
6. **`classifyIntent()`** makes a fast non-streaming `generateText` call → returns the agent name.
7. Supervisor builds the **tool subset** for the chosen agent and constructs `SubAgentContext`.
8. Dispatches to the matching subagent (`runProductDiscovery`, `runDeliveryCheck`, `runCheckout`, `runOrderTracking`), each of which calls `streamText` with its own skills and tool subset.
9. Stream returns UI message parts (text, tool calls, tool results) to the client.
10. Client renders tools via `MessageRenderer`; `add_to_cart` runs in the browser.
11. On finish, MCP client closes; session state and dirty search caches save to KV.
12. Signed-in users auto-save conversation snapshots to Supabase (with AI title generation).

---

## Subagent architecture

The `lib/ai/agents/` directory contains the supervisor and the four specialized subagents. Every chat request goes through the supervisor which classifies the user's intent and hands off to the appropriate specialist.

```
lib/ai/agents/
├── types.ts            ← SubAgentContext interface, AgentName union
├── supervisor.ts       ← classifyIntent() — LLM-based routing
├── product-discovery.ts
├── delivery-check.ts
├── checkout.ts
└── order-tracking.ts
```

### Supervisor (`supervisor.ts`)

`classifyIntent(latestMessage, shoppingState)` makes a single non-streaming `generateText` call with a compact classification prompt. It returns one of four agent names. Falls back to `product_discovery` on any error.

**Fast-path routing hints built into the classification prompt:**

| Signal | → Agent |
| ------ | ------- |
| Order number pattern in message | `order_tracking` |
| Cart has items + checkout/buy/pay keywords | `checkout` |
| Delivery city/date availability, shipping questions | `delivery_check` |
| Everything else (browsing, search, greetings, journeys) | `product_discovery` |

### Subagents

Each subagent is a TypeScript module that exports a single `run*(ctx: SubAgentContext)` function. It calls `streamText` with its own system prompt (built from explicit skill IDs via `buildAgentSystemPrompt`) and its own tool subset. The returned `StreamTextResult` is piped directly back to the client by the supervisor.

| Agent | Skills | Registered tools | Max steps |
|-------|--------|-----------------|-----------|
| **Product Discovery** | core-identity, core-tools, core-language-policy, core-tone-policy, core-scope-boundaries, behavioral-hidden-decision, behavioral-decision-leadership, behavioral-emotional-intelligence, behavioral-recommendation, behavioral-conversation-memory, journey-advisor, journey-gift, journey-cake, journey-flower, examples-behavioral | `kapruka_search_products`, `kapruka_get_product`, `add_to_cart` | 8 |
| **Delivery Check** | core-identity, core-language-policy, core-tone-policy, flow-delivery | `kapruka_check_delivery`, `kapruka_list_delivery_cities` | 4 |
| **Checkout** | core-identity, core-language-policy, core-tone-policy, flow-checkout, flow-delivery | `add_to_cart`, `kapruka_check_delivery`, `kapruka_list_delivery_cities`, `kapruka_create_order` | 8 |
| **Order Tracking** | core-identity, core-language-policy, core-tone-policy, flow-order-tracking | `kapruka_track_order` | 4 |

### Context (`types.ts`)

`SubAgentContext` is the standard payload the supervisor builds and passes to every subagent:

```typescript
interface SubAgentContext {
  messages: ModelMessage[];          // full conversation history
  shoppingState?: Partial<ShoppingState>;
  savedProfile?: UserDeliveryProfile | null;
  convProductCache?: ProductSearchCache | null;
  userProductCache?: ProductSearchCache | null;
  tools: Record<string, Tool>;       // pre-filtered tool subset
  latestUserMessage: string;
  messageCount: number;
  sessionId?: string;
  conversationId?: string;
}
```

### Key design decisions

- **Client unchanged** — `useChat` still POSTs to `/api/chat`. The subagent architecture is entirely server-side.
- **One shared MCP client per request** — opened by the supervisor, passed via context, closed in `finishReason`.
- **Precise tool lists** — each agent only receives the tools listed in its skill preamble. Checkout/delivery-check/order-tracking agents use a hand-written `TOOL_PREAMBLE` instead of `core-tools` to avoid confusing the model with tools it doesn't have.
- **Per-agent skill IDs** — `buildAgentSystemPrompt(skillIds, state, options)` selects skills by explicit ID rather than running the full activation engine, so each agent has a deterministic, minimal prompt.

---

## Tech stack


| Layer         | Technology                                                                                                                        |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Framework     | [Next.js 16](https://nextjs.org) (App Router)                                                                                     |
| UI            | React 19, Tailwind CSS 4, [shadcn/ui](https://ui.shadcn.com), [AI Elements](https://ai-sdk.dev/elements)                          |
| AI            | [Vercel AI SDK 6](https://sdk.vercel.ai), [@ai-sdk/google-vertex](https://sdk.vercel.ai/providers/ai-sdk-providers/google-vertex) |
| Model         | Google Vertex AI — Gemini 3.5 Flash (chat + routing); Gemini 2.5 Flash (titles)                                                   |
| Speech        | Google Speech-to-Text API (Sinhala · English · Tamil)                                                                             |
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
│   │   ├── chat/              # Supervisor endpoint — classifyIntent + subagent dispatch
│   │   ├── conversations/     # CRUD for saved chats (Clerk + Supabase)
│   │   ├── delivery/          # Delivery validation proxy
│   │   ├── order/             # Order placement proxy (+ profile auto-save)
│   │   ├── profile/           # Saved delivery profile (GET/PUT)
│   │   └── session/           # Session state API
│   ├── globals.css            # Kapruka design tokens and component styles
│   ├── layout.tsx
│   └── page.tsx
├── components/
│   ├── kapruka/               # Genie UI (chat, cart, checkout, welcome dialog)
│   ├── ai-elements/           # AI SDK UI primitives
│   └── ui/                    # shadcn components
├── hooks/                     # Guest chat migration, etc.
├── lib/
│   ├── ai/
│   │   ├── agents/            # Subagent architecture
│   │   │   ├── types.ts       #   SubAgentContext, AgentName
│   │   │   ├── supervisor.ts  #   classifyIntent() — LLM routing
│   │   │   ├── product-discovery.ts
│   │   │   ├── delivery-check.ts
│   │   │   ├── checkout.ts
│   │   │   └── order-tracking.ts
│   │   ├── skills/            # Modular prompt skills (core, journeys, flows, behavioral)
│   │   ├── system-prompt.ts   # buildSystemPrompt + buildAgentSystemPrompt
│   │   ├── cached-mcp-tools.ts# Tiered search cache wrapper
│   │   └── mcp-client.ts      # Kapruka MCP client factory
│   ├── cache/                 # L1/L2 product search cache (Vercel KV)
│   ├── conversation/          # Supabase store, titles, client API
│   ├── i18n/                  # Language detection and labels
│   ├── journeys/              # Gift / cake / flower journey definitions
│   ├── kapruka/               # MCP output parsers + product relevance filter
│   ├── moderation/            # Content filter for chat input
│   ├── profile/               # Supabase profile store, order auto-save
│   ├── session/               # KV / in-memory session stores
│   ├── welcome/               # First-visit dialog copy and storage
│   └── types/                 # Shopping, conversation, and profile types
├── stores/                    # Zustand stores (cart, shopping, UI)
├── supabase/migrations/       # conversations + user_profiles schemas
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

### 3. Run database migrations

Apply both migrations in your Supabase SQL editor (or via the Supabase CLI), in order:

1. `supabase/migrations/001_conversations.sql` — conversation history
2. `supabase/migrations/002_user_profiles.sql` — saved delivery profiles (required for profile/checkout reuse; chat works without it but logs a warning)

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
| `GOOGLE_VERTEX_MODEL`                 | No       | Chat model (default: `gemini-3.5-flash`) |
| `GOOGLE_VERTEX_TITLE_MODEL`           | No       | Title model (default: `gemini-2.5-flash`)|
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

### `conversations` (migration 001)

- `id` — UUID primary key
- `user_id` — Clerk user ID
- `title` — AI-generated or user-edited chat title
- `messages` — JSONB array of AI SDK `UIMessage` objects
- `shopping` — JSONB snapshot of journey / recipient / budget / language
- `cart` — JSONB array of cart line items
- `created_at`, `updated_at`

### `user_profiles` (migration 002)

- `user_id` — Clerk user ID (primary key)
- `name`, `phone`, `address`, `city` — saved delivery details for self-purchase reuse
- `updated_at` — last save timestamp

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


| File                                      | Purpose                                                         |
| ----------------------------------------- | --------------------------------------------------------------- |
| `app/api/chat/route.ts`                   | **Supervisor** — classify intent, build tool subset, dispatch   |
| `lib/ai/agents/supervisor.ts`             | `classifyIntent()` — LLM routing via `generateText`             |
| `lib/ai/agents/product-discovery.ts`      | Search, recommendations, journeys (15 skills, 3 tools)          |
| `lib/ai/agents/delivery-check.ts`         | Delivery validation (5 skills, 2 tools)                         |
| `lib/ai/agents/checkout.ts`               | Cart + order placement (6 skills, 4 tools)                      |
| `lib/ai/agents/order-tracking.ts`         | Order status (5 skills, 1 tool)                                 |
| `lib/ai/agents/types.ts`                  | `SubAgentContext` interface, `AgentName` union                   |
| `lib/ai/system-prompt.ts`                 | `buildSystemPrompt` + `buildAgentSystemPrompt` (skill-ID picker)|
| `lib/ai/skills/index.ts`                  | Skill registry, activation engine, `selectSkillsById`           |
| `lib/ai/skills/types.ts`                  | Skill interfaces and activation types                           |
| `lib/ai/cached-mcp-tools.ts`              | Tiered search cache wrapper + order profile save                |
| `lib/cache/product-search-cache.ts`       | L1/L2 KV cache get/save/evict                                   |
| `lib/profile/supabase-profile-store.ts`   | Profile read/write (graceful if table missing)                  |
| `lib/kapruka/parsers.ts`                  | Normalizes MCP tool output; guards against error envelopes      |
| `lib/kapruka/product-relevance.ts`        | Gender-aware product filtering and grid limit                   |
| `components/kapruka/genie-chat.tsx`       | `useChat` hook, persistence, `add_to_cart` tool handler         |
| `components/kapruka/message-renderer.tsx` | Maps message parts → UI components                              |
| `components/kapruka/welcome-dialog.tsx`   | Trilingual first-visit onboarding                               |
| `components/ai-elements/speech-input.tsx` | Voice recording with visual feedback                            |
| `lib/moderation/content-moderator.ts`     | Chat input profanity filter                                     |
| `lib/welcome/welcome-copy.ts`             | Multilingual welcome dialog content                             |
| `app/api/transcribe/route.ts`             | Speech-to-text transcription (Google Speech API)                |
| `app/api/profile/route.ts`                | Saved delivery profile API                                      |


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
4. Run both Supabase migrations (`001_conversations.sql`, `002_user_profiles.sql`) on your production database.
5. Deploy.

**Important**

- `/api/chat` uses `runtime = "nodejs"` (required for `google-auth-library`).
- `maxDuration = 60` on the chat route requires a Vercel plan that supports 60s functions (Hobby max is 10s).
- Enable the **Vertex AI API** on your GCP project.

See `[docs/vertex-ai.md](docs/vertex-ai.md)` for the full Vercel checklist.

---

## Documentation


| Document                                             | Contents                                        |
| ---------------------------------------------------- | ----------------------------------------------- |
| `[docs/vertex-ai.md](docs/vertex-ai.md)`             | GCP setup, Vercel credentials, KV configuration |
| `[docs/ai-sdk-core.md](docs/ai-sdk-core.md)`         | `streamText`, tools, multi-step notes           |
| `[docs/ai-sdk-ui.md](docs/ai-sdk-ui.md)`             | `useChat`, message parts, generative UI         |
| `[docs/skills-system.md](docs/skills-system.md)`     | Agent skills architecture, creating new skills  |


External references:

- [Vercel AI SDK](https://sdk.vercel.ai)
- [AI SDK MCP tools](https://ai-sdk.dev/docs/ai-sdk-core/mcp-tools)
- [Google Vertex provider](https://sdk.vercel.ai/providers/ai-sdk-providers/google-vertex)

---

## License

This project is **private** (`"private": true` in `package.json`). All rights reserved unless otherwise specified by the repository owner.