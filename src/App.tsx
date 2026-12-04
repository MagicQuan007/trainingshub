import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { setActingAthlete, supabase } from "./supabase";
import Login from "./Login";
import Shell from "./Shell";
import { applyProfile, type ProfileKey } from "./profile";

export type HubAthlete = { userId: string; profile: ProfileKey; name: string; own: boolean };

const ACTING_KEY = "th.acting";

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  // Freischaltung aus hub_athletes: eigene Zeile + Athleten, die man coacht. undefined = lädt, null = nicht freigeschaltet
  const [athletes, setAthletes] = useState<HubAthlete[] | null | undefined>(undefined);
  const [acting, setActing] = useState<HubAthlete | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id ?? null;
  useEffect(() => {
    setAthletes(undefined);
    setActing(null);
    if (!userId) return;
    let alive = true;
    supabase.from("hub_athletes").select("user_id,profile,display_name,coach_id").then(({ data }) => {
      if (!alive) return;
      const rows = (data ?? []) as { user_id: string; profile: ProfileKey; display_name: string | null; coach_id: string | null }[];
      const self = rows.find((r) => r.user_id === userId);
      if (!self) {
        setAthletes(null);
        return;
      }
      const list: HubAthlete[] = [
        { userId, profile: self.profile, name: self.display_name ?? "Ich", own: true },
        ...rows.filter((r) => r.user_id !== userId && r.coach_id === userId)
          .map((r) => ({ userId: r.user_id, profile: r.profile, name: r.display_name ?? "Athlet", own: false })),
      ];
      setAthletes(list);
      let saved: string | null = null;
      try { saved = localStorage.getItem(ACTING_KEY); } catch { /* ignore */ }
      switchTo(list.find((a) => a.userId === saved) ?? list[0], userId);
    });
    return () => {
      alive = false;
    };
  }, [userId]);

  /** Profil + Datenbereich synchron umstellen, dann den Hub neu aufbauen */
  function switchTo(a: HubAthlete, own = userId!) {
    applyProfile(a.profile);
    setActingAthlete(own, a.userId);
    try { localStorage.setItem(ACTING_KEY, a.userId); } catch { /* ignore */ }
    setActing(a);
  }

  if (!ready || (session && athletes === undefined)) return <div className="center muted">Lädt …</div>;
  if (session && !athletes) {
    return (
      <div className="center">
        <div className="login-card" style={{ display: "grid", gap: 12 }}>
          <p>Dieser Bereich ist privat.</p>
          <a href={import.meta.env.BASE_URL + "crew.html"}><button>Zum Runcrew-Kalender</button></a>
          <button className="link-btn" onClick={() => supabase.auth.signOut()}>Abmelden</button>
        </div>
      </div>
    );
  }
  if (!session) return <Login />;
  if (!acting || !athletes) return <div className="center muted">Lädt …</div>;
  // key: Wechsel des angezeigten Athleten baut den Hub komplett neu auf (kein Mischen alter Zustände)
  return <Shell key={acting.userId} session={session} athletes={athletes} acting={acting} onSwitch={(a) => switchTo(a)} />;
}
