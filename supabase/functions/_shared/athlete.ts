// Gemeinsame Prüfung für die Intervals-Functions:
// Nutzer muss eingeloggt UND als Hub-Athlet freigeschaltet sein. Jeder Athlet nutzt seinen eigenen
// Intervals-Key (Supabase-Secret, dessen Name in hub_athletes.intervals_key_env steht).
// Coach-Ansicht: Body-Feld `athlete_id` → handelt für diesen Athleten, wenn der Aufrufer dort als coach_id eingetragen ist.
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

export type AthleteCtx = {
  /** Client für alle DB-Zugriffe; Abfragen immer zusätzlich auf user_id = userId einschränken */
  supabase: SupabaseClient;
  /** Athlet, dessen Daten gelesen/geschrieben werden */
  userId: string;
  apiKey: string;
  athleteId: string;
};

export async function resolveAthlete(req: Request): Promise<AthleteCtx | { error: string; status: number }> {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return { error: "Nicht eingeloggt", status: 401 };

  const url = Deno.env.get("SUPABASE_URL")!;
  const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser(token);
  if (userError || !userData.user) return { error: "Session ungültig", status: 401 };
  const callerId = userData.user.id;

  let target = callerId;
  try {
    const body = await req.clone().json();
    if (typeof body?.athlete_id === "string" && body.athlete_id) target = body.athlete_id;
  } catch { /* kein/leerer Body */ }

  // Aufrufer muss selbst freigeschaltet sein
  const { data: self } = await userClient.from("hub_athletes").select("intervals_key_env").eq("user_id", callerId).maybeSingle();
  if (!self) return { error: "Keine Berechtigung", status: 403 };

  let keyEnvRaw = self.intervals_key_env;
  let supabase: SupabaseClient = userClient;
  if (target !== callerId) {
    // RLS liefert die Zeile nur, wenn der Aufrufer dort als Coach eingetragen ist
    const { data: coached } = await userClient
      .from("hub_athletes").select("intervals_key_env").eq("user_id", target).eq("coach_id", callerId).maybeSingle();
    if (!coached) return { error: "Keine Coach-Berechtigung für diesen Athleten", status: 403 };
    keyEnvRaw = coached.intervals_key_env;
    // Sync schreibt Aktivitäten/Wellness des Athleten → Service-Client, Abfragen sind in den Functions auf userId begrenzt
    supabase = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  }

  const keyEnv = String(keyEnvRaw ?? "INTERVALS_API_KEY");
  if (!/^INTERVALS_API_KEY[A-Z0-9_]*$/.test(keyEnv)) return { error: "Ungültige Key-Zuordnung", status: 500 };
  const apiKey = Deno.env.get(keyEnv);
  if (!apiKey) return { error: `${keyEnv} ist in Supabase nicht gesetzt`, status: 500 };

  // Feste Athleten-ID gilt nur für den Standard-Key; alle anderen Keys nutzen "0" = Athlet des Keys
  const athleteId = keyEnv === "INTERVALS_API_KEY" ? (Deno.env.get("INTERVALS_ATHLETE_ID") ?? "0") : "0";
  return { supabase, userId: target, apiKey, athleteId };
}
