// Holt Aktivitäten von Intervals.icu und speichert sie für den eingeloggten Nutzer.
// Der Intervals-API-Key liegt ausschließlich als Supabase-Secret (INTERVALS_API_KEY).
import { resolveAthlete } from "../_shared/athlete.ts";

const ALLOWED_ORIGINS = [
  "https://magicquan007.github.io",
  "http://localhost:5173",
];

function cors(origin: string | null) {
  const allow = origin && ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

function json(body: unknown, status: number, origin: string | null) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors(origin), "Content-Type": "application/json" },
  });
}

const isoDate = (d: Date) => d.toISOString().slice(0, 10);

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(origin) });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405, origin);

  // Nur freigeschaltete Hub-Athleten, jeder mit eigenem Intervals-Key
  const ctx = await resolveAthlete(req);
  if ("error" in ctx) return json({ error: ctx.error }, ctx.status, origin);
  const { supabase, userId, apiKey, athleteId } = ctx;

  let days = 90;
  try {
    const body = await req.json();
    if (typeof body?.days === "number") days = Math.min(Math.max(Math.round(body.days), 1), 3650);
  } catch { /* leerer Body ist okay */ }

  const newest = new Date();
  const oldest = new Date(newest.getTime() - days * 86_400_000);
  const url = `https://intervals.icu/api/v1/athlete/${athleteId}/activities` +
    `?oldest=${isoDate(oldest)}&newest=${isoDate(newest)}`;

  const res = await fetch(url, {
    headers: { Authorization: "Basic " + btoa(`API_KEY:${apiKey}`) },
  });
  if (!res.ok) {
    return json({ error: `Intervals.icu antwortet mit ${res.status}`, detail: await res.text() }, 502, origin);
  }

  // deno-lint-ignore no-explicit-any
  const items: any[] = await res.json();
  const rows = items
    .filter((a) => a?.id && a?.start_date)
    .map((a) => ({
      id: String(a.id),
      user_id: userId,
      start_date: a.start_date,
      start_date_local: a.start_date_local ?? null,
      type: a.type ?? null,
      name: a.name ?? null,
      distance_m: a.distance ?? null,
      moving_time_s: a.moving_time ?? null,
      elapsed_time_s: a.elapsed_time ?? null,
      elevation_gain_m: a.total_elevation_gain ?? null,
      avg_hr: a.average_heartrate != null ? Math.round(a.average_heartrate) : null,
      max_hr: a.max_heartrate != null ? Math.round(a.max_heartrate) : null,
      training_load: a.icu_training_load != null ? Math.round(a.icu_training_load) : null,
      avg_speed_ms: a.average_speed ?? null,
      raw: a,
      synced_at: new Date().toISOString(),
    }));

  if (rows.length > 0) {
    const { error } = await supabase.from("activities").upsert(rows, { onConflict: "user_id,id" });
    if (error) return json({ error: "Speichern fehlgeschlagen", detail: error.message }, 500, origin);
  }

  // Wellness (Schlaf, HRV, Ruhepuls, Fitness/Ermüdung) – Fehler hier brechen den Sync nicht ab
  let wellnessCount = 0;
  let wellnessError: string | null = null;
  try {
    const wRes = await fetch(
      `https://intervals.icu/api/v1/athlete/${athleteId}/wellness?oldest=${isoDate(oldest)}&newest=${isoDate(newest)}`,
      { headers: { Authorization: "Basic " + btoa(`API_KEY:${apiKey}`) } },
    );
    if (!wRes.ok) throw new Error(`Intervals ${wRes.status}`);
    // deno-lint-ignore no-explicit-any
    const wItems: any[] = await wRes.json();
    const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
    const wRows = wItems
      .filter((w) => typeof w?.id === "string")
      .map((w) => ({
        user_id: userId,
        date: w.id,
        ctl: num(w.ctl),
        atl: num(w.atl),
        ramp_rate: num(w.rampRate),
        resting_hr: num(w.restingHR) != null ? Math.round(w.restingHR) : null,
        hrv: num(w.hrv),
        sleep_secs: num(w.sleepSecs) != null ? Math.round(w.sleepSecs) : null,
        sleep_score: num(w.sleepScore),
        weight: num(w.weight),
        readiness: num(w.readiness),
        raw: w,
        synced_at: new Date().toISOString(),
      }));
    if (wRows.length > 0) {
      const { error } = await supabase.from("wellness").upsert(wRows, { onConflict: "user_id,date" });
      if (error) throw new Error(error.message);
    }
    wellnessCount = wRows.length;
  } catch (e) {
    wellnessError = e instanceof Error ? e.message : String(e);
  }

  // Leistungswerte (LTHR, HFmax, Schwellenpace) aus dem Intervals-Profil – kommen dort i. d. R. von Garmin
  let zonesImported = false;
  try {
    const aRes = await fetch(`https://intervals.icu/api/v1/athlete/${athleteId}`, {
      headers: { Authorization: "Basic " + btoa(`API_KEY:${apiKey}`) },
    });
    if (aRes.ok) {
      // deno-lint-ignore no-explicit-any
      const athlete: any = await aRes.json();
      // deno-lint-ignore no-explicit-any
      const run = (athlete?.sportSettings ?? []).find((s: any) => Array.isArray(s?.types) && s.types.includes("Run"));
      const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null);
      const imported = {
        lthr: num(run?.lthr),
        max_hr: num(run?.max_hr),
        threshold_pace_ms: num(run?.threshold_pace),
        resting_hr: num(athlete?.icu_resting_hr),
        updated_at: new Date().toISOString(),
      };
      if (imported.lthr || imported.max_hr || imported.threshold_pace_ms) {
        const { error } = await supabase.from("user_settings").upsert(
          { user_id: userId, intervals_athlete: imported },
          { onConflict: "user_id" },
        );
        zonesImported = !error;
      }
    }
  } catch { /* optional */ }

  return json(
    { zones_imported: zonesImported, synced: rows.length, wellness: wellnessCount, wellness_error: wellnessError, oldest: isoDate(oldest), newest: isoDate(newest) },
    200,
    origin,
  );
});
