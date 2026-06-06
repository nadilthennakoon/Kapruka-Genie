-- Kapruka Genie: per-user conversation history (Clerk user_id + JSONB messages)

create table if not exists conversations (
  id            uuid primary key default gen_random_uuid(),
  user_id       text not null,
  title         text not null default 'New chat',
  messages      jsonb not null default '[]'::jsonb,
  shopping      jsonb,
  cart          jsonb not null default '[]'::jsonb,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists conversations_user_updated_idx
  on conversations (user_id, updated_at desc);

alter table conversations enable row level security;

-- RLS policies for direct client access with Clerk JWT (optional future use).
-- API routes use service role + explicit user_id filter from Clerk auth().

create policy "Users read own conversations"
  on conversations for select
  using (user_id = (auth.jwt() ->> 'sub'));

create policy "Users insert own conversations"
  on conversations for insert
  with check (user_id = (auth.jwt() ->> 'sub'));

create policy "Users update own conversations"
  on conversations for update
  using (user_id = (auth.jwt() ->> 'sub'));

create policy "Users delete own conversations"
  on conversations for delete
  using (user_id = (auth.jwt() ->> 'sub'));
