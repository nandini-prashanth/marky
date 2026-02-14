# Marky

A simple bookmark manager built with Next.js (App Router), Supabase Auth/Database/Realtime, and Tailwind CSS.

## Features

- Google OAuth only authentication (no email/password)
- Add bookmarks (title + URL)
- Private user bookmarks via Row Level Security
- Real-time sync across tabs/windows
- Delete your own bookmarks

## 1) Supabase setup

Create a new Supabase project and run this SQL in the SQL editor:

```sql
create extension if not exists "pgcrypto";

create table if not exists public.bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  url text not null,
  created_at timestamptz not null default timezone('utc', now())
);

alter table public.bookmarks enable row level security;

create policy "Users can view their own bookmarks"
  on public.bookmarks
  for select
  using (auth.uid() = user_id);

create policy "Users can insert their own bookmarks"
  on public.bookmarks
  for insert
  with check (auth.uid() = user_id);

create policy "Users can delete their own bookmarks"
  on public.bookmarks
  for delete
  using (auth.uid() = user_id);

alter publication supabase_realtime add table public.bookmarks;
```

Then configure Google auth in **Supabase > Authentication > Providers > Google** and set:

- Authorized callback URL: `https://<YOUR_PROJECT_REF>.supabase.co/auth/v1/callback`
- Site URL / Redirect URL includes your local and production app URL.

## 2) Environment variables

Copy `.env.example` to `.env.local` and set values from Supabase project settings:

```bash
cp .env.example .env.local
```

## 3) Install and run

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Notes

- Realtime updates are powered by Supabase channel subscription to `bookmarks` table changes filtered by `user_id`.
- Data privacy is enforced with Supabase RLS policies.
