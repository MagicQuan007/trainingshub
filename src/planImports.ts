// Vom Coach (Claude) vorbereitete Trainingspläne. Die App übernimmt jeden Block einmalig
// in planned_workouts und schickt die Einheiten an Intervals (→ Uhr).
import { callFunction, supabase } from "./supabase";
import { ACTIVE, ACTIVE_KEY, type ProfileKey } from "./profile";
import { estimate, newSection, newStep, toIntervalsText, type Section, type Structure } from "./workout";

type ImportWorkout = { date: string; sport: string; name: string; notes?: string; structure: Structure; replaces?: string }; // replaces: Name einer bestehenden Einheit am selben Tag, die aktualisiert wird
type ImportBatch = { id: string; profile?: ProfileKey; workouts: ImportWorkout[] }; // profile: für wen (Standard: merlin)

const sec = (role: Section["role"], steps: ReturnType<typeof newStep>[], extra: Partial<Section> = {}) =>
  newSection(role, { steps, ...extra });

const BATCHES: ImportBatch[] = [
  {
    // Taper vor dem Gütersloher DJK Halbmarathon (25.10.2026)
    id: "taper-djk-2026",
    workouts: [
      {
        date: "2026-10-21", sport: "Run", name: "Lockerer Lauf zur Sauna (22 km)",
        notes: "Strikt locker: Puls unter 135, auch bergauf – lieber gehen als drücken. Sauna danach max. 2 kurze Gänge (8–10 min, untere Bank), dazwischen viel trinken + Salz (z. B. Isostar Powertab). Abends normal Kohlenhydrate essen.",
        structure: {
          sections: [
            sec("warmup", [newStep({ cue: "ganz ruhig anrollen", kind: "time", minutes: 10, paceFrom: "6:15", paceTo: "6:45" })]),
            sec("main", [newStep({ cue: "locker Puls unter 135", kind: "distance", km: 19.5, paceFrom: "5:50", paceTo: "6:30" })], { title: "Locker" }),
            sec("cooldown", [newStep({ cue: "austrudeln", kind: "time", minutes: 5, paceFrom: "6:30", paceTo: "7:00" })]),
          ],
        },
      },
      {
        date: "2026-10-23", sport: "Run", name: "Locker + 4 Steigerungen",
        notes: "Donnerstag ist Ruhetag (gern 10 min Mobility). Heute nur Beine auflockern – die Steigerungen locker-schnell, nicht hart.",
        structure: {
          sections: [
            sec("warmup", [newStep({ cue: "locker", kind: "time", minutes: 25, paceFrom: "5:40", paceTo: "6:10" })]),
            sec("main", [
              newStep({ cue: "Steigerung bis ca 3:50", kind: "time", minutes: 0, seconds: 20, paceFrom: "3:45", paceTo: "4:05" }),
              newStep({ cue: "gehen oder traben", kind: "time", minutes: 1, seconds: 10 }),
            ], { title: "Steigerungen", repeat: 4 }),
            sec("cooldown", [newStep({ cue: "austrudeln", kind: "time", minutes: 5, paceFrom: "6:00", paceTo: "6:30" })]),
          ],
        },
      },
      {
        date: "2026-10-24", sport: "Run", name: "Vorbelastung: 3× 1 min Renntempo",
        notes: "Startunterlagen/Startnummer checken, Gels + Koffein-Gel einpacken. Abends kohlenhydratreich (Nudeln/Reis), wenig Ballaststoffe, früh ins Bett.",
        structure: {
          sections: [
            sec("warmup", [newStep({ cue: "locker", kind: "time", minutes: 15, paceFrom: "5:40", paceTo: "6:10" })]),
            sec("main", [
              newStep({ cue: "Renntempo", kind: "time", minutes: 1, paceFrom: "4:20", paceTo: "4:25" }),
              newStep({ cue: "locker traben", kind: "time", minutes: 1, paceFrom: "5:45", paceTo: "6:30" }),
            ], { title: "Renntempo", repeat: 3 }),
            sec("cooldown", [newStep({ cue: "austrudeln", kind: "time", minutes: 5, paceFrom: "6:00", paceTo: "6:30" })]),
          ],
        },
      },
    ],
  },
  {
    // Sauna-Lauf an die tatsächliche Strecke angepasst (Garmin-Course, 20,4 km, +93/−233 Hm)
    id: "sauna-route-2026-10-21",
    workouts: [
      {
        date: "2026-10-21", sport: "Run", name: "Lockerer Lauf zur Sauna (20,4 km)", replaces: "Lockerer Lauf zur Sauna (22 km)",
        notes: "Strecke: Oerlinghausen → Sauna, 20,4 km, +93/−233 Hm (Garmin-Course). km 0–3 sanft bergab (−80 m): bewusst bremsen, kurze Schritte. km 6–9 leicht wellig, ab km 10 flach. Puls unter 135. Wasser mit, ab ~1:15 h 1 Gel. Sauna: erst trinken + essen, max. 2 kurze Gänge.",
        structure: {
          sections: [
            sec("warmup", [newStep({ cue: "bergab bremsen", kind: "distance", km: 3, paceFrom: "6:15", paceTo: "6:40" })]),
            sec("main", [newStep({ cue: "locker Puls unter 135", kind: "distance", km: 16.4, paceFrom: "5:55", paceTo: "6:25" })], { title: "Locker" }),
            sec("cooldown", [newStep({ cue: "austrudeln", kind: "distance", km: 1, paceFrom: "6:30", paceTo: "7:00" })]),
          ],
        },
      },
    ],
  },
  {
    // Erholungswoche nach dem DJK-Halbmarathon, feste Termine: Track Tuesday + Speed Saturday (NLG)
    id: "recovery-kw44-2026",
    workouts: [
      {
        date: "2026-10-27", sport: "Run", name: "Track Tuesday (NLG) – 800er kontrolliert",
        notes: "19 Uhr NLG. 2 Tage nach dem Halbmarathon: 4–5 × 800 m bei ~4:15–4:20/km statt Schwelle, Puls unter 165. Ziehen Waden/Oberschenkel noch → nur locker mit der Gruppe, keine Intervalle. Schuh: Rebel.",
        structure: {
          sections: [
            sec("warmup", [newStep({ cue: "einlaufen", kind: "time", minutes: 15, paceFrom: "5:30", paceTo: "6:00" })]),
            sec("main", [
              newStep({ cue: "kontrolliert", kind: "distance", km: 0.8, paceFrom: "4:15", paceTo: "4:20" }),
              newStep({ cue: "traben", kind: "distance", km: 0.4, paceFrom: "6:00", paceTo: "6:45" }),
            ], { title: "800er", repeat: 5 }),
            sec("cooldown", [newStep({ cue: "auslaufen", kind: "time", minutes: 10, paceFrom: "5:45", paceTo: "6:30" })]),
          ],
        },
      },
      {
        date: "2026-10-29", sport: "Run", name: "Locker 35–40 min",
        notes: "Erholung: Puls unter 140, Gespräch muss möglich sein.",
        structure: { sections: [sec("main", [newStep({ cue: "locker Puls unter 140", kind: "time", minutes: 38, paceFrom: "5:45", paceTo: "6:15" })])] },
      },
      {
        date: "2026-10-31", sport: "Run", name: "Speed Saturday (NLG) – ⅔ Umfang",
        notes: "9 Uhr NLG. Programm der Gruppe mitlaufen, aber nur ~⅔ der Wiederholungen und nicht voll ausbelasten (Gefühl 8/10). Abends keine Närrische Nacht / Halloween Track Meeting. Schuh: Rebel.",
        structure: {
          sections: [
            sec("warmup", [newStep({ cue: "einlaufen", kind: "time", minutes: 15, paceFrom: "5:30", paceTo: "6:00" })]),
            sec("main", [
              newStep({ cue: "zügig 8 von 10", kind: "time", minutes: 1, paceFrom: "3:50", paceTo: "4:05" }),
              newStep({ cue: "traben", kind: "time", minutes: 1, seconds: 30 }),
            ], { title: "Speed", repeat: 6 }),
            sec("cooldown", [newStep({ cue: "auslaufen", kind: "time", minutes: 10, paceFrom: "5:45", paceTo: "6:30" })]),
          ],
        },
      },
      {
        date: "2026-11-01", sport: "Run", name: "Langer Lauf locker 13 km",
        notes: "Konsequent locker, Puls unter 140. Schuh: Ghost Trail (oder Bondi, falls gekauft – dann nur ~10 km zum Eingewöhnen).",
        structure: { sections: [sec("main", [newStep({ cue: "locker Puls unter 140", kind: "distance", km: 13, paceFrom: "5:50", paceTo: "6:20" })])] },
      },
    ],
  },
  {
    // Laufgruppe: nach dem Einlaufen Lauf-ABC als Lap-Schritt – Uhr läuft durch, Lap-Taste startet den Hauptteil
    id: "group-abc-2026-10-31",
    workouts: [
      {
        date: "2026-10-31", sport: "Run", name: "Speed Saturday (NLG) – 6 × 1 min", replaces: "Speed Saturday (NLG) – ⅔ Umfang",
        notes: "9 Uhr NLG. Nach dem Einlaufen Lauf-ABC: Uhr weiterlaufen lassen, danach Lap-Taste → Hauptteil startet. Programm der Gruppe, aber nur ~⅔ der Wiederholungen, Gefühl 8/10. Schuh: Rebel.",
        structure: {
          sections: [
            sec("warmup", [
              newStep({ cue: "einlaufen", kind: "time", minutes: 15, paceFrom: "5:30", paceTo: "6:00" }),
              newStep({ cue: "Lauf-ABC", kind: "time", minutes: 10, lap: true }),
            ]),
            sec("main", [
              newStep({ cue: "zügig 8 von 10", kind: "time", minutes: 1, paceFrom: "3:50", paceTo: "4:05" }),
              newStep({ cue: "traben", kind: "time", minutes: 1, seconds: 30 }),
            ], { title: "Speed", repeat: 6 }),
            sec("cooldown", [newStep({ cue: "auslaufen", kind: "time", minutes: 10, paceFrom: "5:45", paceTo: "6:30" })]),
          ],
        },
      },
    ],
  },
  {
    // KW45: zurück in die Basis (hybrid/norwegisch light), Laufgruppe Di + Sa, langer Lauf So
    id: "kw45-2026",
    workouts: [
      {
        date: "2026-11-03", sport: "Run", name: "Track Tuesday (NLG) – 6 × 800 m Sub-Schwelle",
        notes: "19 Uhr NLG. Nach dem Einlaufen Lauf-ABC, dann Lap-Taste. 800er knapp UNTER der Schwelle: 4:20–4:30/km, Puls-Deckel ~168. Fühlt sich „angenehm hart“ an, nie wie ein Rennen – wenn die Gruppe schneller läuft, nicht mitziehen lassen. Schuh: Rebel.",
        structure: {
          sections: [
            sec("warmup", [
              newStep({ cue: "einlaufen", kind: "time", minutes: 15, paceFrom: "5:35", paceTo: "5:10" }),
              newStep({ cue: "Lauf-ABC", kind: "time", minutes: 10, lap: true }),
            ]),
            sec("main", [
              newStep({ cue: "kontrolliert", kind: "distance", km: 0.8, paceFrom: "4:30", paceTo: "4:20" }),
              newStep({ cue: "traben", kind: "distance", km: 0.4, paceFrom: "6:00", paceTo: "5:20" }),
            ], { title: "800er", repeat: 6 }),
            sec("cooldown", [newStep({ cue: "auslaufen", kind: "time", minutes: 10, paceFrom: "6:15", paceTo: "5:35" })]),
          ],
        },
      },
      {
        date: "2026-11-04", sport: "Run", name: "Locker 25 min + 6 Steigerungen",
        notes: "Puls unter 140. Steigerungen locker-schnell, nicht hart.",
        structure: {
          sections: [
            sec("main", [newStep({ cue: "locker", kind: "time", minutes: 25, paceFrom: "5:35", paceTo: "5:10" })]),
            sec("main", [
              newStep({ cue: "steigern", kind: "time", minutes: 0, seconds: 20 }),
              newStep({ cue: "traben", kind: "time", minutes: 1 }),
            ], { title: "Steigerungen", repeat: 6 }),
          ],
        },
      },
      {
        date: "2026-11-07", sport: "Run", name: "Speed Saturday (NLG) – 2 × 10 min Sub-Schwelle",
        notes: "9 Uhr NLG. Lauf-ABC, dann Lap-Taste. 2 × 10 min bei 4:29–4:39/km, Puls unter ~168, sprechen in kurzen Sätzen muss gehen. Macht die Gruppe kurze Sprints: mitlaufen, aber nur ~⅔ der Wiederholungen und bei 8/10.",
        structure: {
          sections: [
            sec("warmup", [
              newStep({ cue: "einlaufen", kind: "time", minutes: 15, paceFrom: "5:35", paceTo: "5:10" }),
              newStep({ cue: "Lauf-ABC", kind: "time", minutes: 10, lap: true }),
            ]),
            sec("main", [
              newStep({ cue: "Sub-Schwelle", kind: "time", minutes: 10, paceFrom: "4:39", paceTo: "4:29" }),
              newStep({ cue: "traben", kind: "time", minutes: 1 }),
            ], { title: "Sub-Schwelle", repeat: 2 }),
            sec("cooldown", [newStep({ cue: "auslaufen", kind: "time", minutes: 10, paceFrom: "6:15", paceTo: "5:35" })]),
          ],
        },
      },
      {
        date: "2026-11-08", sport: "Run", name: "Langer Lauf locker 18 km",
        notes: "Puls unter 140, ruhig. Wasser mit, ab ~75 min 1 Gel testen. Detox-Tag: mittags Süßkartoffelsuppe + Lifechanging Brot, nach dem Lauf Kakao.",
        structure: { sections: [sec("main", [newStep({ cue: "locker Puls unter 140", kind: "distance", km: 18, paceFrom: "5:50", paceTo: "5:20" })])] },
      },
    ],
  },
  {
    // Trainer-Vorgabe NLG: Fuchs-Gruppe, 14 × (400 flott + 400 zügige Pause)
    id: "fuchs-2026-11-03",
    workouts: [
      {
        date: "2026-11-03", sport: "Run", name: "Track Tuesday (NLG) – Fuchs 14 × 400/400", replaces: "Track Tuesday (NLG) – 6 × 800 m Sub-Schwelle",
        notes: "19 Uhr NLG, Fuchs-Gruppe (Vorgabe Trainer). 2 km einlaufen + Lauf-ABC (danach Lap-Taste). 400 m flott in 4:10/km (1:40 pro Runde), 400 m zügige Pause in 4:30–4:35/km (1:48–1:50 pro Runde) – die Pause ist KEIN Traben. Nach 7 Wiederholungen 1 min Trinkpause. Die ersten 3 Runden eher 1:42, damit hinten raus nichts einbricht. Danach auslaufen + locker dehnen. Schuh: Rebel.",
        structure: {
          sections: [
            sec("warmup", [
              newStep({ cue: "einlaufen", kind: "distance", km: 2, paceFrom: "6:00", paceTo: "5:15" }),
              newStep({ cue: "Lauf-ABC", kind: "time", minutes: 10, lap: true }),
            ]),
            sec("main", [
              newStep({ cue: "flott 1:40", kind: "distance", km: 0.4, paceFrom: "4:12", paceTo: "4:08" }),
              newStep({ cue: "zügige Pause 1:49", kind: "distance", km: 0.4, paceFrom: "4:35", paceTo: "4:30" }),
            ], { title: "Fuchs 1–7", repeat: 7 }),
            sec("main", [newStep({ cue: "Trinkpause", kind: "time", minutes: 1 })], { title: "Trinkpause" }),
            sec("main", [
              newStep({ cue: "flott 1:40", kind: "distance", km: 0.4, paceFrom: "4:12", paceTo: "4:08" }),
              newStep({ cue: "zügige Pause 1:49", kind: "distance", km: 0.4, paceFrom: "4:35", paceTo: "4:30" }),
            ], { title: "Fuchs 8–14", repeat: 7 }),
            sec("cooldown", [newStep({ cue: "auslaufen", kind: "time", minutes: 10, paceFrom: "6:30", paceTo: "5:45" })]),
          ],
        },
      },
    ],
  },
  {
    // Rolle Do Mittagspause (ab sofort fest: Mo abends + Do mittags je 60 min Zone 2)
    id: "rolle-2026-11-05",
    workouts: [
      {
        date: "2026-11-05", sport: "Ride", name: "Rolle 60 min locker (Mittagspause)",
        notes: "Zwift, Zone 2: Puls unter 130, unterhalten muss gehen. Keine Rennen/Gruppenfahrten. Grundlage ohne Stoß für Füße und Waden.",
        structure: {
          sections: [
            sec("warmup", [newStep({ cue: "locker einrollen", kind: "time", minutes: 5 })]),
            sec("main", [newStep({ cue: "Zone 2 Puls unter 130", kind: "time", minutes: 50 })]),
            sec("cooldown", [newStep({ cue: "ausrollen", kind: "time", minutes: 5 })]),
          ],
        },
      },
    ],
  },
  {
    // Sa 07.11.: keine NLG (Sohn zum Fußball) – Lauf allein in der Trainingszeit
    id: "solo-2026-11-07",
    workouts: [
      {
        date: "2026-11-07", sport: "Run", name: "Sub-Schwelle solo 2 × 10 min (während Fußball)", replaces: "Speed Saturday (NLG) – 2 × 10 min Sub-Schwelle",
        notes: "Allein, ca. 50 min – passt in die Fußballzeit. Nur wenn HRV morgens > 75 und gut geschlafen: 2 × 10 min bei 4:30–4:40/km, Puls unter ~168, ruhig und rund. Sonst: alles locker 45 min, Puls unter 140. Morgen kommt der lange Lauf.",
        structure: {
          sections: [
            sec("warmup", [newStep({ cue: "einlaufen", kind: "time", minutes: 15, paceFrom: "5:40", paceTo: "5:10" })]),
            sec("main", [
              newStep({ cue: "Sub-Schwelle", kind: "time", minutes: 10, paceFrom: "4:40", paceTo: "4:30" }),
              newStep({ cue: "traben", kind: "time", minutes: 2 }),
            ], { title: "Sub-Schwelle", repeat: 2 }),
            sec("cooldown", [newStep({ cue: "auslaufen", kind: "time", minutes: 10, paceFrom: "6:15", paceTo: "5:35" })]),
          ],
        },
      },
    ],
  },
  {
    // KW46: Erholungswoche (~32 km), langer Lauf 14 km
    id: "kw46-2026",
    workouts: [
      {
        date: "2026-11-09", sport: "Ride", name: "Rolle 60 min locker (abends)",
        notes: "Zwift, Zone 2: Puls unter 130, unterhalten muss gehen. Keine Rennen/Gruppenfahrten.",
        structure: {
          sections: [
            sec("warmup", [newStep({ cue: "locker einrollen", kind: "time", minutes: 5 })]),
            sec("main", [newStep({ cue: "Zone 2 Puls unter 130", kind: "time", minutes: 50 })]),
            sec("cooldown", [newStep({ cue: "ausrollen", kind: "time", minutes: 5 })]),
          ],
        },
      },
      {
        date: "2026-11-10", sport: "Run", name: "Track Tuesday (NLG) – kurz 6 × 400 m",
        notes: "19 Uhr NLG, Erholungswoche: kurz und knackig, nicht ausbelasten. Lauf-ABC, dann Lap-Taste. Gibt der Trainer eine Fuchs-Vorgabe: die gilt, aber nur ~⅔ Umfang. Schuh: Rebel.",
        structure: {
          sections: [
            sec("warmup", [
              newStep({ cue: "einlaufen", kind: "time", minutes: 15, paceFrom: "5:35", paceTo: "5:10" }),
              newStep({ cue: "Lauf-ABC", kind: "time", minutes: 10, lap: true }),
            ]),
            sec("main", [
              newStep({ cue: "zügig", kind: "distance", km: 0.4, paceFrom: "3:55", paceTo: "3:45" }),
              newStep({ cue: "traben", kind: "time", minutes: 1, seconds: 30 }),
            ], { title: "400er", repeat: 6 }),
            sec("cooldown", [newStep({ cue: "auslaufen", kind: "time", minutes: 10, paceFrom: "6:15", paceTo: "5:35" })]),
          ],
        },
      },
      {
        date: "2026-11-11", sport: "Run", name: "Locker 40 min",
        notes: "Puls unter 140. Schuh: ForeverRun.",
        structure: { sections: [sec("main", [newStep({ cue: "locker Puls unter 140", kind: "time", minutes: 40, paceFrom: "5:50", paceTo: "5:15" })])] },
      },
      {
        date: "2026-11-12", sport: "Ride", name: "Rolle 60 min locker (Mittagspause)",
        notes: "Zwift, Zone 2: Puls unter 130, unterhalten muss gehen. Keine Rennen/Gruppenfahrten.",
        structure: {
          sections: [
            sec("warmup", [newStep({ cue: "locker einrollen", kind: "time", minutes: 5 })]),
            sec("main", [newStep({ cue: "Zone 2 Puls unter 130", kind: "time", minutes: 50 })]),
            sec("cooldown", [newStep({ cue: "ausrollen", kind: "time", minutes: 5 })]),
          ],
        },
      },
      {
        date: "2026-11-15", sport: "Run", name: "Langer Lauf locker 14 km",
        notes: "Erholungswoche: ruhig, Puls unter 140. Schuh: Glycerin Max.",
        structure: { sections: [sec("main", [newStep({ cue: "locker Puls unter 140", kind: "distance", km: 14, paceFrom: "5:50", paceTo: "5:20" })])] },
      },
    ],
  },
  {
    // Krafttraining wieder fest im Plan: Mo + Do, erst 2 Wochen Wiedereinstieg
    id: "kraft-kw46-2026",
    workouts: [
      {
        date: "2026-11-09", sport: "WeightTraining", name: "Kraft 6 Uhr – Wiedereinstieg",
        notes: "Wiedereinstieg (2 Wochen): 2 Sätze × 10 Wdh., Gewicht so, dass 2–3 Wdh. Reserve bleiben, saubere Technik vor Last. 1) Kniebeuge (Goblet oder Langhantel) 2) Rumänisches Kreuzheben 3) Bulgarian Split Squat je Bein 4) Wadenheben einbeinig: gestreckt + gebeugt je 12 5) Hüftbrücke einbeinig 6) Seitstütz + Planke je 30–40 s. Danach (ab KW47) schwer & wenige Wdh. – das bringt am meisten für die Laufökonomie.",
        structure: { sections: [] },
      },
      {
        date: "2026-11-12", sport: "WeightTraining", name: "Kraft 6 Uhr – Wiedereinstieg",
        notes: "Wiedereinstieg (2 Wochen): 2 Sätze × 10 Wdh., Gewicht so, dass 2–3 Wdh. Reserve bleiben, saubere Technik vor Last. 1) Kniebeuge (Goblet oder Langhantel) 2) Rumänisches Kreuzheben 3) Bulgarian Split Squat je Bein 4) Wadenheben einbeinig: gestreckt + gebeugt je 12 5) Hüftbrücke einbeinig 6) Seitstütz + Planke je 30–40 s. Zusätzlich: Step-ups auf Bank/Stufe 2 × 8 je Bein. Danach (ab KW47) schwer & wenige Wdh. – das bringt am meisten für die Laufökonomie.",
        structure: { sections: [] },
      },
    ],
  },
  {
    // So 15.11.: Airport Run (Firmenlauf) statt langem Lauf; Sa kurzes Vorbelasten
    id: "airport-run-2026",
    workouts: [
      {
        date: "2026-11-14", sport: "Run", name: "Vorbelastung 20 min + 4 Steigerungen",
        notes: "Locker, Puls unter 140. Steigerungen locker-schnell. Startunterlagen/Startzeit checken.",
        structure: {
          sections: [
            sec("main", [newStep({ cue: "locker", kind: "time", minutes: 20, paceFrom: "5:50", paceTo: "5:15" })]),
            sec("main", [
              newStep({ cue: "steigern", kind: "time", minutes: 0, seconds: 20 }),
              newStep({ cue: "traben", kind: "time", minutes: 1 }),
            ], { title: "Steigerungen", repeat: 4 }),
          ],
        },
      },
      {
        date: "2026-11-15", sport: "Run", name: "Airport Run Paderborn 10 km (Firmenlauf)", replaces: "Langer Lauf locker 14 km",
        notes: "Start ca. 14 Uhr (Vorjahr). Erholungswoche → zügig, aber nicht voll: Ziel ~41–42 min (4:06–4:12/km), Puls bis ~170. Erste 2,5 km über die Landebahn – oft windig, in der Gruppe laufen. Mittags normal essen (Zitronenpasta), letzte Mahlzeit bis ~11 Uhr. Schuh: Rebel.",
        structure: {
          sections: [
            sec("warmup", [newStep({ cue: "einlaufen + 3 Steigerungen", kind: "time", minutes: 15, paceFrom: "5:50", paceTo: "5:15" })]),
            sec("main", [newStep({ cue: "Rennen kontrolliert", kind: "distance", km: 10, paceFrom: "4:12", paceTo: "4:06" })], { title: "Airport Run" }),
            sec("cooldown", [newStep({ cue: "auslaufen", kind: "time", minutes: 15, paceFrom: "6:15", paceTo: "5:35" })]),
          ],
        },
      },
    ],
  },
  {
    // KW50: Entlastungswoche nach Infekt (25.–29.11.), Wiedereinstieg bis 08.12. → Di locker statt Bahn; So Crosslauf
    id: "kw50-2026",
    workouts: [
      {
        date: "2026-12-07", sport: "WeightTraining", name: "Kraft 6 Uhr",
        notes: "Entlastungswoche nach Infekt – Erhaltung: 2 Sätze, ~70 % Last, keine Ausbelastung. Kniebeuge, Rumänisches Kreuzheben, Bulgarian Split Squat, Wadenheben einbeinig, Hüftbrücke, Rumpf.",
        structure: { sections: [] },
      },
      {
        date: "2026-12-07", sport: "Ride", name: "Rolle 60 min locker (abends)",
        notes: "Zwift, Zone 2: Puls unter 130, unterhalten muss gehen. Keine Rennen/Gruppenfahrten.",
        structure: {
          sections: [
            sec("warmup", [newStep({ cue: "locker einrollen", kind: "time", minutes: 5 })]),
            sec("main", [newStep({ cue: "Zone 2 Puls unter 130", kind: "time", minutes: 50 })]),
            sec("cooldown", [newStep({ cue: "ausrollen", kind: "time", minutes: 5 })]),
          ],
        },
      },
      {
        date: "2026-12-08", sport: "Run", name: "Locker 40 min (statt Bahn)",
        notes: "Letzter Tag Wiedereinstieg nach dem Infekt: keine Bahn/Intervalle. Puls unter 140. Ruhepuls ≥ 55 oder HRV < 65 am Morgen → lieber Pause.",
        structure: { sections: [sec("main", [newStep({ cue: "locker Puls unter 140", kind: "time", minutes: 40, paceFrom: "5:50", paceTo: "5:15" })])] },
      },
      {
        date: "2026-12-09", sport: "Run", name: "Locker 45 min + 4 Steigerungen",
        notes: "Puls unter 140. Steigerungen locker-schnell, nicht hart.",
        structure: {
          sections: [
            sec("main", [newStep({ cue: "locker Puls unter 140", kind: "time", minutes: 45, paceFrom: "5:50", paceTo: "5:15" })]),
            sec("main", [
              newStep({ cue: "steigern", kind: "time", minutes: 0, seconds: 20 }),
              newStep({ cue: "traben", kind: "time", minutes: 1 }),
            ], { title: "Steigerungen", repeat: 4 }),
          ],
        },
      },
      {
        date: "2026-12-10", sport: "Ride", name: "Rolle 60 min locker (Mittagspause)",
        notes: "Zwift, Zone 2: Puls unter 130, unterhalten muss gehen. Keine Rennen/Gruppenfahrten.",
        structure: {
          sections: [
            sec("warmup", [newStep({ cue: "locker einrollen", kind: "time", minutes: 5 })]),
            sec("main", [newStep({ cue: "Zone 2 Puls unter 130", kind: "time", minutes: 50 })]),
            sec("cooldown", [newStep({ cue: "ausrollen", kind: "time", minutes: 5 })]),
          ],
        },
      },
      {
        date: "2026-12-12", sport: "Run", name: "Shakeout 20 min + 3 Steigerungen",
        notes: "Vor dem Crosslauf nur Beine wach machen. Startzeit checken (rsv-borgholzhausen.de/weihnachtscross), Trailschuhe einpacken.",
        structure: {
          sections: [
            sec("main", [newStep({ cue: "locker", kind: "time", minutes: 20, paceFrom: "5:50", paceTo: "5:15" })]),
            sec("main", [
              newStep({ cue: "steigern", kind: "time", minutes: 0, seconds: 20 }),
              newStep({ cue: "traben", kind: "time", minutes: 1 }),
            ], { title: "Steigerungen", repeat: 3 }),
          ],
        },
      },
      {
        date: "2026-12-13", sport: "Run", name: "Weihnachts-Crosslauf Borgholzhausen (16 km)",
        notes: "Cup #5 · 2 Runden über den Barenberg, Matsch möglich – Trailschuhe. Erstes Rennen nach dem Infekt: harter Trainingslauf, nicht volle Pulle, Puls möglichst unter ~170. Nur starten, wenn die Morgenwerte stabil sind (Ruhepuls ≤ 52, HRV ≥ 70).",
        structure: {
          sections: [
            sec("warmup", [newStep({ cue: "einlaufen + 3 Steigerungen", kind: "time", minutes: 15, paceFrom: "5:50", paceTo: "5:15" })]),
            sec("main", [newStep({ cue: "Crosslauf kontrolliert hart", kind: "distance", km: 16 })], { title: "Crosslauf" }),
            sec("cooldown", [newStep({ cue: "auslaufen", kind: "time", minutes: 10, paceFrom: "6:15", paceTo: "5:35" })]),
          ],
        },
      },
    ],
  },
  {
    // Ina KW50: zweite Planwoche – Mo Yoga + Kraft, Di Bahn mit der Laufgruppe, Mi + Fr vormittags locker, So lang.
    // v2: ersetzt den ersten Entwurf (falls schon übernommen) per `replaces`
    id: "ina-kw50-2026-v2",
    profile: "partner",
    workouts: [
      {
        date: "2026-12-07", sport: "WeightTraining", name: "Kraft nach Yoga – Einstieg", replaces: "Kraft – Einstieg",
        notes: "Erst 1 h Yoga, danach ca. 1 h Kraft. Einstieg (2–3 Wochen): 2–3 Sätze × 8–10 Wdh., Gewicht so, dass 2–3 Wdh. Reserve bleiben – Technik vor Last. 1) Kniebeuge (Goblet) 2) Rumänisches Kreuzheben 3) Bulgarian Split Squat je Bein 4) Wadenheben einbeinig je 12 5) Hüftbrücke einbeinig 6) Seitstütz + Planke je 30 s. Später schwer & wenige Wdh. – das bringt am meisten für die Laufökonomie.",
        structure: { sections: [] },
      },
      {
        date: "2026-12-08", sport: "Run", name: "Bahn (Laufgruppe): 6 × 800 m Sub-Schwelle", replaces: "Sub-Schwelle: 6 × 800 m",
        notes: "Mit der Laufgruppe, Lauf-ABC, dann Lap-Taste. Erste Qualitätseinheit: knapp unter der Schwelle, „angenehm hart“, nie wie ein Rennen – Puls-Deckel ~160, sonst langsamer. Gibt der Trainer andere Strecken vor: mitmachen, aber im gleichen Gefühl und eher ⅔ des Umfangs. Pausen locker traben.",
        structure: {
          sections: [
            sec("warmup", [
              newStep({ cue: "einlaufen", kind: "time", minutes: 15, paceFrom: "6:30", paceTo: "6:05" }),
              newStep({ cue: "Lauf-ABC", kind: "time", minutes: 10, lap: true }),
            ]),
            sec("main", [
              newStep({ cue: "kontrolliert", kind: "distance", km: 0.8, paceFrom: "5:23", paceTo: "5:13" }),
              newStep({ cue: "traben", kind: "distance", km: 0.4, paceFrom: "6:30", paceTo: "6:10" }),
            ], { title: "800er", repeat: 6 }),
            sec("cooldown", [newStep({ cue: "auslaufen", kind: "time", minutes: 10, paceFrom: "6:45", paceTo: "6:15" })]),
          ],
        },
      },
      {
        date: "2026-12-09", sport: "Run", name: "Vormittags locker 30 min + 6 Steigerungen", replaces: "Locker 35 min + 6 Steigerungen",
        notes: "Vormittags. Locker im Gesprächstempo (Z1) – Tag nach der Bahn. Steigerungen locker-schnell, nicht hart.",
        structure: {
          sections: [
            sec("main", [newStep({ cue: "locker", kind: "time", minutes: 30, paceFrom: "6:30", paceTo: "6:05" })]),
            sec("main", [
              newStep({ cue: "steigern", kind: "time", minutes: 0, seconds: 20 }),
              newStep({ cue: "traben", kind: "time", minutes: 1 }),
            ], { title: "Steigerungen", repeat: 6 }),
          ],
        },
      },
      {
        date: "2026-12-11", sport: "Run", name: "Vormittags locker 30 min",
        notes: "Vormittags. Ganz locker im Gesprächstempo (Z1), Beine frisch halten für den langen Lauf am Sonntag.",
        structure: { sections: [sec("main", [newStep({ cue: "locker", kind: "time", minutes: 30, paceFrom: "6:30", paceTo: "6:05" })])] },
      },
      {
        date: "2026-12-10", sport: "WeightTraining", name: "Kraft – Einstieg",
        notes: "Wie Montag: 2–3 Sätze × 8–10 Wdh. mit 2–3 Wdh. Reserve. Zusätzlich Step-ups auf Bank/Stufe 2 × 8 je Bein.",
        structure: { sections: [] },
      },
      {
        date: "2026-12-13", sport: "Run", name: "Langer Lauf locker 13 km",
        notes: "Konsequent Z1 – Gespräch muss möglich sein. Gern mit ein paar Hügeln, bergauf lieber kurz gehen als drücken. Gute Gelegenheit, nach ~45 min ein Gel zu testen.",
        structure: { sections: [sec("main", [newStep({ cue: "locker Gesprächstempo", kind: "distance", km: 13, paceFrom: "6:45", paceTo: "6:15" })])] },
      },
    ],
  },
];

const doneKey = (id: string) => `th.planImport.${ACTIVE.storePrefix}${id}`;
/** Nur die Blöcke des gerade angezeigten Athleten (eigener Hub oder Coach-Ansicht) */
const myBatches = () => BATCHES.filter((b) => (b.profile ?? "merlin") === ACTIVE_KEY);

let running: { key: ProfileKey; p: Promise<boolean> } | null = null;

/** Übernimmt noch nicht importierte Pläne – nie parallel (sonst doppelte Einträge). */
export function applyPlanImports(): Promise<boolean> {
  // Jeder Block gehört genau einem Profil (myBatches) – Merlins Blöcke landen nie bei Ina und umgekehrt
  if (!ACTIVE.planImports) return Promise.resolve(false);
  // Läuft schon ein Import für diesen Athleten → mitnutzen. Läuft noch einer für den vorherigen (Umschalten in der
  // Coach-Ansicht), bricht der von selbst ab (stale) – danach startet der für den jetzt angezeigten Athleten.
  const key = ACTIVE_KEY;
  if (running?.key === key) return running.p;
  const prev = running?.p ?? Promise.resolve(false);
  const p = prev.catch(() => false).then(async () => {
    if (ACTIVE_KEY !== key) return false;
    const changed = await importBatches(key);
    const cleaned = await removeDuplicates(key);
    return changed || cleaned;
  }).finally(() => { if (running?.p === p) running = null; });
  running = { key, p };
  return p;
}

/** Räumt doppelt importierte Einheiten auf (gleiches Datum + Name): die älteste bleibt, der Rest fliegt auch aus Intervals. */
async function removeDuplicates(key: ProfileKey): Promise<boolean> {
  const stale = () => ACTIVE_KEY !== key; // Athlet gewechselt → Abfragen gingen sonst an den falschen
  const today = new Date().toISOString().slice(0, 10);
  if (stale()) return false;
  const all = myBatches().flatMap((b) => b.workouts).filter((w) => w.date >= today);
  if (!all.length) return false;
  const { data, error } = await supabase.from("planned_workouts").select("id,date,name,created_at")
    .in("date", [...new Set(all.map((w) => w.date))]).order("created_at");
  if (error || !data) return false;
  const names = new Set(all.map((w) => `${w.date}|${w.name}`));
  const seen = new Set<string>();
  let removed = false;
  for (const row of data as { id: string; date: string; name: string }[]) {
    if (stale()) return removed;
    const k = `${row.date}|${row.name}`;
    if (!names.has(k)) continue;
    if (!seen.has(k)) { seen.add(k); continue; }
    await callFunction("intervals-plan", { action: "delete", id: row.id });
    const { error: delErr } = await supabase.from("planned_workouts").delete().eq("id", row.id);
    if (!delErr) removed = true;
  }
  return removed;
}

async function importBatches(key: ProfileKey): Promise<boolean> {
  const stale = () => ACTIVE_KEY !== key; // Athlet gewechselt → Schreibzugriffe gingen sonst an den falschen
  const today = new Date().toISOString().slice(0, 10);
  let changed = false;
  for (const b of myBatches()) {
    if (stale()) return changed;
    try { if (localStorage.getItem(doneKey(b.id)) === "1") continue; } catch { /* ignore */ }
    const todo = b.workouts.filter((w) => w.date >= today);
    let ok = true;
    if (todo.length) {
      const { data: existing, error } = await supabase.from("planned_workouts").select("id,date,name").in("date", todo.map((w) => w.date));
      if (error) continue; // z. B. noch nicht angemeldet → später erneut
      const have = new Set((existing ?? []).map((e) => `${e.date}|${e.name}`));
      for (const w of todo) {
        if (stale()) return changed;
        if (have.has(`${w.date}|${w.name}`)) continue;
        const est = estimate(w.structure, 360);
        const old = w.replaces ? (existing ?? []).find((e) => e.date === w.date && e.name === w.replaces) : undefined;
        if (old) {
          const { error: updErr } = await supabase.from("planned_workouts").update({
            name: w.name, sport: w.sport, notes: w.notes ?? null, structure: w.structure, description: toIntervalsText(w.structure),
            planned_distance_m: est.meters || null, planned_duration_s: est.seconds || null, updated_at: new Date().toISOString(),
          }).eq("id", old.id);
          if (updErr) { ok = false; continue; }
          changed = true;
          await callFunction("intervals-plan", { action: "push", id: old.id });
          continue;
        }
        const { data, error: insErr } = await supabase.from("planned_workouts").insert({
          date: w.date, sport: w.sport, name: w.name, notes: w.notes ?? null,
          structure: w.structure, description: toIntervalsText(w.structure),
          planned_distance_m: est.meters || null, planned_duration_s: est.seconds || null,
        }).select("id").single();
        if (insErr || !data) { ok = false; continue; }
        changed = true;
        await callFunction("intervals-plan", { action: "push", id: data.id });
      }
    }
    if (ok && !stale()) try { localStorage.setItem(doneKey(b.id), "1"); } catch { /* ignore */ }
  }
  return changed;
}
