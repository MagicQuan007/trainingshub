// Gemeinsame Prüfung für die Intervals-Functions:
// Nutzer muss eingeloggt UND als Hub-Athlet freigeschaltet sein. Jeder Athlet nutzt seinen eigenen
// Intervals-Key (Supabase-Secret, dessen Name in hub_athletes.intervals_key_env steht).
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

export type AthleteCtx = {
  supabase: SupabaseClient;
  userId: string;
  apiKey: string;
  athleteId: string;
};

export async function resolveAthlete(req: Request): Promise<AthleteCtx | { error: string; status: number }> {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return { error: "Nicht eingeloggt", status: 401 };

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } },
  );
  const { data: userData, error: userError } = await supabase.auth.getUser(token);
  if (userError || !userData.user) return { error: "Session ungültig", status: 401 };

  // RLS: liefert nur die eigene Zeile – keine Zeile = nicht freigeschaltet
  const { data: athlete } = await supabase
    .from("hub_athletes")
    .select("intervals_key_env")
    .eq("user_id", userData.user.id)
    .maybeSingle();
  if (!athlete) return { error: "Keine Berechtigung", status: 403 };

  const keyEnv = String(athlete.intervals_key_env ?? "INTERVALS_API_KEY");
  if (!/^INTERVALS_API_KEY[A-Z0-9_]*$/.test(keyEnv)) return { error: "Ungültige Key-Zuordnung", status: 500 };
  const apiKey = Deno.env.get(keyEnv);
  if (!apiKey) return { error: `${keyEnv} ist in Supabase nicht gesetzt`, status: 500 };

  // Feste Athleten-ID gilt nur für den Standard-Key; alle anderen Keys nutzen "0" = Athlet des Keys
  const athleteId = keyEnv === "INTERVALS_API_KEY" ? (Deno.env.get("INTERVALS_ATHLETE_ID") ?? "0") : "0";
  return { supabase, userId: userData.user.id, apiKey, athleteId };
}
