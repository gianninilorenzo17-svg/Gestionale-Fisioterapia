// L'elenco delle date delle sedute: un foglio con il nome del paziente e, mese
// per mese, i giorni in cui e' venuto. Niente esercizi ne' note. Ci sono le
// sedute fino a oggi (anche quelle al campo), non quelle programmate.
import { getDb } from './db'
import { esc } from './html'
import { oggiIso } from './export-cartella'

const daIso = (iso: string): Date => {
  const [a, m, g] = iso.split('-').map(Number)
  return new Date(a, m - 1, g)
}
const maiuscola = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1)
const inItaliano = (iso: string, opzioni: Intl.DateTimeFormatOptions): string =>
  daIso(iso).toLocaleDateString('it-IT', opzioni)
const conta = (n: number): string => `${n} ${n === 1 ? 'seduta' : 'sedute'}`

export function elencoSedute(
  pazienteId: number,
  oggi = oggiIso()
): { html: string; nome: string; cognome: string } {
  const db = getDb()
  const p = db.prepare('SELECT nome, cognome FROM pazienti WHERE id = ?').get(pazienteId) as
    { nome: string; cognome: string } | undefined
  if (!p) throw new Error('Paziente non trovato.')
  const date = (
    db
      .prepare('SELECT data FROM sedute WHERE paziente_id = ? AND data <= ? ORDER BY data, id')
      .all(pazienteId, oggi) as { data: string }[]
  ).map((r) => r.data)
  if (date.length === 0) throw new Error('Nessuna seduta da mettere in elenco.')

  const mesi = new Map<string, string[]>()
  for (const d of date) {
    const mese = d.slice(0, 7)
    mesi.set(mese, [...(mesi.get(mese) ?? []), d])
  }
  const blocchi = [...mesi.values()]
    .map((giorni) => {
      const titolo = maiuscola(inItaliano(giorni[0], { month: 'long', year: 'numeric' }))
      const righe = giorni
        .map(
          (d) =>
            `<li><i>${maiuscola(inItaliano(d, { weekday: 'short' }))}</i>${inItaliano(d, {
              day: 'numeric',
              month: 'long',
              year: 'numeric'
            })}</li>`
        )
        .join('')
      return `<section><h2>${titolo}<span>${conta(giorni.length)}</span></h2><ul>${righe}</ul></section>`
    })
    .join('')

  const html = `<!doctype html>
<html lang="it"><head><meta charset="utf-8"><title>Elenco delle sedute</title><style>
  @page { size: A4; margin: 16mm 15mm 18mm; }
  body { margin: 0; font: 11pt 'Segoe UI', system-ui, sans-serif; color: #222; }
  h1 { margin: 0; font-size: 19pt; }
  .sotto { margin: 2px 0 14px; padding-bottom: 8px; border-bottom: 2px solid #222; color: #666; }
  section { break-inside: avoid; }
  h2 { display: flex; justify-content: space-between; align-items: baseline; margin: 14px 0 6px;
       padding-bottom: 3px; border-bottom: 1px solid #ccc; font-size: 11pt; }
  h2 span { font-weight: 400; font-size: 9pt; color: #666; }
  ul { list-style: none; margin: 0; padding: 0; columns: 2; column-gap: 30px; }
  li { padding: 1px 0; break-inside: avoid; }
  i { display: inline-block; width: 38px; font-style: normal; color: #666; }
</style></head><body>
<h1>${esc(`${p.nome} ${p.cognome}`)}</h1>
<p class="sotto">Elenco delle sedute · ${conta(date.length)}</p>
${blocchi}
</body></html>`
  return { html, nome: p.nome, cognome: p.cognome }
}
