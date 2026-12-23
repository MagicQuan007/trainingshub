// Athleten-Profile: Wer eingeloggt ist, bestimmt Saisonplan, Ziele, Zonen-Startwerte und Wochenstruktur.
// Welches Profil ein Login nutzt, steht in der Tabelle hub_athletes (Freischaltung per SQL-Editor).
import {
  MERLIN_RACES, MERLIN_SEASON, MERLIN_SETTINGS, MERLIN_STYLE, W,
  setCoachProfile, type CoachSettings, type PlanWeek, type SeasonRace, type WeekStyle,
} from "./coach";
import { MERLIN_SEED_RACES, setRaceProfile, type SeedRace } from "./race";
import { MERLIN_YEAR_GOALS, setYearGoals, type YearGoal } from "./yearGoal";

export type ProfileKey = "merlin" | "partner";

/** HF-Bereiche, wie sie auf der Garmin-Uhr eingestellt sind (nur Anzeige, zum Wiederfinden) */
export type WatchZones = { basis: string; /** Bezugswert in bpm (HFmax oder LSHF) */ ref: number; zones: { name: string; fromPct: number; toPct: number }[] };

export type AthleteProfile = {
  watchZones?: WatchZones;
  season: PlanWeek[];
  races: SeasonRace[];
  settings: CoachSettings;
  style: WeekStyle;
  seedRaces: SeedRace[];
  yearGoals: YearGoal[];
  /** Schnellwahl im Fuel-Tab: Belastungsdauer in Minuten */
  fuelChips: { label: string; minutes: number }[];
  /** Detox-Programm & Rezepte aus Merlins Kochbuch */
  detox: boolean;
  /** Vom Coach vorbereitete Trainingsblöcke (planImports.ts) automatisch übernehmen */
  planImports: boolean;
  storePrefix: string;
};

// ---------------------------------------------------------------- Merlin (bisheriger Stand, unverändert)

const MERLIN: AthleteProfile = {
  season: MERLIN_SEASON,
  races: MERLIN_RACES,
  settings: MERLIN_SETTINGS,
  style: MERLIN_STYLE,
  seedRaces: MERLIN_SEED_RACES,
  yearGoals: MERLIN_YEAR_GOALS,
  fuelChips: [
    { label: "Hermannslauf 2:20", minutes: 140 },
    { label: "Rennsteig ~8 h", minutes: 480 },
  ],
  detox: true,
  planImports: true,
  storePrefix: "",
};

// ---------------------------------------------------------------- Partnerin: Hermannslauf 2027 in 2:45

const HERMANN_TARGET_S = 2 * 3600 + 45 * 60; // Ø 5:18/km auf 31,1 km Trail

/**
 * Ausgangslage 25–40 km/Woche, Wiedereinstieg ab 28.12. mit 24 km. 3:1-Rhythmus, Peak ≈ 48 km,
 * längster Lauf 25 km vier Wochen vor dem Rennen, 2 Wochen Tapering.
 */
const PARTNER_SEASON: PlanWeek[] = [
  W("2026-11-30", "base", 28, 12, true, "Einstieg in den Plan: alles locker, Zonen aus Garmin prüfen"),
  W("2026-12-07", "base", 30, 13),
  W("2026-12-14", "base", 32, 14),
  W("2026-12-21", "base", 26, 12, true, "Weihnachten – flexibel"),
  // Neu aufgesetzt 23.12.2026: KW 51/52 fast ohne Lauftraining (CTL 16) → Wiedereinstieg, dann +~10 %/Woche
  W("2026-12-28", "base", 24, 12, true, "Wiedereinstieg nach der Pause: alles locker, Puls B1–B2"),
  W("2027-01-04", "base", 28, 13),
  W("2027-01-11", "base", 22, 11, true),
  W("2027-01-18", "base", 30, 14),
  W("2027-01-25", "build", 33, 15),
  W("2027-02-01", "build", 36, 16),
  W("2027-02-08", "build", 28, 13, true),
  W("2027-02-15", "specific", 39, 18),
  W("2027-02-22", "specific", 42, 20),
  W("2027-03-01", "specific", 44, 21, false, "Long Run auf dem Hermannsweg"),
  W("2027-03-08", "specific", 34, 15, true),
  W("2027-03-15", "specific", 46, 23, false, "Langer Lauf mit Höhenmetern auf dem Hermannsweg"),
  W("2027-03-22", "specific", 48, 24, false, "Generalprobe: Longrun mit Renntempo-Blöcken"),
  W("2027-03-29", "specific", 48, 25, false, "Spitzenwoche: längster Lauf vor dem Rennen"),
  W("2027-04-05", "specific", 35, 16, true),
  W("2027-04-12", "taper", 32, 16),
  W("2027-04-19", "race", 20, 31, false, "So: Hermannslauf"),
  W("2027-04-26", "recover", 16, 8, true),
];

const PARTNER: AthleteProfile = {
  season: PARTNER_SEASON,
  races: [
    { key: "hermann", name: "Hermannslauf", date: "2027-04-25", detail: "31,1 km Trail · +510/−710 Hm · Ziel 2:45:00", primary: true },
  ],
  // Garmin (23.12.2026): HFmax 191, LSHF 183, Ruhe-HF 71, Bereiche nach % LSHF. LT1 = Beginn Garmin-Bereich 3 (89 % LSHF)
  settings: {
    lt1Hr: 163,
    lt2Hr: 183,
    lt1Pace: 355, // 5:55
    lt2Pace: 305, // 5:05
    vo2Pace: 280, // 4:40
    model: "hybrid",
  },
  style: {
    roller: false,
    groupTrack: true, // Di Bahn mit der Laufgruppe
    strengthName: "Kraft (nach Yoga)", // Mo: 1 h Yoga, danach ~1 h Kraft
    strengthPerWeek: 2,
    goalRace: { name: "Hermannslauf", targetLabel: "2:45:00", targetS: HERMANN_TARGET_S, paceFrom: "5:30", paceTo: "5:10", trailPaceLabel: "5:20" },
    raceBlockMinLongKm: 22,
    secondQualityMinKm: 99, // nur 1 harte Einheit (Di Bahn) – Sa ist kein Lauftag; Renntempo über Long-Run-Blöcke
    trackReps: 6,
    easyMinKm: 4,
    easySkipBelowKm: 3,
    secondEasyDay: 4, // Fr vormittags hat sie sicher Zeit (Mi ebenfalls vormittags)
  },
  seedRaces: MERLIN_SEED_RACES
    .filter((r) => r.key === "hermann")
    .map((r) => ({ ...r, settings: { targetTimeS: HERMANN_TARGET_S, aidStations: true, priority: "A" as const } })),
  yearGoals: [],
  fuelChips: [{ label: "Hermannslauf 2:45", minutes: 165 }],
  watchZones: {
    basis: "% LSHF",
    ref: 183,
    zones: [
      { name: "B1 Warm up", fromPct: 64, toPct: 84 },
      { name: "B2 Leicht", fromPct: 85, toPct: 88 },
      { name: "B3 Moderat", fromPct: 89, toPct: 93 },
      { name: "B4 Intensiv", fromPct: 94, toPct: 98 },
      { name: "B5 Maximal", fromPct: 99, toPct: 104 },
    ],
  },
  detox: false,
  planImports: true,
  storePrefix: "p.",
};

const PROFILES: Record<ProfileKey, AthleteProfile> = { merlin: MERLIN, partner: PARTNER };

export let ACTIVE: AthleteProfile = MERLIN;
export let ACTIVE_KEY: ProfileKey = "merlin";

/** Muss vor dem ersten Rendern des Hubs laufen */
export function applyProfile(key: ProfileKey) {
  ACTIVE = PROFILES[key] ?? MERLIN;
  ACTIVE_KEY = PROFILES[key] ? key : "merlin";
  setCoachProfile({ season: ACTIVE.season, races: ACTIVE.races, settings: ACTIVE.settings, style: ACTIVE.style });
  setRaceProfile(ACTIVE.seedRaces, ACTIVE.storePrefix);
  setYearGoals(ACTIVE.yearGoals);
}
