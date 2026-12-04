import { createClient } from "@supabase/supabase-js";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./config";

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

// ---------------------------------------------------------------- Aktiver Athlet (eigene Daten oder Coach-Ansicht)
//
// Als Coach darf man per RLS auch die Zeilen des betreuten Athleten lesen. Damit sich nie Daten mischen,
// wird jede Abfrage auf Hub-Tabellen automatisch auf den gerade angezeigten Athleten eingeschränkt
// (select/update/delete: user_id = …; insert/upsert: user_id wird gesetzt).
const SCOPED = new Set(["activities", "planned_workouts", "wellness", "user_settings", "fuel_products", "fuel_logs", "checkins", "meal_plans", "races"]);
let actingUserId: string | null = null;
let ownUserId: string | null = null;

export function setActingAthlete(own: string, acting: string) {
  ownUserId = own;
  actingUserId = acting;
}
export const isCoachView = () => !!actingUserId && actingUserId !== ownUserId;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
const withUid = (v: Any) => (Array.isArray(v) ? v.map((r) => ({ ...r, user_id: actingUserId })) : { ...v, user_id: actingUserId });
const rawFrom = supabase.from.bind(supabase);
(supabase as Any).from = (table: string) => {
  const qb: Any = rawFrom(table);
  if (!actingUserId || !SCOPED.has(table)) return qb;
  const { select, update, delete: del, insert, upsert } = qb;
  qb.select = (...a: Any[]) => select.apply(qb, a).eq("user_id", actingUserId);
  qb.update = (...a: Any[]) => update.apply(qb, a).eq("user_id", actingUserId);
  qb.delete = (...a: Any[]) => del.apply(qb, a).eq("user_id", actingUserId);
  qb.insert = (v: Any, o?: Any) => insert.call(qb, withUid(v), o);
  qb.upsert = (v: Any, o?: Any) => upsert.call(qb, withUid(v), o);
  return qb;
};

/** Edge Function aufrufen; liefert eine lesbare Fehlermeldung statt eines Error-Objekts */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function callFunction<T = any>(name: string, body: Record<string, unknown>): Promise<{ data: T | null; error: string | null }> {
  const { data, error } = await supabase.functions.invoke(name, { body: isCoachView() ? { ...body, athlete_id: actingUserId } : body });
  if (!error) return { data: data as T, error: null };
  let detail = error.message;
  try {
    const ctx = await (error as { context?: Response }).context?.json();
    if (ctx?.error) detail = ctx.error;
  } catch {
    /* ignore */
  }
  return { data: null, error: detail };
}

export type Activity = {
  id: string;
  start_date: string;
  start_date_local: string | null;
  type: string | null;
  name: string | null;
  distance_m: number | null;
  moving_time_s: number | null;
  elevation_gain_m: number | null;
  avg_hr: number | null;
  training_load: number | null;
  avg_speed_ms: number | null;
};
