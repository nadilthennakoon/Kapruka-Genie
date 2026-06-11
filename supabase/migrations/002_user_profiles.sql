-- Kapruka Genie: per-user saved delivery profile (Clerk user_id)

create table if not exists user_profiles (
  user_id    text primary key,
  name       text not null,
  phone      text not null,
  address    text not null,
  city       text not null,
  updated_at timestamptz not null default now()
);

alter table user_profiles enable row level security;

create policy "Users read own profile"
  on user_profiles for select
  using (user_id = (auth.jwt() ->> 'sub'));

create policy "Users insert own profile"
  on user_profiles for insert
  with check (user_id = (auth.jwt() ->> 'sub'));

create policy "Users update own profile"
  on user_profiles for update
  using (user_id = (auth.jwt() ->> 'sub'));
