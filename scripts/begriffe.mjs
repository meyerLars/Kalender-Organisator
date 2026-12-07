// Reine Prüflogik für verbotene Begriffe (ohne Git, ohne Dateisystem), damit sie testbar ist.

/**
 * Liest die Begriffsliste: ein Begriff pro Zeile, leere Zeilen und Zeilen mit # werden ignoriert.
 * @param {string} text
 * @returns {string[]}
 */
export function ladeBegriffe(text) {
  return text
    .split(/\r?\n/)
    .map((zeile) => zeile.trim())
    .filter((zeile) => zeile !== '' && !zeile.startsWith('#'))
}

/** @param {string} s */
function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Regex für einen Begriff als ganzes Wort, mit Groß-/Kleinschreibung.
 * Wortgrenze = kein Buchstabe, keine Ziffer, kein Unterstrich davor/danach (Unicode, also auch Umlaute).
 * @param {string} begriff
 */
export function begriffRegex(begriff) {
  return new RegExp(`(?<![\\p{L}\\p{N}_])${escapeRegExp(begriff)}(?![\\p{L}\\p{N}_])`, 'u')
}

/**
 * @typedef {{ zeile: number, begriff: string }} Treffer
 */

/**
 * Findet alle Begriffe im Text, zeilenweise.
 * @param {string} text
 * @param {string[]} begriffe
 * @returns {Treffer[]}
 */
export function findeTreffer(text, begriffe) {
  const regexe = begriffe.map((begriff) => ({ begriff, regex: begriffRegex(begriff) }))
  /** @type {Treffer[]} */
  const treffer = []
  text.split(/\r?\n/).forEach((inhalt, index) => {
    for (const { begriff, regex } of regexe) {
      if (regex.test(inhalt)) treffer.push({ zeile: index + 1, begriff })
    }
  })
  return treffer
}

/**
 * Pfade, die nie committet werden dürfen (auch nicht mit git add -f).
 * @param {string} pfad
 */
export function istPrivaterPfad(pfad) {
  return pfad === 'data/private' || pfad.startsWith('data/private/')
}
