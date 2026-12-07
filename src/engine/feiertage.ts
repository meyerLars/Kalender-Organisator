// Gesetzliche Feiertage je Bundesland, berechnet (Osterformel). Nur landesweite Feiertage,
// keine, die nur in einzelnen Gemeinden gelten (z. B. Fronleichnam in Teilen von Sachsen).

import { addTage, ausTag, wochentag, zuTag } from './datum.ts'
import type { IsoDatum } from './typen.ts'

/** Ostersonntag nach der gregorianischen Osterformel (Meeus/Jones/Butcher). */
export function osterSonntag(jahr: number): IsoDatum {
  const a = jahr % 19
  const b = Math.floor(jahr / 100)
  const c = jahr % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const monat = Math.floor((h + l - 7 * m + 114) / 31)
  const tag = ((h + l - 7 * m + 114) % 31) + 1
  return `${jahr}-${String(monat).padStart(2, '0')}-${String(tag).padStart(2, '0')}`
}

type Regel = (jahr: number, ostern: IsoDatum) => [IsoDatum, string]

const fest =
  (mmtt: string, name: string): Regel =>
  (jahr) => [`${jahr}-${mmtt}`, name]
const ostern =
  (versatz: number, name: string): Regel =>
  (_jahr, o) => [addTage(o, versatz), name]

const BUNDESWEIT: Regel[] = [
  fest('01-01', 'Neujahr'),
  ostern(-2, 'Karfreitag'),
  ostern(1, 'Ostermontag'),
  fest('05-01', 'Tag der Arbeit'),
  ostern(39, 'Christi Himmelfahrt'),
  ostern(50, 'Pfingstmontag'),
  fest('10-03', 'Tag der Deutschen Einheit'),
  fest('12-25', '1. Weihnachtstag'),
  fest('12-26', '2. Weihnachtstag'),
]

const dreiKoenige = fest('01-06', 'Heilige Drei Könige')
const frauentag = fest('03-08', 'Internationaler Frauentag')
const fronleichnam = ostern(60, 'Fronleichnam')
const mariaeHimmelfahrt = fest('08-15', 'Mariä Himmelfahrt')
const weltkindertag = fest('09-20', 'Weltkindertag')
const reformationstag = fest('10-31', 'Reformationstag')
const allerheiligen = fest('11-01', 'Allerheiligen')
/** Mittwoch vor dem 23. November */
const bussUndBettag: Regel = (jahr) => {
  const t = zuTag(`${jahr}-11-23`)
  const wt = wochentag(`${jahr}-11-23`)
  return [ausTag(t - (((wt - 3 + 7) % 7) || 7)), 'Buß- und Bettag']
}

const LAENDER: Record<string, Regel[]> = {
  BW: [dreiKoenige, fronleichnam, allerheiligen],
  BY: [dreiKoenige, fronleichnam, mariaeHimmelfahrt, allerheiligen],
  BE: [frauentag],
  BB: [reformationstag],
  HB: [reformationstag],
  HH: [reformationstag],
  HE: [fronleichnam],
  MV: [frauentag, reformationstag],
  NI: [reformationstag],
  NW: [fronleichnam, allerheiligen],
  RP: [fronleichnam, allerheiligen],
  SL: [fronleichnam, mariaeHimmelfahrt, allerheiligen],
  SN: [reformationstag, bussUndBettag],
  ST: [dreiKoenige, reformationstag],
  SH: [reformationstag],
  TH: [weltkindertag, reformationstag],
}

const cache = new Map<string, ReadonlyMap<IsoDatum, string>>()

/** Feiertage eines Jahres: Datum → Name. Unbekanntes Bundesland: nur bundesweite. */
export function feiertage(jahr: number, bundesland: string): ReadonlyMap<IsoDatum, string> {
  const schluessel = `${jahr}-${bundesland}`
  const vorhanden = cache.get(schluessel)
  if (vorhanden) return vorhanden
  const o = osterSonntag(jahr)
  const ergebnis = new Map(
    [...BUNDESWEIT, ...(LAENDER[bundesland] ?? [])].map((regel) => regel(jahr, o)),
  )
  cache.set(schluessel, ergebnis)
  return ergebnis
}
