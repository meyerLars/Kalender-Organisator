// Datenmodell laut docs/ANFORDERUNGEN.md, Abschnitt 3 (schemaVersion 1).
// Alle Datumswerte sind ISO-Strings YYYY-MM-DD. Die Prüfung beim Import folgt in M1 (zod).

export type IsoDatum = string

export type Wochentag = 0 | 1 | 2 | 3 | 4 | 5 | 6

export type AbstandEinheit = 'arbeitstage' | 'kalendertage'

export interface Abstand {
  wert: number
  einheit: AbstandEinheit
}

export interface Gewichte {
  tageslast: number
  personenlast: number
  nachbartage: number
  sitzungstag: number
  pufferFehlt: number
  verschiebung: number
}

export interface Einstellungen {
  arbeitstage: Wochentag[]
  bundesland: string
  feiertageBeruecksichtigen: boolean
  warnSchwelleProTag: number
  maxEintraegeProTag: number
  maxEintraegeProPersonUndTag: number
  standardMindestabstand: Abstand
  suchHorizontArbeitstage: number
  mindestPufferArbeitstage: number
  gewichte: Gewichte
}

export interface Person {
  id: string
  name: string
  rolle: string
}

export interface Abwesenheit {
  personId: string
  von: IsoDatum
  /** inklusive */
  bis: IsoDatum
  grund: string
}

export interface SlotSerie {
  id: string
  name: string
  termineBekannt: IsoDatum[]
  /**
   * true = termineBekannt ist vollständig gepflegt; dann dürfen Slot-Einträge auf jeden Serientermin wandern.
   * Fehlt oder false: Slot-Einträge gelten als fest (ENTSCHEIDUNGEN E9).
   */
  gepflegt?: boolean
  hinweis?: string
}

export interface Gremium {
  id: string
  name: string
  farbe: string
  istZiel?: boolean
}

export type UnterlagenStatus =
  | 'entwurf'
  | 'final-check'
  | 'freigabe-ausstehend'
  | 'freigegeben'
  | 'versendet'
  | 'zurueckgewiesen'

export interface HistorieEintrag {
  zeitpunkt: string
  von: UnterlagenStatus | null
  nach: UnterlagenStatus
  version: string | null
  kommentar: string | null
}

export interface Unterlage {
  id: string
  gremiumId: string
  titel: string
  version: string | null
  status: UnterlagenStatus | null
  ablageLink: string | null
  historie: HistorieEintrag[]
}

export type EintragArt = 'sitzung' | 'aufgabe' | 'freigabe' | 'frist'

export interface Eintrag {
  id: string
  gremiumId: string
  titel: string
  art: EintragArt
  start: IsoDatum
  /** null = eintägig */
  ende: IsoDatum | null
  /** nur Anzeige */
  uhrzeit: string | null
  fix: boolean
  beteiligte: string[]
  unterlageId: string | null
  station: string | null
  /** id einer SlotSerie */
  slot: string | null
  erledigt: boolean
  notiz: string | null
}

export interface Abhaengigkeit {
  von: string
  nach: string
  mindestabstand: Abstand
  quelle: 'vermutet' | 'bestaetigt'
  hinweis?: string
}

export interface PlanMeta {
  titel: string
  quelle?: string
  vertraulich?: boolean
  hinweis?: string
}

export interface Plan {
  schemaVersion: 1
  meta: PlanMeta
  einstellungen: Einstellungen
  personen: Person[]
  abwesenheiten: Abwesenheit[]
  slotSerien: SlotSerie[]
  gremien: Gremium[]
  unterlagen: Unterlage[]
  eintraege: Eintrag[]
  abhaengigkeiten: Abhaengigkeit[]
}
