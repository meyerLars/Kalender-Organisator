import demoJson from '../../data/demo/demo-zyklus.json'
import { pruefePlan } from '../engine/schema.ts'

// Bis M3 (Speicherung) zeigt die Seite nur die Demo-Daten.
const geprueft = pruefePlan(demoJson)
if (!geprueft.ok) throw new Error(`Demo-Daten ungültig:\n${geprueft.fehler.join('\n')}`)
const plan = geprueft.plan

export function App() {
  const gremiumName = new Map(plan.gremien.map((g) => [g.id, g.name]))
  const gremiumFarbe = new Map(plan.gremien.map((g) => [g.id, g.farbe]))

  return (
    <main>
      <header>
        <p className="untertitel">Kalender-Organisator</p>
        <h1>{plan.meta.titel}</h1>
        {plan.meta.hinweis && <p className="hinweis">{plan.meta.hinweis}</p>}
      </header>

      <section className="kennzahlen" aria-label="Übersicht">
        <div>
          <strong>{plan.eintraege.length}</strong> Einträge
        </div>
        <div>
          <strong>{plan.gremien.length}</strong> Gremien
        </div>
        <div>
          <strong>{plan.unterlagen.length}</strong> Unterlagen
        </div>
      </section>

      <section>
        <h2>Gremien</h2>
        <ul className="gremien">
          {plan.gremien.map((g) => (
            <li key={g.id}>
              <span className="farbpunkt" style={{ background: g.farbe }} aria-hidden="true" />
              {g.name}
              {g.istZiel && <span className="ziel">Ziel</span>}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2>Unterlagen</h2>
        <table>
          <thead>
            <tr>
              <th>Titel</th>
              <th>Gremium</th>
              <th>Version</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {plan.unterlagen.map((u) => (
              <tr key={u.id}>
                <td>{u.titel}</td>
                <td>
                  <span
                    className="farbpunkt"
                    style={{ background: gremiumFarbe.get(u.gremiumId) }}
                    aria-hidden="true"
                  />
                  {gremiumName.get(u.gremiumId) ?? u.gremiumId}
                </td>
                <td>{u.version ?? '–'}</td>
                <td>{u.status ?? 'offen'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </main>
  )
}
