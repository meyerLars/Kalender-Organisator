import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { addTage, formatiereDatum, tageZwischen, wochentag } from '../../engine/datum.ts'
import { endeVon, fruehesterStartNach, kalenderFuer } from '../../engine/fenster.ts'
import type { Analyse } from '../../engine/konflikte.ts'
import type { IsoDatum, Plan } from '../../engine/typen.ts'
import { berechneLayout, KOPF, TAG, xVon, type Element, type Modus } from './layout.ts'

const MONATE = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez']
const WOCHENTAGE = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa']

interface Props {
  plan: Plan
  analyse: Analyse
  heute: IsoDatum
  markiert: string | null
  onAuswahl: (id: string) => void
  onVerschieben: (id: string, neuerStart: IsoDatum) => void
}

interface Ziehen {
  id: string
  startX: number
  tage: number
  bewegt: boolean
}

export function Zeitstrahl({ plan, analyse, heute, markiert, onAuswahl, onVerschieben }: Props) {
  const [modus, setModus] = useState<Modus>('gremium')
  const [pfeile, setPfeile] = useState(true)
  const [ziehen, setZiehen] = useState<Ziehen | null>(null)
  const ziehenRef = useRef<Ziehen | null>(null)

  const layout = useMemo(() => berechneLayout(plan, modus), [plan, modus])
  const kal = useMemo(() => kalenderFuer(plan), [plan])
  const eintrag = useMemo(() => new Map(plan.eintraege.map((e) => [e.id, e])), [plan])
  const element = useMemo(() => new Map(layout.elemente.map((e) => [e.id, e])), [layout])

  const tage = useMemo(
    () => Array.from({ length: layout.tage }, (_, i) => addTage(layout.von, i)),
    [layout.von, layout.tage],
  )
  const kritisch = useMemo(() => {
    const m = new Map<IsoDatum, 'gelb' | 'rot'>()
    for (const w of analyse.warnungen) if (w.typ === 'UEBERLAST_TAG' && w.datum && w.ampel) m.set(w.datum, w.ampel)
    return m
  }, [analyse])
  const mitKonflikt = useMemo(() => new Set(analyse.konflikte.flatMap((k) => k.eintragIds)), [analyse])

  function pointerDown(ev: ReactPointerEvent<SVGGElement>, id: string) {
    if (ev.button !== 0) return
    ev.currentTarget.setPointerCapture(ev.pointerId)
    const z = { id, startX: ev.clientX, tage: 0, bewegt: false }
    ziehenRef.current = z
    setZiehen(z)
  }
  function pointerMove(ev: ReactPointerEvent<SVGGElement>) {
    const z = ziehenRef.current
    if (!z) return
    const dx = ev.clientX - z.startX
    const neu = { ...z, tage: Math.round(dx / TAG), bewegt: z.bewegt || Math.abs(dx) > 4 }
    ziehenRef.current = neu
    setZiehen(neu)
  }
  function pointerUp() {
    const z = ziehenRef.current
    ziehenRef.current = null
    setZiehen(null)
    if (!z) return
    const e = eintrag.get(z.id)
    if (!e) return
    if (z.bewegt && z.tage !== 0) onVerschieben(z.id, addTage(e.start, z.tage))
    else if (!z.bewegt) onAuswahl(z.id)
  }

  function form(el: Element) {
    const e = eintrag.get(el.id)!
    const verschiebung = ziehen?.id === el.id ? ziehen.tage * TAG : 0
    const x = el.x + verschiebung
    const konflikt = mitKonflikt.has(el.id)
    const rand = konflikt ? '#cf222e' : markiert === el.id ? '#1f2328' : 'none'
    const randBreite = konflikt || markiert === el.id ? 2.5 : 0
    const gemeinsam = { fill: el.farbe, stroke: rand, strokeWidth: randBreite, opacity: e.erledigt ? 0.45 : 1 }
    if (el.form === 'raute') {
      const cx = x + el.breite / 2
      return <rect x={cx - 7} y={el.y - 7} width={14} height={14} transform={`rotate(45 ${cx} ${el.y})`} {...gemeinsam} />
    }
    if (el.form === 'balken') return <rect x={x} y={el.y - 8} width={el.breite} height={16} rx={4} {...gemeinsam} />
    return <rect x={x} y={el.y - 7} width={el.breite} height={14} rx={7} {...gemeinsam} />
  }

  const heuteX = tageZwischen(layout.von, heute) >= 0 && heute <= layout.bis ? xVon(layout, heute) + TAG / 2 : null
  const verletzt = new Set(
    analyse.konflikte.filter((k) => k.typ === 'ABHAENGIGKEIT' || k.typ === 'FIX_VERLETZT').map((k) => k.eintragIds.join('>')),
  )

  return (
    <section className="zeitstrahl" aria-label="Zeitstrahl">
      <div className="werkzeuge">
        <label>
          <input type="radio" checked={modus === 'gremium'} onChange={() => setModus('gremium')} /> Spur je Gremium
        </label>
        <label>
          <input type="radio" checked={modus === 'eintrag'} onChange={() => setModus('eintrag')} /> Zeile je Eintrag
        </label>
        <label>
          <input type="checkbox" checked={pfeile} onChange={(e) => setPfeile(e.target.checked)} /> Abhängigkeiten
        </label>
        <span className="tipp">Klick öffnet Details · Ziehen verschiebt (mit Vorschau)</span>
      </div>

      <div className="zeitstrahl-rahmen">
        <div className="spurtitel" style={{ height: layout.hoehe }}>
          {layout.spuren.map((s) => (
            <div key={s.key} style={{ top: s.y, height: s.hoehe, borderLeftColor: s.farbe }} title={s.titel}>
              {s.titel}
            </div>
          ))}
        </div>
        <div className="zeitstrahl-scroll">
          <svg width={layout.breite} height={layout.hoehe} role="img" aria-label="Zeitstrahl der Einträge">
            <defs>
              <pattern id="schraffur" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="6" height="6" fill="#eef1f4" />
                <line x1="0" y1="0" x2="0" y2="6" stroke="#8c959f" strokeWidth="2" />
              </pattern>
              <marker id="pfeil" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M0,0 L8,4 L0,8 z" fill="#8c959f" />
              </marker>
              <marker id="pfeil-rot" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M0,0 L8,4 L0,8 z" fill="#cf222e" />
              </marker>
            </defs>

            {/* Tage: Wochenenden/Feiertage grau, kritische Tage gelb/rot */}
            {tage.map((t, i) => {
              const frei = !kal.istArbeitstag(t)
              const k = kritisch.get(t)
              const feiertag = kal.feiertag(t)
              return (
                <g key={t}>
                  {(frei || k) && (
                    <rect
                      x={i * TAG}
                      y={KOPF}
                      width={TAG}
                      height={layout.hoehe - KOPF}
                      className={k ? `tag-${k}` : 'tag-frei'}
                    >
                      <title>
                        {formatiereDatum(t)}
                        {feiertag ? ` · ${feiertag}` : ''}
                        {k ? ` · ${analyse.warnungen.find((w) => w.typ === 'UEBERLAST_TAG' && w.datum === t)?.text}` : ''}
                      </title>
                    </rect>
                  )}
                  {(t.endsWith('-01') || i === 0) && (
                    <text x={i * TAG + 3} y={16} className="monat">
                      {MONATE[Number(t.slice(5, 7)) - 1]} {t.slice(0, 4)}
                    </text>
                  )}
                  <text x={i * TAG + TAG / 2} y={30} className={`tagnr${frei ? ' frei' : ''}`}>
                    {WOCHENTAGE[wochentag(t)]}
                  </text>
                  <text x={i * TAG + TAG / 2} y={42} className={`tagnr${frei ? ' frei' : ''}`}>
                    {Number(t.slice(8))}
                  </text>
                </g>
              )
            })}

            {layout.spuren.map((s) => (
              <line key={s.key} x1={0} x2={layout.breite} y1={s.y} y2={s.y} className="spurlinie" />
            ))}

            {layout.abwesenheiten.map((a) => (
              <g key={a.key}>
                <rect x={a.x} y={a.y - 9} width={a.breite} height={18} fill="url(#schraffur)" stroke="#8c959f" rx={3} />
                <text x={a.x + a.breite + 4} y={a.y + 4} className="label">
                  {a.label}
                </text>
              </g>
            ))}

            {pfeile &&
              plan.abhaengigkeiten.map((a) => {
                const v = element.get(a.von)
                const n = element.get(a.nach)
                const ve = eintrag.get(a.von)
                if (!v || !n || !ve) return null
                const rot = verletzt.has(`${a.von}>${a.nach}`)
                const x1 = v.x + v.breite
                const x2 = n.x
                const mitte = Math.max(x1 + 12, (x1 + x2) / 2)
                const frueh = fruehesterStartNach(endeVon(ve), a.mindestabstand, kal)
                return (
                  <path
                    key={`${a.von}>${a.nach}`}
                    d={`M${x1},${v.y} C${mitte},${v.y} ${mitte},${n.y} ${x2},${n.y}`}
                    className={rot ? 'pfeil rot' : 'pfeil'}
                    markerEnd={rot ? 'url(#pfeil-rot)' : 'url(#pfeil)'}
                  >
                    <title>
                      {a.von} → {a.nach}: mindestens {a.mindestabstand.wert} {a.mindestabstand.einheit} (frühestens{' '}
                      {formatiereDatum(frueh)}) · {a.quelle}
                    </title>
                  </path>
                )
              })}

            {heuteX !== null && (
              <g>
                <line x1={heuteX} x2={heuteX} y1={KOPF - 4} y2={layout.hoehe} className="heute" />
                <text x={heuteX + 3} y={KOPF + 10} className="heute-text">
                  heute
                </text>
              </g>
            )}

            {layout.elemente.map((el) => {
              const e = eintrag.get(el.id)!
              const verschiebung = ziehen?.id === el.id ? ziehen.tage : 0
              return (
                <g
                  key={el.id}
                  className="element"
                  tabIndex={0}
                  role="button"
                  aria-label={`${e.id} ${e.titel}, ${formatiereDatum(e.start)}`}
                  onPointerDown={(ev) => pointerDown(ev, el.id)}
                  onPointerMove={pointerMove}
                  onPointerUp={pointerUp}
                  onPointerCancel={() => {
                    ziehenRef.current = null
                    setZiehen(null)
                  }}
                  onKeyDown={(ev) => {
                    if (ev.key === 'Enter' || ev.key === ' ') onAuswahl(el.id)
                  }}
                >
                  <title>
                    {e.id} · {e.titel} · {formatiereDatum(e.start)}
                    {e.ende ? `–${formatiereDatum(e.ende)}` : ''}
                    {e.uhrzeit ? ` · ${e.uhrzeit}` : ''}
                    {e.beteiligte.length ? ` · ${e.beteiligte.join(', ')}` : ''}
                  </title>
                  {form(el)}
                  <text x={el.x + el.breite + verschiebung * TAG + 4} y={el.y + 4} className="label">
                    {el.label}
                    {verschiebung !== 0 ? ` → ${formatiereDatum(addTage(e.start, verschiebung))}` : ''}
                  </text>
                </g>
              )
            })}
          </svg>
        </div>
      </div>
    </section>
  )
}
