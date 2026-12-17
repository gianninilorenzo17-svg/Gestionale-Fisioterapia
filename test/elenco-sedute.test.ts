// L'elenco delle date delle sedute di un paziente.
import { test } from 'vitest'
import assert from 'node:assert/strict'
import { archivioDiProva } from './archivio-di-prova'
import { getDb } from '../src/main/db'
import { elencoSedute } from '../src/main/elenco-sedute'

archivioDiProva()

test('Le date divise per mese, senza le sedute programmate', () => {
  const id = Number(
    getDb().prepare("INSERT INTO pazienti (nome, cognome) VALUES ('Mario', 'Rossi')").run()
      .lastInsertRowid
  )
  assert.throws(() => elencoSedute(id, '2026-12-17'), /Nessuna seduta/)
  const metti = getDb().prepare('INSERT INTO sedute (paziente_id, data) VALUES (?, ?)')
  for (const d of ['2026-12-02', '2026-11-04', '2026-11-06', '2026-12-30']) metti.run(id, d)

  const { html } = elencoSedute(id, '2026-12-17')
  assert.ok(html.includes('<h1>Mario Rossi</h1>'))
  assert.ok(html.includes('3 sedute'))
  assert.ok(html.indexOf('Novembre 2026') < html.indexOf('Dicembre 2026'))
  assert.ok(html.includes('<i>Mer</i>2 dicembre 2026'))
  assert.ok(!html.includes('30 dicembre'), 'la programmata non c\'e\'')
})
