import { useEffect, useRef, useState } from 'react'
import { besterTag, type BesterTagErgebnis } from '../../engine/besterTag.ts'
import { formatiereDatum } from '../../engine/datum.ts'
import type { Befund } from '../../engine/konflikte.ts'
import type { VerschiebeErgebnis } from '../../engine/verschieben.ts'
import type { IsoDatum, Plan } from '../../engine/typen.ts'
import { Vorschlaege } from './Vorschlaege.tsx'

export interface VorschauDaten {
  titel: string
  eintragId: string
  /** Plan vor der Verschiebung */
  basis: Plan
  ergebnis: VerschiebeErgebnis
  /** Konflikte vor der Änderung, um neue hervorzuheben */
  vorher: Befund[]
}

interface Props {
  daten: VorschauDaten
  heute: IsoDatum
  onUebernehmen: () => void
  onAbbrechen: () => void
  /** anderen Tag für den verschobenen Eintrag ausprobieren */
  onAndererTag: (start: IsoDatum) => void
}

export function Vorschau({ daten, heute, onUebernehmen, onAbbrechen, onAndererTag }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const [vorschlag, setVorschlag] = useState<BesterTagErgebnis | null>(null)
  const { ergebnis } = daten

  useEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
  }, [])

  const vorherTexte = new Set(daten.vorher.map((k) => k.text))
  const neueKonflikte = ergebnis.konflikte.filter((k) => !vorherTexte.has(k.text))
  const eintrag = ergebnis.plan.eintraege.find((e) => e.id === daten.eintragId)!
  const alterStart = ergebnis.aenderungen.find((a) => a.id === daten.eintragId)?.alt ?? eintrag.start

  return (
    <dialog ref={ref} className="dialog vorschau" onCancel={onAbbrechen} aria-labelledby="vorschau-titel">
      <h2 id="vorschau-titel">Vorschau: {daten.titel}</h2>
      <p className="tipp">Noch ist nichts geändert. Übernehmen lässt sich rückgängig machen.</p>

      <h3>Änderungen</h3>
      {ergebnis.aenderungen.length === 0 ? (
        <p className="leer">Keine Änderung.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Eintrag</th>
              <th>bisher</th>
              <th>neu</th>
              <th>Grund</th>
            </tr>
          </thead>
          <tbody>
            {ergebnis.aenderungen.map((a) => (
              <tr key={a.id}>
                <td>{a.id}</td>
                <td>{formatiereDatum(a.alt)}</td>
                <td>
                  <strong>{formatiereDatum(a.neu)}</strong>
                </td>
                <td className="grund">{a.grund}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h3>
        Konflikte danach <span className={`zahl ${ergebnis.konflikte.length ? 'rot' : 'gruen'}`}>{ergebnis.konflikte.length}</span>
      </h3>
      {ergebnis.konflikte.length === 0 ? (
        <p className="leer">Keine Konflikte.</p>
      ) : (
        <ul className="befunde">
          {ergebnis.konflikte.map((k, i) => (
            <li key={i} className="konflikt">
              {neueKonflikte.includes(k) ? <strong>neu: </strong> : null}
              {k.text}
            </li>
          ))}
        </ul>
      )}

      <details>
        <summary>Warnungen danach ({ergebnis.warnungen.length})</summary>
        <ul className="befunde">
          {ergebnis.warnungen.map((w, i) => (
            <li key={i} className="warnung">
              {w.text}
            </li>
          ))}
        </ul>
      </details>

      <div className="vorschlag-bereich">
        <button
          type="button"
          onClick={() =>
            setVorschlag(besterTag(ergebnis.plan, { eintrag: { ...eintrag, start: alterStart }, altesDatum: alterStart }, heute))
          }
        >
          Besten Tag für {daten.eintragId} vorschlagen
        </button>
        {vorschlag && <Vorschlaege ergebnis={vorschlag} onWahl={(s) => onAndererTag(s)} wahlText="ausprobieren" />}
      </div>

      <div className="aktionen">
        <button type="button" onClick={onAbbrechen}>
          Abbrechen
        </button>
        <button type="button" className="primaer" onClick={onUebernehmen} disabled={ergebnis.aenderungen.length === 0}>
          Übernehmen
        </button>
      </div>
    </dialog>
  )
}
