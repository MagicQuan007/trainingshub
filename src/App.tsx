import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import Login from "./Login";
import Shell from "./Shell";
import { applyProfile, type ProfileKey } from "./profile";

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  // Freischaltung + Profil aus hub_athletes; undefined = lädt, null = nicht freigeschaltet
  const [athlete, setAthlete] = useState<{ userId: string; profile: ProfileKey } | null | undefined>(undefined);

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
    if (!userId) {
      setAthlete(undefined);
      return;
    }
    let alive = true;
    supabase.from("hub_athletes").select("profile").eq("user_id", userId).maybeSingle().then(({ data }) => {
      if (!alive) return;
      if (data?.profile) {
        applyProfile(data.profile as ProfileKey);
        setAthlete({ userId, profile: data.profile as ProfileKey });
      } else {
        setAthlete(null);
      }
    });
    return () => {
      alive = false;
    };
  }, [userId]);

  if (!ready || (session && (athlete === undefined || (athlete && athlete.userId !== session.user.id)))) {
    return <div className="center muted">Lädt …</div>;
  }
  if (session && !athlete) {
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
  // key: Profilwechsel (Ab-/Anmelden auf einem Gerät) baut den Hub komplett neu auf
  return session ? <Shell key={session.user.id} session={session} /> : <Login />;
}
