// Nur für Tests: lädt die Demo-Daten frisch (tiefe Kopie), damit kein Test die Daten eines anderen ändert.
import demoJson from '../../data/demo/demo-zyklus.json'
import { pruefePlan } from './schema.ts'
import type { Plan } from './typen.ts'

export function ladeDemo(): Plan {
  const ergebnis = pruefePlan(structuredClone(demoJson))
  if (!ergebnis.ok) throw new Error(`Demo-Daten ungültig:\n${ergebnis.fehler.join('\n')}`)
  return ergebnis.plan
}

/** Friert ein Objekt rekursiv ein: Schreibzugriffe der Engine werfen dann im Test einen Fehler. */
export function tiefEinfrieren<T>(wert: T): T {
  if (wert && typeof wert === 'object') {
    for (const v of Object.values(wert)) tiefEinfrieren(v)
    Object.freeze(wert)
  }
  return wert
}
