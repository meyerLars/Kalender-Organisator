#!/usr/bin/env node
// Prüft vor einem Commit, dass keine echten Begriffe oder privaten Dateien ins Repo gelangen.
//   node scripts/pruefe-begriffe.mjs                       prüft die gestagten Dateien (pre-commit)
//   node scripts/pruefe-begriffe.mjs --commit-msg <datei>  prüft die Commit-Message (commit-msg)
// Begriffsliste: data/private/verbotene-begriffe.txt. Fehlt sie, gibt es nur eine Warnung.

import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { findeTreffer, istPrivaterPfad, ladeBegriffe } from './begriffe.mjs'

const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim()
const begriffeDatei = join(root, 'data/private/verbotene-begriffe.txt')

/** @type {string[]} */
const fehler = []

/** @returns {string[] | null} */
function begriffeLesen() {
  if (!existsSync(begriffeDatei)) {
    console.warn(
      'Warnung: data/private/verbotene-begriffe.txt fehlt, Prüfung auf verbotene Begriffe übersprungen.',
    )
    return null
  }
  return ladeBegriffe(readFileSync(begriffeDatei, 'utf8'))
}

/** @param {string[]} args */
function git(args) {
  return execFileSync('git', args, { cwd: root, maxBuffer: 256 * 1024 * 1024 })
}

function pruefeGestagteDateien() {
  const pfade = git(['diff', '--cached', '--name-only', '-z', '--diff-filter=ACMR'])
    .toString('utf8')
    .split('\0')
    .filter(Boolean)

  for (const pfad of pfade) {
    if (istPrivaterPfad(pfad)) fehler.push(`${pfad}: Datei aus data/private/ ist gestaged`)
  }

  const begriffe = begriffeLesen()
  if (!begriffe || begriffe.length === 0) return

  for (const pfad of pfade) {
    if (istPrivaterPfad(pfad)) continue
    const inhalt = git(['show', `:${pfad}`])
    if (inhalt.includes(0)) continue // Binärdatei
    for (const t of findeTreffer(inhalt.toString('utf8'), begriffe)) {
      fehler.push(`${pfad}:${t.zeile}  [${t.begriff}]`)
    }
  }
}

/** @param {string} datei */
function pruefeCommitMessage(datei) {
  const begriffe = begriffeLesen()
  if (!begriffe || begriffe.length === 0) return
  // Kommentarzeilen von Git (#) werden nicht Teil der Message.
  const text = readFileSync(datei, 'utf8')
    .split(/\r?\n/)
    .map((zeile) => (zeile.startsWith('#') ? '' : zeile))
    .join('\n')
  for (const t of findeTreffer(text, begriffe)) {
    fehler.push(`Commit-Message, Zeile ${t.zeile}  [${t.begriff}]`)
  }
}

const [modus, datei] = process.argv.slice(2)
if (modus === '--commit-msg') {
  if (!datei) {
    console.error('Aufruf: pruefe-begriffe.mjs --commit-msg <datei>')
    process.exit(2)
  }
  pruefeCommitMessage(datei)
} else {
  pruefeGestagteDateien()
}

if (fehler.length > 0) {
  console.error('\nCommit blockiert: echte Daten gefunden (siehe CLAUDE.md, E14).\n')
  for (const f of fehler) console.error(`  ${f}`)
  console.error('\nBitte durch Demo-Begriffe ersetzen bzw. aus dem Index entfernen (git restore --staged <datei>).\n')
  process.exit(1)
}
