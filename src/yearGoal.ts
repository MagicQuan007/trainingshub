/** Jahresziele Laufumfang (km) mit Monatsplan */
export type YearGoal = { year: number; totalKm: number; monthsKm: number[]; notes: string[] };

export const MERLIN_YEAR_GOALS: YearGoal[] = [
  {
    year: 2027,
    totalKm: 2500,
    // Jan–Feb Aufbau, Mär–Apr Hermannslauf (25.04.), Mai Erholung, Jun–Sep Hauptblock, Okt–Dez halten
    monthsKm: [160, 160, 200, 200, 170, 240, 245, 245, 240, 220, 210, 210],
    notes: [
      "Max. +10 % pro Woche, jede 4. Woche leichter",
      "~80 % der km locker – mehr km über einen 4./5. lockeren Lauf",
      "Jun–Sep ist der Schlüssel: ~240 km/Monat",
    ],
  },
];

export let YEAR_GOALS: YearGoal[] = MERLIN_YEAR_GOALS;
export function setYearGoals(goals: YearGoal[]) {
  YEAR_GOALS = goals;
}

export const MONTHS = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];

export const daysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate();

/** Soll-km kumuliert bis einschließlich Tag `d` (anteilig im laufenden Monat) */
export function targetToDate(goal: YearGoal, d: Date) {
  if (d.getFullYear() < goal.year) return 0;
  if (d.getFullYear() > goal.year) return goal.totalKm;
  const m = d.getMonth();
  const full = goal.monthsKm.slice(0, m).reduce((s, x) => s + x, 0);
  return full + goal.monthsKm[m] * (d.getDate() / daysInMonth(goal.year, m));
}

/** km pro Woche, die bis Jahresende noch nötig sind */
export function neededPerWeek(goal: YearGoal, doneKm: number, d: Date) {
  const end = new Date(goal.year, 11, 31, 23, 59);
  const daysLeft = Math.max(1, (end.getTime() - d.getTime()) / 86_400_000);
  return Math.max(0, goal.totalKm - doneKm) / (daysLeft / 7);
}
