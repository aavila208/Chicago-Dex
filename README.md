# ChiDex (Pokedex-inspired Chicago Map)

React + Leaflet map of Downtown Chicago (Chicago Loop), with Overpass (OSM) POIs and Supabase-backed visit tracking + journaling.

## Run locally

```bash
cd pokedex-chi
npm install
npm run dev
```

## Supabase setup (required for saving visits)

Create a Supabase project, then add an `.env` file in `pokedex-chi/`:

```bash
VITE_SUPABASE_URL="YOUR_PROJECT_URL"
VITE_SUPABASE_ANON_KEY="YOUR_ANON_KEY"
```

Then run this SQL in Supabase (SQL Editor) to create the table and enable RLS for anonymous/authenticated users:

```sql
create table if not exists public.user_visits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  building_id text not null,
  visited boolean not null default true,
  notes text,
  image_urls text[],
  updated_at timestamptz not null default now(),
  unique (user_id, building_id)
);

alter table public.user_visits enable row level security;

create policy "read own visits"
on public.user_visits
for select
using (auth.uid() = user_id);

create policy "write own visits"
on public.user_visits
for insert
with check (auth.uid() = user_id);

create policy "update own visits"
on public.user_visits
for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "delete own visits"
on public.user_visits
for delete
using (auth.uid() = user_id);
```

## Notes

- The app uses **Supabase anonymous auth** (`signInAnonymously`) so you can save visits without building a full login UI.
- Building POIs are restricted to **named** buildings to avoid flooding the map.
# chicago-dex
