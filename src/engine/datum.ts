// Reine Datumsrechnung auf ISO-Strings YYYY-MM-DD, intern als Tageszahl seit 1970-01-01 (UTC).
// Nie new Date("YYYY-MM-DD") mit lokaler Zeit vergleichen (siehe CLAUDE.md).

import type { IsoDatum } from './typen.ts'

const MS_PRO_TAG = 86_400_000
const ISO = /^(\d{4})-(\d{2})-(\d{2})$/

/** Prüft Format und dass es den Tag im Kalender gibt. */
export function istIsoDatum(s: string): boolean {
  const m = ISO.exec(s)
  if (!m) return false
  const [, j, mo, t] = m.map(Number) as [number, number, number, number]
  const d = new Date(Date.UTC(j, mo - 1, t))
  return d.getUTCFullYear() === j && d.getUTCMonth() === mo - 1 && d.getUTCDate() === t
}

/** Tageszahl seit 1970-01-01. */
export function zuTag(datum: IsoDatum): number {
  const m = ISO.exec(datum)
  if (!m) throw new Error(`Kein gültiges Datum (YYYY-MM-DD): "${datum}"`)
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / MS_PRO_TAG
}

export function ausTag(tag: number): IsoDatum {
  return new Date(tag * MS_PRO_TAG).toISOString().slice(0, 10)
}

export function addTage(datum: IsoDatum, n: number): IsoDatum {
  return ausTag(zuTag(datum) + n)
}

/** Kalendertage von a bis b (negativ, wenn b vor a liegt). */
export function tageZwischen(a: IsoDatum, b: IsoDatum): number {
  return zuTag(b) - zuTag(a)
}

/** 0 = Sonntag … 6 = Samstag */
export function wochentag(datum: IsoDatum): number {
  // 1970-01-01 war ein Donnerstag (4)
  return (((zuTag(datum) + 4) % 7) + 7) % 7
}

// ISO-Strings sind lexikografisch sortierbar.
export function maxDatum(a: IsoDatum, b: IsoDatum): IsoDatum {
  return a >= b ? a : b
}

export function minDatum(a: IsoDatum, b: IsoDatum): IsoDatum {
  return a <= b ? a : b
}

/** Alle Kalendertage von bis bis (inklusive). */
export function tageImBereich(von: IsoDatum, bis: IsoDatum): IsoDatum[] {
  const tage: IsoDatum[] = []
  for (let t = zuTag(von); t <= zuTag(bis); t++) tage.push(ausTag(t))
  return tage
}

/** 2027-03-05 → 05.03.2027 */
export function formatiereDatum(datum: IsoDatum): string {
  const [j, m, t] = datum.split('-')
  return `${t}.${m}.${j}`
}
