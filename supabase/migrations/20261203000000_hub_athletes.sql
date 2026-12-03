-- Mehrere Athleten im Trainingshub: Freischaltung per Tabelle statt fester User-ID.
-- Jeder Athlet sieht weiterhin nur seine eigenen Zeilen (RLS user_id = auth.uid()).
-- Die Crew-Admin-Rechte (is_owner) bleiben unverändert beim App-Owner.

create table if not exists public.hub_athletes (
  user_id          uuid primary key references auth.users (id) on delete cascade,
  profile          text not null default 'merlin' check (profile in ('merlin', 'partner')),
  display_name     text,
  -- Name des Supabase-Secrets mit dem Intervals-API-Key dieses Athleten (der Key selbst liegt nie in der DB)
  intervals_key_env text not null default 'INTERVALS_API_KEY' check (intervals_key_env ~ '^INTERVALS_API_KEY[A-Z0-9_]*$'),
  created_at       timestamptz not null default now()
);

alter table public.hub_athletes enable row level security;
drop policy if exists "hub_athletes_select_own" on public.hub_athletes;
create policy "hub_athletes_select_own" on public.hub_athletes
  for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.hub_athletes from anon;
grant select on table public.hub_athletes to authenticated;
-- Anlegen/Ändern nur über den SQL-Editor (Owner), nicht aus der App

-- Bestehender Owner wird automatisch Athlet
insert into public.hub_athletes (user_id, profile, display_name, intervals_key_env)
select id, 'merlin', 'Merlin', 'INTERVALS_API_KEY' from auth.users
where id = 'd3cb85e2-30e3-415d-9b7e-f03d49b53d78'
on conflict (user_id) do nothing;

create or replace function public.is_hub_athlete() returns boolean
language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.hub_athletes where user_id = auth.uid()) $$;

grant execute on function public.is_hub_athlete() to authenticated;

-- Hub-Tabellen: statt "nur Owner" jetzt "alle freigeschalteten Athleten, jeweils eigene Zeilen"
do $$
declare
  t text;
  pol record;
begin
  foreach t in array array['activities','planned_workouts','wellness','user_settings','fuel_products','fuel_logs','checkins','meal_plans','races'] loop
    for pol in select policyname from pg_policies where schemaname = 'public' and tablename = t loop
      execute format('drop policy %I on public.%I', pol.policyname, t);
    end loop;
    execute format('create policy "%1$s_athlete_select" on public.%1$s for select to authenticated using (user_id = (select auth.uid()) and public.is_hub_athlete())', t);
    execute format('create policy "%1$s_athlete_insert" on public.%1$s for insert to authenticated with check (user_id = (select auth.uid()) and public.is_hub_athlete())', t);
    execute format('create policy "%1$s_athlete_update" on public.%1$s for update to authenticated using (user_id = (select auth.uid()) and public.is_hub_athlete()) with check (user_id = (select auth.uid()) and public.is_hub_athlete())', t);
    execute format('create policy "%1$s_athlete_delete" on public.%1$s for delete to authenticated using (user_id = (select auth.uid()) and public.is_hub_athlete())', t);
  end loop;
end $$;

-- Aus Intervals übernommene Leistungswerte (LTHR, HFmax, Schwellenpace – Quelle Garmin)
alter table public.user_settings add column if not exists intervals_athlete jsonb;
