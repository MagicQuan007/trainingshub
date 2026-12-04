// Athleten-Profile: Wer eingeloggt ist, bestimmt Saisonplan, Ziele, Zonen-Startwerte und Wochenstruktur.
// Welches Profil ein Login nutzt, steht in der Tabelle hub_athletes (Freischaltung per SQL-Editor).
import {
  MERLIN_RACES, MERLIN_SEASON, MERLIN_SETTINGS, MERLIN_STYLE, W,
  setCoachProfile, type CoachSettings, type PlanWeek, type SeasonRace, type WeekStyle,
} from "./coach";
import { MERLIN_SEED_RACES, setRaceProfile, type SeedRace } from "./race";
import { MERLIN_YEAR_GOALS, setYearGoals, type YearGoal } from "./yearGoal";

export type ProfileKey = "merlin" | "partner";

export type AthleteProfile = {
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

// ---------------------------------------------------------------- Partnerin: Hermannslauf 2027 in 2:59

const HERMANN_TARGET_S = 2 * 3600 + 59 * 60; // Ø 5:45/km auf 31,1 km Trail

/**
 * Ausgangslage 25–40 km/Woche. 3:1-Rhythmus, +2–3 km/Woche, Peak ≈ 46 km,
 * längster Lauf 25 km vier Wochen vor dem Rennen, 2 Wochen Tapering.
 */
const PARTNER_SEASON: PlanWeek[] = [
  W("2026-11-30", "base", 28, 12, true, "Einstieg in den Plan: alles locker, Zonen aus Garmin prüfen"),
  W("2026-12-07", "base", 30, 13),
  W("2026-12-14", "base", 32, 14),
  W("2026-12-21", "base", 26, 12, true, "Weihnachten – flexibel"),
  W("2026-12-28", "base", 33, 15),
  W("2027-01-04", "base", 35, 16),
  W("2027-01-11", "base", 28, 13, true),
  W("2027-01-18", "build", 37, 17),
  W("2027-01-25", "build", 39, 18),
  W("2027-02-01", "build", 41, 19),
  W("2027-02-08", "build", 32, 14, true),
  W("2027-02-15", "specific", 41, 20),
  W("2027-02-22", "specific", 43, 21),
  W("2027-03-01", "specific", 44, 22, false, "Long Run auf dem Hermannsweg"),
  W("2027-03-08", "specific", 34, 16, true),
  W("2027-03-15", "specific", 45, 23, false, "Langer Lauf mit Höhenmetern auf dem Hermannsweg"),
  W("2027-03-22", "specific", 46, 24, false, "Generalprobe: Longrun mit Renntempo-Blöcken"),
  W("2027-03-29", "specific", 46, 25, false, "Spitzenwoche: längster Lauf vor dem Rennen"),
  W("2027-04-05", "specific", 34, 16, true),
  W("2027-04-12", "taper", 32, 16),
  W("2027-04-19", "race", 20, 31, false, "So: Hermannslauf"),
  W("2027-04-26", "recover", 16, 8, true),
];

const PARTNER: AthleteProfile = {
  season: PARTNER_SEASON,
  races: [
    { key: "hermann", name: "Hermannslauf", date: "2027-04-25", detail: "31,1 km Trail · +510/−710 Hm · Ziel 2:59:00", primary: true },
  ],
  // Platzhalter – werden beim Sync durch LTHR/Schwellenpace aus Garmin (via Intervals) ersetzt
  settings: {
    lt1Hr: 151,
    lt2Hr: 168,
    lt1Pace: 385, // 6:25
    lt2Pace: 330, // 5:30
    vo2Pace: 300, // 5:00
    model: "hybrid",
  },
  style: {
    roller: false,
    groupTrack: false,
    strengthName: "Kraft",
    strengthPerWeek: 2,
    goalRace: { name: "Hermannslauf", targetLabel: "2:59:00", targetS: HERMANN_TARGET_S, paceFrom: "5:55", paceTo: "5:40", trailPaceLabel: "5:45" },
    raceBlockMinLongKm: 22,
    secondQualityMinKm: 36, // darunter: 1 Qualitätseinheit + langer Lauf, Rest locker
    trackReps: 6,
    easyMinKm: 4,
    easySkipBelowKm: 3,
  },
  seedRaces: MERLIN_SEED_RACES
    .filter((r) => r.key === "hermann")
    .map((r) => ({ ...r, settings: { targetTimeS: HERMANN_TARGET_S, aidStations: true, priority: "A" as const } })),
  yearGoals: [],
  fuelChips: [{ label: "Hermannslauf 2:59", minutes: 179 }],
  detox: false,
  planImports: false,
  storePrefix: "p.",
};

const PROFILES: Record<ProfileKey, AthleteProfile> = { merlin: MERLIN, partner: PARTNER };

export let ACTIVE: AthleteProfile = MERLIN;

/** Muss vor dem ersten Rendern des Hubs laufen */
export function applyProfile(key: ProfileKey) {
  ACTIVE = PROFILES[key] ?? MERLIN;
  setCoachProfile({ season: ACTIVE.season, races: ACTIVE.races, settings: ACTIVE.settings, style: ACTIVE.style });
  setRaceProfile(ACTIVE.seedRaces, ACTIVE.storePrefix);
  setYearGoals(ACTIVE.yearGoals);
}
