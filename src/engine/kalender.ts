// Arbeitstage: Wochentag aus einstellungen.arbeitstage und kein Feiertag (ANFORDERUNGEN 4.1).

import { addTage, tageImBereich, wochentag } from './datum.ts'
import { feiertage } from './feiertage.ts'
import type { Einstellungen, IsoDatum } from './typen.ts'

export type KalenderEinstellungen = Pick<
  Einstellungen,
  'arbeitstage' | 'bundesland' | 'feiertageBeruecksichtigen'
>

export interface Kalender {
  istArbeitstag(datum: IsoDatum): boolean
  /** Name des Feiertags oder null */
  feiertag(datum: IsoDatum): string | null
  /** n Arbeitstage weiter (n < 0: zurück). n = 0 gibt das Datum unverändert zurück. */
  addArbeitstage(datum: IsoDatum, n: number): IsoDatum
  /** Das Datum selbst, wenn es ein Arbeitstag ist, sonst der nächste. */
  naechsterArbeitstag(datum: IsoDatum): IsoDatum
  /** Das Datum selbst, wenn es ein Arbeitstag ist, sonst der vorherige. */
  vorherigerArbeitstag(datum: IsoDatum): IsoDatum
  /** Arbeitstage von a bis b: Anzahl Schritte, die addArbeitstage von a nach b braucht (negativ rückwärts). */
  arbeitstageZwischen(a: IsoDatum, b: IsoDatum): number
  /** Alle Arbeitstage von bis bis (inklusive). */
  arbeitstageImBereich(von: IsoDatum, bis: IsoDatum): IsoDatum[]
}

/** Schutz gegen Endlosschleifen bei Einstellungen ohne Arbeitstage. */
const MAX_SCHRITTE = 3660

export function erstelleKalender(e: KalenderEinstellungen): Kalender {
  const wochentage = new Set<number>(e.arbeitstage)
  if (wochentage.size === 0) throw new Error('Mindestens ein Wochentag muss Arbeitstag sein.')

  function feiertag(datum: IsoDatum): string | null {
    if (!e.feiertageBeruecksichtigen) return null
    return feiertage(Number(datum.slice(0, 4)), e.bundesland).get(datum) ?? null
  }

  function istArbeitstag(datum: IsoDatum): boolean {
    return wochentage.has(wochentag(datum)) && feiertag(datum) === null
  }

  function schritt(datum: IsoDatum, richtung: 1 | -1): IsoDatum {
    let d = addTage(datum, richtung)
    for (let i = 0; !istArbeitstag(d); i++) {
      if (i > MAX_SCHRITTE) throw new Error('Kein Arbeitstag gefunden.')
      d = addTage(d, richtung)
    }
    return d
  }

  function addArbeitstage(datum: IsoDatum, n: number): IsoDatum {
    let d = datum
    const richtung = n < 0 ? -1 : 1
    for (let i = 0; i < Math.abs(n); i++) d = schritt(d, richtung)
    return d
  }

  function naechsterArbeitstag(datum: IsoDatum): IsoDatum {
    return istArbeitstag(datum) ? datum : schritt(datum, 1)
  }

  function vorherigerArbeitstag(datum: IsoDatum): IsoDatum {
    return istArbeitstag(datum) ? datum : schritt(datum, -1)
  }

  function arbeitstageImBereich(von: IsoDatum, bis: IsoDatum): IsoDatum[] {
    return tageImBereich(von, bis).filter(istArbeitstag)
  }

  function arbeitstageZwischen(a: IsoDatum, b: IsoDatum): number {
    if (a === b) return 0
    if (a < b) return arbeitstageImBereich(addTage(a, 1), b).length
    return -arbeitstageImBereich(b, addTage(a, -1)).length
  }

  return {
    istArbeitstag,
    feiertag,
    addArbeitstage,
    naechsterArbeitstag,
    vorherigerArbeitstag,
    arbeitstageZwischen,
    arbeitstageImBereich,
  }
}

/** Standardkalender: Mo–Fr, Feiertage NRW. */
export const standardKalender = erstelleKalender({
  arbeitstage: [1, 2, 3, 4, 5],
  bundesland: 'NW',
  feiertageBeruecksichtigen: true,
})

export function addArbeitstage(datum: IsoDatum, n: number, kalender: Kalender = standardKalender): IsoDatum {
  return kalender.addArbeitstage(datum, n)
}
