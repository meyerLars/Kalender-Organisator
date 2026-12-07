import { describe, expect, it } from 'vitest'
import demoJson from '../../data/demo/demo-zyklus.json'
import { ladeDemo } from '../engine/testhilfen.ts'
import { browserSpeicher, exportiereJson, importiereJson, type SchluesselSpeicher } from './speicher.ts'

function speicherImSpeicher(): SchluesselSpeicher & { daten: Map<string, string> } {
  const daten = new Map<string, string>()
  return {
    daten,
    getItem: (k) => daten.get(k) ?? null,
    setItem: (k, v) => void daten.set(k, v),
    removeItem: (k) => void daten.delete(k),
  }
}

describe('browserSpeicher', () => {
  it('speichert und lädt Plan und Stichtag', () => {
    const s = browserSpeicher(speicherImSpeicher())
    expect(s.laden()).toBeNull()
    s.speichern({ plan: ladeDemo(), heute: '2027-02-01' })
    expect(s.laden()).toEqual({ plan: ladeDemo(), heute: '2027-02-01' })
    s.loeschen()
    expect(s.laden()).toBeNull()
  })

  it('verwirft kaputte oder ungültige Daten', () => {
    const roh = speicherImSpeicher()
    const s = browserSpeicher(roh)
    roh.setItem('kalender-organisator:v1', '{kaputt')
    expect(s.laden()).toBeNull()
    roh.setItem('kalender-organisator:v1', JSON.stringify({ plan: { schemaVersion: 99 }, heute: '2027-02-01' }))
    expect(s.laden()).toBeNull()
  })
})

describe('Import und Export', () => {
  it('exportiert vollständig und importiert verlustfrei', () => {
    const r = importiereJson(exportiereJson(ladeDemo()))
    expect(r.ok && r.plan).toEqual(ladeDemo())
    expect(JSON.parse(exportiereJson(ladeDemo()))).toEqual(demoJson)
  })

  it('meldet ungültiges JSON und Schemafehler auf Deutsch', () => {
    const a = importiereJson('nicht json')
    expect(a.ok ? '' : a.fehler[0]).toMatch(/^Die Datei ist kein gültiges JSON/)
    const b = importiereJson('{"schemaVersion": 1}')
    expect(b.ok).toBe(false)
  })
})
