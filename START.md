# So startest du

## 1. Voraussetzungen prüfen

```bash
node -v      # 20 oder neuer
git --version
claude --version
```

## 2. Claude Code im Projektordner starten

```bash
cd ~/Projekte/"Kalender Organisator"
claude
```

Claude Code liest `CLAUDE.md` automatisch.

## 3. Prompt 1: Git verbinden

```
Richte Git für diesen Ordner ein:
1. git init mit Branch main, Remote origin = https://github.com/meyerLars/Kalender-Organisator.git
2. Prüfe mit git ls-remote, ob das Remote schon Commits hat. Wenn ja, hole sie so, dass meine vorhandenen Dateien erhalten bleiben. Bei Konflikten zeig sie mir, statt sie selbst aufzulösen.
3. Prüfe mit git check-ignore, dass data/private/ ignoriert wird.
4. Durchsuche alle Dateien, die committet würden, nach den Begriffen aus data/private/verbotene-begriffe.txt (ganze Wörter, Groß-/Kleinschreibung beachten, Kommentarzeilen ignorieren). Zeig mir das Ergebnis und git status.
5. Erst nach meinem OK: ersten Commit „Projektgrundlage: Anforderungen, Entscheidungen, Demo-Daten“ erstellen und pushen.
```

Wenn der Push an der Anmeldung scheitert: `gh auth login` (GitHub CLI) oder in GitHub einen Token anlegen und beim Push verwenden.

## 4. Prompt 2: Meilenstein M0

```
Lies CLAUDE.md, docs/ANFORDERUNGEN.md und docs/ENTSCHEIDUNGEN.md und setze Meilenstein M0 um. Zeig mir zuerst deinen Plan (Dateien, Pakete, Workflows) und warte auf mein OK.

Rahmen:
- Vite + React + TypeScript (strict), ESLint, Vitest. npm-Skripte: dev, test, typecheck, lint, build, preview.
- Vite base = /Kalender-Organisator/ (konfigurierbar). Kein Router mit echten Pfaden.
- ESLint-Regel no-restricted-imports gegen alles unter data/private.
- Ordnerstruktur wie in CLAUDE.md, src/engine/ zunächst nur mit typen.ts und einem ersten Test, der data/demo/demo-zyklus.json lädt.
- Startseite: Titel, Anzahl Einträge, Gremien (mit Farbe) und Unterlagen aus den Demo-Daten.
- .github/workflows/ci.yml: bei Push und Pull Request npm ci, typecheck, lint, test, build.
- .github/workflows/deploy.yml: GitHub Pages mit den offiziellen Actions in der aktuellen Major-Version. Prüf die Versionen nach, statt zu raten. Trigger vorerst nur workflow_dispatch, weil das Repo bis zur Demo privat bleibt. Kommentar im Workflow, wie man später auf Push auf main umstellt.
- pre-commit-Hook ohne zusätzliches Paket (.githooks/ + git config core.hooksPath im npm-prepare-Skript, Prüfskript in scripts/): blockiert den Commit, wenn gestagte Dateien Begriffe aus data/private/verbotene-begriffe.txt enthalten (ganze Wörter, Groß-/Kleinschreibung beachten). Fehlt die Datei, nur Warnung.

Abnahme:
- npm run typecheck && npm run lint && npm test && npm run build grün
- npm run preview zeigt die Seite unter /Kalender-Organisator/
- ein Test-Commit mit einem verbotenen Begriff wird blockiert (danach Test-Commit verwerfen)

Committe in kleinen Schritten mit deutschen Commit-Messages. Pushen erst nach meinem OK.
```

## 5. Danach: ein Meilenstein pro Prompt

```
Setze Meilenstein M1 um. Erst Plan, dann Tests aus den Abnahmekriterien, dann Code. Am Ende typecheck, lint, test und build ausführen.
```

Genauso für M2, M3, M4. **Nach M4 ist die Seite vorzeigbar.** Vor M2 die offenen Fragen in `docs/ANFORDERUNGEN.md` Abschnitt 10 beantworten, vor allem die echte Versandfrist und die vermuteten Abhängigkeiten.

## 6. Checkliste: Repo veröffentlichen (nach M4)

Prompt an Claude Code:

```
Wir veröffentlichen das Repo. Durchsuche die gesamte Git-Historie (alle Commits, auch Commit-Messages) nach den Begriffen aus data/private/verbotene-begriffe.txt und nach Dateien unter data/private/. Zeig mir alle Treffer. Wenn keine: stelle deploy.yml zusätzlich auf Push auf main um und committe das.
```

Danach von Hand auf GitHub:
1. Settings → General → Danger Zone → Change visibility → Public
2. Settings → Pages → Source: „GitHub Actions“
3. Actions → Deploy → „Run workflow“, dann `https://meyerlars.github.io/Kalender-Organisator/` prüfen

Bei Treffern in der Historie **nicht** veröffentlichen, sondern erst bereinigen lassen.

## 7. Echte Daten lokal nutzen

Ab M3 in der Seite „Importieren“ wählen und `data/private/ar-zyklus-2026.json` laden. Die Daten bleiben in deinem Browser. Der Datensatz ist der vergangene Zyklus vom Herbst 2026; für den nächsten Zyklus brauchst du neue Daten oder die Zyklus-Vorlage aus M6.
