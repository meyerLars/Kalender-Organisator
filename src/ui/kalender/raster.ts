// Reine Datumslogik für die Kalenderansicht (Monat, Woche, Tag).

import { addTage, ausTag, formatiereDatum, wochentag, zuTag } from '../../engine/datum.ts'
import type { Eintrag, IsoDatum } from '../../engine/typen.ts'

export type KalenderModus = 'monat' | 'woche' | 'tag'

export const MONATSNAMEN = [
  'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
  'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember',
]
export const WOCHENTAG_KURZ = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa']
export const WOCHENTAG_LANG = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag']

export function montagDerWoche(d: IsoDatum): IsoDatum {
  return addTage(d, -((wochentag(d) + 6) % 7))
}

/** ISO-Kalenderwoche */
export function kalenderwoche(d: IsoDatum): number {
  const donnerstag = addTage(d, 3 - ((wochentag(d) + 6) % 7))
  const jahresbeginn = `${donnerstag.slice(0, 4)}-01-01`
  return Math.floor((zuTag(donnerstag) - zuTag(jahresbeginn)) / 7) + 1
}

/** Wochen (Mo–So) eines Monats, inklusive der Randtage aus Nachbarmonaten. */
export function monatsRaster(d: IsoDatum): IsoDatum[][] {
  const erster = `${d.slice(0, 7)}-01`
  const letzter = addTage(monatVersetzt(erster, 1), -1)
  const wochen: IsoDatum[][] = []
  for (let m = montagDerWoche(erster); m <= letzter; m = addTage(m, 7)) {
    wochen.push(Array.from({ length: 7 }, (_, i) => addTage(m, i)))
  }
  return wochen
}

export function wochenTage(d: IsoDatum): IsoDatum[] {
  const m = montagDerWoche(d)
  return Array.from({ length: 7 }, (_, i) => addTage(m, i))
}

/** Gleicher Tag n Monate weiter, am Monatsende gekappt (31.01. + 1 → 28./29.02.). */
export function monatVersetzt(d: IsoDatum, n: number): IsoDatum {
  const [j, m, t] = d.split('-').map(Number) as [number, number, number]
  const ziel = new Date(Date.UTC(j, m - 1 + n, 1))
  const letzterTag = new Date(Date.UTC(ziel.getUTCFullYear(), ziel.getUTCMonth() + 1, 0)).getUTCDate()
  return ausTag(zuTag(ziel.toISOString().slice(0, 10)) + Math.min(t, letzterTag) - 1)
}

export function schritt(modus: KalenderModus, d: IsoDatum, richtung: 1 | -1): IsoDatum {
  if (modus === 'monat') return monatVersetzt(d, richtung)
  return addTage(d, modus === 'woche' ? 7 * richtung : richtung)
}

export function titel(modus: KalenderModus, d: IsoDatum): string {
  if (modus === 'monat') return `${MONATSNAMEN[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`
  if (modus === 'tag') return `${WOCHENTAG_LANG[wochentag(d)]}, ${formatiereDatum(d)}`
  const tage = wochenTage(d)
  return `KW ${kalenderwoche(d)} · ${formatiereDatum(tage[0]!).slice(0, 6)}–${formatiereDatum(tage[6]!)}`
}

/** Einträge, die an einem Tag stattfinden (Zeiträume an jedem Tag von start bis ende). */
export function eintraegeAm(eintraege: Eintrag[], tag: IsoDatum): Eintrag[] {
  return eintraege
    .filter((e) => e.start <= tag && tag <= (e.ende ?? e.start))
    .sort(
      (a, b) =>
        Number(b.art === 'sitzung') - Number(a.art === 'sitzung') ||
        (a.uhrzeit ?? '99').localeCompare(b.uhrzeit ?? '99') ||
        a.id.localeCompare(b.id),
    )
}
