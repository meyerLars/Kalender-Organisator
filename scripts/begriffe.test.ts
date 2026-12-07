import { describe, expect, it } from 'vitest'
import { findeTreffer, istPrivaterPfad, ladeBegriffe } from './begriffe.mjs'

// Nur erfundene Begriffe: Die echte Liste liegt in data/private/ und gehört nicht ins Repo.
describe('ladeBegriffe', () => {
  it('ignoriert Kommentare und leere Zeilen und trimmt', () => {
    expect(ladeBegriffe('# Kommentar\n\nFOO\r\n  Bar Baz  \n# noch einer\n')).toEqual([
      'FOO',
      'Bar Baz',
    ])
  })
})

describe('findeTreffer', () => {
  const begriffe = ['XY', 'Ab-C', 'Größe Z', 'Q7/§3', '01.02.2030', 'ÜB']

  it('findet ganze Wörter mit Zeilennummer', () => {
    expect(findeTreffer('nichts\nhier XY drin', begriffe)).toEqual([{ zeile: 2, begriff: 'XY' }])
  })

  it('beachtet Groß-/Kleinschreibung', () => {
    expect(findeTreffer('xy Xy xY', begriffe)).toEqual([])
  })

  it('findet keine Teilwörter', () => {
    expect(findeTreffer('XYZ AXY XY_1 XY2 Ab-CD', begriffe)).toEqual([])
  })

  it('behandelt Umlaute als Buchstaben', () => {
    expect(findeTreffer('ÜBER', begriffe)).toEqual([])
    expect(findeTreffer('ÄXY', begriffe)).toEqual([])
    expect(findeTreffer('(ÜB)', begriffe)).toEqual([{ zeile: 1, begriff: 'ÜB' }])
  })

  it('findet Begriffe mit Sonderzeichen, Leerzeichen und Punkten', () => {
    const text = '"Ab-C", Größe Z; siehe Q7/§3 am 01.02.2030.'
    expect(findeTreffer(text, begriffe).map((t) => t.begriff)).toEqual([
      'Ab-C',
      'Größe Z',
      'Q7/§3',
      '01.02.2030',
    ])
  })

  it('behandelt Regex-Zeichen wörtlich', () => {
    expect(findeTreffer('01x02y2030', begriffe)).toEqual([])
  })

  it('findet Begriffe am Zeilenanfang und -ende und in JSON', () => {
    expect(findeTreffer('XY\n{"id":"XY"}\nende XY', begriffe)).toHaveLength(3)
  })
})

describe('istPrivaterPfad', () => {
  it('erkennt data/private', () => {
    expect(istPrivaterPfad('data/private/x.json')).toBe(true)
    expect(istPrivaterPfad('data/private')).toBe(true)
    expect(istPrivaterPfad('data/demo/x.json')).toBe(false)
    expect(istPrivaterPfad('data/private-nicht/x')).toBe(false)
  })
})
