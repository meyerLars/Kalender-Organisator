import { describe, expect, it } from 'vitest'
import { ladeDemo } from '../engine/testhilfen.ts'
import { starteVerlauf, verlaufReducer } from './verlauf.ts'

describe('Verlauf (Undo/Redo)', () => {
  const p0 = ladeDemo()
  const p1 = { ...p0, meta: { ...p0.meta, titel: 'eins' } }
  const p2 = { ...p0, meta: { ...p0.meta, titel: 'zwei' } }

  it('macht rückgängig und wiederholt', () => {
    let v = starteVerlauf(p0)
    v = verlaufReducer(v, { typ: 'setzen', plan: p1, beschreibung: 'A' })
    v = verlaufReducer(v, { typ: 'setzen', plan: p2, beschreibung: 'B' })
    v = verlaufReducer(v, { typ: 'rueckgaengig' })
    expect(v.plan).toBe(p1)
    expect(v.zuletzt).toBe('Rückgängig: B')
    v = verlaufReducer(v, { typ: 'rueckgaengig' })
    expect(v.plan).toBe(p0)
    expect(verlaufReducer(v, { typ: 'rueckgaengig' })).toBe(v)
    v = verlaufReducer(v, { typ: 'wiederholen' })
    expect(v.plan).toBe(p1)
    expect(v.zuletzt).toBe('Wiederholt: A')
  })

  it('verwirft die Wiederholen-Liste bei einer neuen Änderung', () => {
    let v = starteVerlauf(p0)
    v = verlaufReducer(v, { typ: 'setzen', plan: p1, beschreibung: 'A' })
    v = verlaufReducer(v, { typ: 'rueckgaengig' })
    v = verlaufReducer(v, { typ: 'setzen', plan: p2, beschreibung: 'B' })
    expect(v.vor).toEqual([])
  })

  it('startet nach Import oder Demo-Zurücksetzen neu', () => {
    let v = verlaufReducer(starteVerlauf(p0), { typ: 'setzen', plan: p1, beschreibung: 'A' })
    v = verlaufReducer(v, { typ: 'ersetzen', plan: p2 })
    expect(v.zurueck).toEqual([])
  })
})
