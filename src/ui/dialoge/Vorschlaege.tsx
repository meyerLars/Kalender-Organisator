import type { BesterTagErgebnis } from '../../engine/besterTag.ts'
import { formatiereDatum, wochentag } from '../../engine/datum.ts'
import type { IsoDatum } from '../../engine/typen.ts'

interface Props {
  ergebnis: BesterTagErgebnis
  onWahl: (start: IsoDatum) => void
  wahlText: string
}

const WOCHENTAG = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa']

export function Vorschlaege({ ergebnis, onWahl, wahlText }: Props) {
  if (ergebnis.meldung) return <p className="meldung fehler">{ergebnis.meldung}</p>
  return (
    <div className="vorschlaege">
      <p className="tipp">
        Gesucht {formatiereDatum(ergebnis.von)} – {formatiereDatum(ergebnis.bis)}
        {ergebnis.ausschluesse.length ? ` · ausgeschlossen: ${ergebnis.ausschluesse.map((a) => a.text).join(', ')}` : ''}
      </p>
      <ol>
        {ergebnis.vorschlaege.map((v) => (
          <li key={v.start}>
            <div>
              <strong>
                {WOCHENTAG[wochentag(v.start)]} {formatiereDatum(v.start)}
              </strong>{' '}
              <span className="bewertung" title="Bewertung, kleiner ist besser">
                {v.bewertung} Punkte
              </span>
              <div className="begruendung">{v.begruendung}</div>
            </div>
            <button type="button" onClick={() => onWahl(v.start)}>
              {wahlText}
            </button>
          </li>
        ))}
      </ol>
    </div>
  )
}
