-- Coach-Sync: Die Intervals-Functions schreiben Aktivitäten/Wellness/Zonen des betreuten Athleten
-- mit dem Service-Client. Neue Supabase-Projekte vergeben keine Tabellenrechte automatisch.
do $$
declare t text;
begin
  foreach t in array array['activities','planned_workouts','wellness','user_settings','races','hub_athletes'] loop
    execute format('grant select, insert, update, delete on table public.%I to service_role', t);
  end loop;
end $$;
