import { useEffect, useMemo, useState } from "react";
import { supabase } from "./supabase";
import { isRun } from "./format";
import { daysInMonth, MONTHS, neededPerWeek, targetToDate, YEAR_GOALS } from "./yearGoal";

type Row = { start_date: string; start_date_local: string | null; type: string | null; distance_m: number | null };

const fmt = (n: number) => Math.round(n).toLocaleString("de-DE");

export default function YearGoalCard({ refreshKey }: { refreshKey: number }) {
  const today = new Date();
  const thisYear = today.getFullYear();
  // Laufendes Jahr verfolgen – oder das kommende als Vorschau zeigen
  const goal = YEAR_GOALS.find((g) => g.year === thisYear) ?? YEAR_GOALS.find((g) => g.year === thisYear + 1);
  const preview = !!goal && goal.year > thisYear;

  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("activities")
        .select("start_date,start_date_local,type,distance_m")
        .gte("start_date", new Date(thisYear, 0, 1).toISOString())
        .order("start_date", { ascending: true })
        .limit(2000);
      setRows(data ?? []);
      setLoading(false);
    })();
  }, [refreshKey, thisYear]);

  const monthly = useMemo(() => {
    const m = Array(12).fill(0) as number[];
    for (const r of rows) {
      if (!isRun(r.type)) continue;
      const d = new Date(r.start_date_local ?? r.start_date);
      if (d.getFullYear() !== thisYear) continue;
      m[d.getMonth()] += (r.distance_m ?? 0) / 1000;
    }
    return m;
  }, [rows, thisYear]);

  if (!goal) return null;
  const done = monthly.reduce((s, x) => s + x, 0);

  if (preview) {
    return (
      <section className="card">
        <div className="card-head">
          <h2>Jahresziel {goal.year}</h2>
          <span className="tag run">{fmt(goal.totalKm)} km</span>
        </div>
        <p className="muted" style={{ margin: "0 0 12px" }}>
          Start am 01.01.{goal.year} · Ø {fmt(goal.totalKm / 52)} km/Woche
          {!loading && ` · ${thisYear} bisher: ${fmt(done)} km`}
        </p>
        <PlanTable goal={goal} />
        <Notes notes={goal.notes} />
      </section>
    );
  }

  const soll = targetToDate(goal, today);
  const diff = done - soll;
  const perWeek = neededPerWeek(goal, done, today);
  const m = today.getMonth();
  const monthSoll = goal.monthsKm[m] * (today.getDate() / daysInMonth(goal.year, m));

  return (
    <section className="card">
      <div className="card-head">
        <h2>Jahresziel {goal.year}</h2>
        <span className="tag run">{fmt(goal.totalKm)} km</span>
      </div>
      {loading ? (
        <p className="muted">Lädt …</p>
      ) : (
        <>
          <div className="progress-row">
            <strong>{fmt(done)} km</strong>
            <span className="muted">von {fmt(goal.totalKm)} · Soll heute {fmt(soll)}</span>
          </div>
          <div className="progress goal-progress">
            <div style={{ width: `${Math.min(100, (done / goal.totalKm) * 100)}%` }} />
            <span className="goal-marker" style={{ left: `${Math.min(100, (soll / goal.totalKm) * 100)}%` }} />
          </div>
          <p style={{ margin: "0 0 14px" }}>
            <span className={diff >= 0 ? "goal-ok" : "goal-behind"}>
              {diff >= 0 ? "+" : "−"}{fmt(Math.abs(diff))} km {diff >= 0 ? "voraus" : "hinter Plan"}
            </span>
            <span className="muted"> · {MONTHS[m]}: {fmt(monthly[m])} von {fmt(goal.monthsKm[m])} km (Soll heute {fmt(monthSoll)}) · nötig: {fmt(perWeek)} km/Woche</span>
          </p>
          <PlanTable goal={goal} actual={monthly} currentMonth={m} />
          <Notes notes={goal.notes} />
        </>
      )}
    </section>
  );
}

function PlanTable({ goal, actual, currentMonth }: { goal: (typeof YEAR_GOALS)[number]; actual?: number[]; currentMonth?: number }) {
  const max = Math.max(...goal.monthsKm, ...(actual ?? []));
  return (
    <table className="splits goal-table">
      <thead>
        <tr>
          <th>Monat</th>
          <th>Plan</th>
          <th>km/Wo</th>
          {actual && <th>Ist</th>}
          <th aria-hidden="true" />
        </tr>
      </thead>
      <tbody>
        {goal.monthsKm.map((p, i) => {
          const ist = actual?.[i];
          const show = actual && currentMonth != null && i <= currentMonth;
          const perWeek = p / (daysInMonth(goal.year, i) / 7);
          return (
            <tr key={i} className={i === currentMonth ? "goal-current" : ""}>
              <td>{MONTHS[i]}</td>
              <td>{p}</td>
              <td className="muted">{Math.round(perWeek)}</td>
              {actual && (
                <td className={show && i < currentMonth! ? (ist! >= p ? "goal-ok" : "goal-behind") : ""}>
                  {show ? fmt(ist!) : "–"}
                </td>
              )}
              <td style={{ width: "35%" }}>
                <div className="goal-bar">
                  <div className="goal-bar-plan" style={{ width: `${(p / max) * 100}%` }} />
                  {show && <div className="goal-bar-ist" style={{ width: `${(ist! / max) * 100}%` }} />}
                </div>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function Notes({ notes }: { notes: string[] }) {
  return (
    <ul className="muted goal-notes">
      {notes.map((n) => (
        <li key={n}>{n}</li>
      ))}
    </ul>
  );
}
