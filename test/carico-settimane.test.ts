// Il carico settimana per settimana (shared/carico-settimane.ts) e la sua lettura
// dall'archivio (caricoPaziente in main/dose.ts).
import { test } from 'vitest'
import assert from 'node:assert/strict'
import { archivioDiProva } from './archivio-di-prova'
import { getDb } from '../src/main/db'
import {
  avvisoCarico,
  caricoSettimane,
  type SedutaCarico,
  type SettimanaCarico
} from '../src/shared/carico-settimane'
import type { RigaConto } from '../src/shared/dose'
import { caricoPaziente, pazientiConDoloreInSalita } from '../src/main/dose'
import { creaEsercizio } from '../src/main/esercizi'
import { impostaSeduteSettimana } from '../src/main/pazienti'
import { creaSeduta } from '../src/main/sedute'
import type { SedutaInput } from '../src/shared/types'

archivioDiProva()

// 3 = quadricipite
const plio = (serie: string, rip: string): RigaConto => ({
  categoria_id: 1,
  tipo: 'plio_est',
  obiettivo: 'pliometria',
  gambe: 'due',
  serie,
  cluster: null,
  ripetizioni: rip
})
const quad = (serie: string, rip = '10'): RigaConto => ({
  categoria_id: 3,
  tipo: 'rinforzo',
  obiettivo: 'forza',
  gambe: 'due',
  serie,
  cluster: null,
  ripetizioni: rip
})
const seduta = (data: string, righe: RigaConto[], altro: Partial<SedutaCarico> = {}): SedutaCarico => ({
  data,
  fase_nome: 'RTP 1',
  campo: 0,
  dolore: null,
  sforzo: null,
  righe,
  ...altro
})

test("Le settimane: dalla piu' recente, con quelle vuote in mezzo, solo i numeri", () => {
  const r = caricoSettimane({
    sedute: [
      // settimana del 2 novembre: due sedute, una al campo
      seduta('2025-11-03', [plio('3', '30'), quad('3')], { dolore: 3, sforzo: 6 }),
      seduta('2025-11-05', [plio('2', '20'), quad('2')], { dolore: 2, sforzo: 7 }),
      seduta('2025-11-07', [plio('10', '10')], { campo: 1, fase_nome: 'Campo', dolore: 4 }),
      // la settimana del 10 novembre e' vuota; quella del 17 una seduta senza fase
      seduta('2025-11-18', [quad('4')], { fase_nome: null }),
      // nel futuro: non c'e'
      seduta('2025-12-30', [plio('9', '9')])
    ],
    oggi: '2025-11-20'
  })

  assert.deepEqual(
    r.settimane.map((s) => s.lunedi),
    ['2025-11-17', '2025-11-10', '2025-11-03']
  )
  assert.deepEqual(r.chiavi, ['plio_est', 'forza'])

  const [ultima, vuota, prima] = r.settimane
  assert.equal(ultima.inCorso, true)
  assert.equal(ultima.fase, null)
  assert.deepEqual(ultima.voci, { forza: 4 })

  assert.equal(vuota.sedute, 0)
  assert.deepEqual(vuota.voci, {})
  assert.equal(vuota.dolore, null)

  assert.equal(prima.sedute, 2)
  assert.equal(prima.seduteCampo, 1)
  assert.equal(prima.fase, 'RTP 1', "la fase al campo non e' quella della settimana")
  // pliometria: 90 + 40 = 130 (il campo non conta); forza: 3 + 2 serie
  assert.deepEqual(prima.voci, { plio_est: 130, forza: 5 })
  assert.deepEqual(prima.muscoli, { forza: [{ categoria: 3, fatto: 5 }] })
  // dolore e sforzo: la media di tutte, anche quella al campo
  assert.equal(prima.dolore, 3)
  assert.equal(prima.sforzo, 6.5)
})

test('Niente sedute: niente settimane e niente avviso', () => {
  assert.deepEqual(caricoSettimane({ sedute: [], oggi: '2025-11-01' }), { settimane: [], chiavi: [], avviso: null })
})

const sett = (dolore: number | null, plioEst: number, sedute = 2): SettimanaCarico => ({
  lunedi: '',
  domenica: '',
  inCorso: false,
  sedute,
  seduteCampo: 0,
  fase: null,
  voci: { plio_est: plioEst },
  muscoli: {},
  dolore,
  sforzo: null
})

test("L'avviso: il dolore sale due settimane di fila mentre sale il carico", () => {
  // dalla piu' recente
  assert.deepEqual(avvisoCarico([sett(4, 240), sett(3, 180), sett(2, 120)], ['plio_est']), {
    chiave: 'plio_est',
    valori: [120, 180, 240],
    dolori: [2, 3, 4]
  })
  // il dolore scende: niente
  assert.equal(avvisoCarico([sett(2, 240), sett(3, 180), sett(4, 120)], ['plio_est']), null)
  // il dolore sale di poco (meno di un punto in tutto): niente
  assert.equal(avvisoCarico([sett(2.6, 240), sett(2.3, 180), sett(2, 120)], ['plio_est']), null)
  // il carico scende: niente
  assert.equal(avvisoCarico([sett(4, 100), sett(3, 180), sett(2, 120)], ['plio_est']), null)
  // una settimana vuota in mezzo: niente
  assert.equal(avvisoCarico([sett(4, 240), sett(null, 0, 0), sett(2, 120)], ['plio_est']), null)
  // meno di tre settimane: niente
  assert.equal(avvisoCarico([sett(4, 240), sett(2, 120)], ['plio_est']), null)
})

test("Dall'archivio: sedute fino a oggi, voci e nomi dei muscoli", () => {
  const c = getDb()
  const ins = (sql: string, ...a: unknown[]): number => Number(c.prepare(sql).run(...a).lastInsertRowid)
  const pat = ins("INSERT INTO patologie (nome) VALUES ('LCA carico')")
  const fase = ins("INSERT INTO fasi (patologia_id, nome, ordine) VALUES (?, 'RTP 1 carico', 0)", pat)
  const rinforzo = ins("INSERT INTO categorie (nome) VALUES ('Rinforzo carico')")
  const quadId = ins("INSERT INTO categorie (nome, padre_id) VALUES ('Quadricipite carico', ?)", rinforzo)
  const plioId = ins("INSERT INTO categorie (nome) VALUES ('Pliometria carico')")
  const base = {
    serie_default: null,
    cluster_default: null,
    ripetizioni_default: null,
    rir_default: null,
    carico_default: null,
    unita_carico: null,
    recupero_cluster_default: null,
    recupero_default: null,
    nota_tecnica: null,
    link: null
  }
  const legExt = creaEsercizio({ ...base, nome: 'Leg extension carico', categoria_id: quadId, tipo: 'rinforzo' })
  const hop = creaEsercizio({ ...base, nome: 'Hop carico', categoria_id: plioId, gambe: 'una', tipo: 'plio_est' })

  const pz = ins("INSERT INTO pazienti (nome, cognome) VALUES ('Carico', 'Prova')")
  impostaSeduteSettimana(pz, 2)
  const riga = (esercizio_id: number, serie: string, ripetizioni: string) => ({
    esercizio_id,
    nome_libero: null,
    serie,
    cluster: null,
    ripetizioni,
    rir: null,
    carico: null,
    recupero_cluster: null,
    recupero: null,
    nota: null,
    monopodalico: 0 as const,
    sezioneIndex: 0
  })
  const nuova = (data: string, dolore: number | null, esercizi: SedutaInput['esercizi']): number =>
    creaSeduta({
      paziente_id: pz,
      data,
      ora: null,
      fase_id: fase,
      focus: null,
      dolore,
      sforzo: 5,
      segni: [],
      riferito_andamento: null,
      riferito: null,
      tecnica_ids: [],
      trattamento: null,
      note: null,
      sezioni: [{ sezione_id: null, nome: 'Esercizi', obiettivo: 'forza' }],
      esercizi
    })
  // lunedi' 6 ottobre 2025: 3 × 10 hop a una gamba = 60 contatti, 3 serie di leg extension
  nuova('2025-10-06', 2, [riga(hop, '3', '10'), riga(legExt, '3', '10')])
  nuova('2025-10-08', 4, [riga(hop, '2', '10')])
  // nel futuro lontano: non e' ancora fatta
  nuova('2099-01-05', 9, [riga(hop, '9', '10')])

  const r = caricoPaziente(pz)
  assert.equal(r.settimane.length, 1)
  const [s] = r.settimane
  assert.equal(s.lunedi, '2025-10-06')
  assert.equal(s.fase, 'RTP 1 carico')
  assert.equal(s.dolore, 3)
  assert.equal(s.sforzo, 5)
  // 60 + 40 contatti
  assert.deepEqual(s.voci, { plio_est: 100, forza: 3 })
  assert.deepEqual(r.nomi, { [quadId]: 'Quadricipite carico' })

  // un paziente senza sedute
  const vuoto = ins("INSERT INTO pazienti (nome, cognome) VALUES ('Senza', 'Sedute')")
  assert.deepEqual(caricoPaziente(vuoto), { settimane: [], chiavi: [], avviso: null, nomi: {} })
})

// L'elenco dei pazienti chiede l'avviso per tutti insieme e legge solo le ultime
// settimane: deve dire le stesse cose del conto completo, paziente per paziente.
test("L'avviso per tutti i pazienti insieme e' lo stesso del conto di ognuno", () => {
  const db = getDb()
  const ins = (sql: string, ...a: unknown[]): number => Number(db.prepare(sql).run(...a).lastInsertRowid)
  const cat = ins("INSERT INTO categorie (nome) VALUES ('Muscolo avviso')")
  const es = ins("INSERT INTO esercizi (nome, categoria_id, tipo) VALUES ('Leg press avviso', ?, 'rinforzo')", cat)
  // numeri sempre uguali a ogni giro, per avere ogni volta gli stessi casi
  let seme = 7
  const caso = (n: number): number => (seme = (seme * 48271) % 2147483647) % n
  const giorno = (fa: number): string => {
    const d = new Date()
    d.setDate(d.getDate() - fa)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }
  const pazienti: number[] = []
  for (let p = 0; p < 60; p++) {
    const pz = ins("INSERT INTO pazienti (nome, cognome) VALUES ('Avviso', ?)", String(p))
    pazienti.push(pz)
    const ultima = caso(40) - 5 // per qualcuno c'e' gia' una seduta fissata
    const salta = caso(4) === 0 ? 2 : -1 // a volte una settimana senza sedute
    for (let w = 0; w < 6; w++) {
      if (w === salta) continue
      // piu' indietro si va, meno dolore e meno carico: quasi sempre in salita
      const sed = ins(
        'INSERT INTO sedute (paziente_id, data, dolore) VALUES (?, ?, ?)',
        pz, giorno(ultima + w * 7 + caso(3)), caso(8) === 0 ? null : Math.max(0, 8 - w - caso(2))
      )
      const sez = ins("INSERT INTO seduta_sezioni (seduta_id, nome, ordine, obiettivo) VALUES (?, 'Forza', 0, 'forza')", sed)
      ins(
        "INSERT INTO seduta_esercizi (seduta_id, esercizio_id, seduta_sezione_id, serie, ripetizioni, ordine) VALUES (?, ?, ?, ?, '8', 0)",
        sed, es, sez, String(Math.max(1, 8 - w))
      )
    }
  }
  const insieme = pazientiConDoloreInSalita()
  const unoAUno = pazienti.filter((id) => caricoPaziente(id).avviso != null)
  assert.ok(unoAUno.length > 5 && unoAUno.length < 55, `casi misti: ${unoAUno.length}`)
  assert.deepEqual(pazienti.filter((id) => insieme.has(id)), unoAUno)
  // chi ha concluso non c'e' piu'
  db.prepare("UPDATE pazienti SET stato = 'concluso' WHERE id = ?").run(unoAUno[0])
  assert.ok(!pazientiConDoloreInSalita().has(unoAUno[0]))
})
