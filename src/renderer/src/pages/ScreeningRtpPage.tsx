import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  FileText,
  HelpCircle,
  Plus,
  Save,
  Trash2
} from 'lucide-react'
import StatoVuoto from '../components/StatoVuoto'
import type {
  RisultatoPunteggio,
  MisuraTest,
  PazienteDettaglio,
  ProtocolloScreening,
  ScreeningCompleto,
  ScreeningRiepilogo,
  ValoreScreening,
  VoceEseguita
} from '../../../shared/types'
import { toast, toastErrore } from '../components/Toast'
import { chiedi } from '../components/Conferma'
import Modale from '../components/Modale'
import CompilaQuestionario from '../components/CompilaQuestionario'
import { RisultatoCluster } from '../components/PunteggioCluster'
import MenuScelta from '../components/MenuScelta'
import { useSalvataggio } from '../salvataggio'
import { useScorciatoie } from '../scorciatoie'
import IndicatoreSalvataggio from '../components/IndicatoreSalvataggio'
import { errMsg, formatData, oggiIso } from '../lib'
import {
  riepilogoPedana,
  type GiornoPedana,
  type GruppoPedana
} from '../../../shared/pedana'
import { LSI_ATTENZIONE, LSI_OTTIMO } from '../../../shared/quadro'
import {
  arrotonda,
  DECIMALI_MISURA,
  DECIMALI_PERCENTUALE,
  esito,
  lsi as lsiDi,
  valoreDi,
  type RigaValore
} from '../../../shared/misure'

// Esecuzione di uno screening: si sceglie il paziente e uno dei protocolli
// programmati in Configurazione, e si scrivono i numeri misurati.
//
// I test si compilano; i protocolli si costruiscono altrove. Qui non si può
// aggiungere o togliere un test: quello che compare è esattamente il protocollo
// com'era il giorno in cui hai aperto lo screening.

// Chiave di un valore nella mappa di lavoro: misura, lato, prova.
const chiave = (misuraId: number, lato: string | null, prova: number | null): string =>
  `${misuraId}|${lato ?? ''}|${prova ?? ''}`

export default function ScreeningRtpPage({
  tornaAllElenco
}: {
  tornaAllElenco: number
}): React.JSX.Element {
  const [elenco, setElenco] = useState<ScreeningRiepilogo[]>([])
  // Due passi prima di arrivare ai numeri: l'elenco dei pazienti, poi i suoi
  // screening, poi quello aperto. Con dieci pazienti e cinque screening a testa
  // una lista sola diventerebbe illeggibile.
  const [pazienteId, setPazienteId] = useState<number | null>(null)
  const [apertoId, setApertoId] = useState<number | null>(null)
  const [nuovo, setNuovo] = useState(false)

  const carica = useCallback(async (): Promise<void> => {
    try {
      setElenco(await window.api.screeningSvolti.list(null))
    } catch (e) {
      toastErrore(errMsg(e))
    }
  }, [])

  useEffect(() => {
    void carica()
  }, [carica])

  useEffect(() => {
    if (tornaAllElenco === 0) return
    setApertoId(null)
    setPazienteId(null)
  }, [tornaAllElenco])

  if (apertoId != null) {
    return (
      <Esecuzione
        key={apertoId}
        id={apertoId}
        // si torna agli screening di quel paziente, anche se si era partiti da "nuovo screening"
        onIndietro={(paziente) => {
          setPazienteId(paziente)
          setApertoId(null)
        }}
        onSalvato={carica}
      />
    )
  }

  if (pazienteId != null) {
    return (
      <ScreeningDelPaziente
        screening={elenco.filter((s) => s.paziente_id === pazienteId)}
        onIndietro={() => setPazienteId(null)}
        onApri={setApertoId}
        onCambiato={carica}
      />
    )
  }

  // Un paziente per riga, con quanti screening ha e quando è l'ultimo.
  const pazienti = elenco
    .map((s) => s.paziente_id)
    .filter((id, i, a) => a.indexOf(id) === i)
    .map((id) => {
      const suoi = elenco.filter((s) => s.paziente_id === id)
      return { id, primo: suoi[0], quanti: suoi.length, ultimo: suoi[0].data }
    })

  return (
    <div className="page">
      <header className="page-header">
        <h2>Return To Play</h2>
      </header>

      <div className="scheda">
        <section className="card">
          <div className="card-header-row">
            <h3>Pazienti con screening</h3>
            <span className="row-actions">
              <button className="primary" title="Nuovo screening" onClick={() => setNuovo(true)}>
                <Plus size={18} />
              </button>
            </span>
          </div>
          {pazienti.length === 0 ? (
            <StatoVuoto
              icona={ClipboardCheck}
              titolo="Nessuno screening ancora"
              testo="Scegli un paziente e un protocollo: i test fatti qui si confrontano nel tempo e finiscono nel report."
              azione={{ etichetta: 'Nuovo screening', icona: Plus, onClick: () => setNuovo(true) }}
            />
          ) : (
            <ul className="sedute-list">
              {pazienti.map((p) => (
                <li key={p.id} className="riga-screening">
                  <button
                    className="nome-cliccabile"
                    title="Vedi i suoi screening"
                    onClick={() => setPazienteId(p.id)}
                  >
                    {p.primo.paziente_cognome} {p.primo.paziente_nome}
                  </button>
                  <span className="colonna-protocollo">
                    {p.quanti === 1 ? '1 screening' : `${p.quanti} screening`}
                  </span>
                  <span className="colonna-sport">{p.primo.sport}</span>
                  <span className="colonna-data">ultimo {formatData(p.ultimo)}</span>
                  <span />
                  <span className="row-actions">
                    <button title="Vedi i suoi screening" onClick={() => setPazienteId(p.id)}>
                      <ChevronRight size={18} />
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {nuovo && (
          <NuovoScreening
            onAnnulla={() => setNuovo(false)}
            onCreato={async (id) => {
              setNuovo(false)
              await carica()
              setApertoId(id)
            }}
          />
        )}
      </div>
    </div>
  )
}

// Gli screening di un solo paziente, e da qui il report che li mette a
// confronto.
function ScreeningDelPaziente({
  screening,
  onIndietro,
  onApri,
  onCambiato
}: {
  screening: ScreeningRiepilogo[]
  onIndietro: () => void
  onApri: (id: number) => void
  onCambiato: () => Promise<void>
}): React.JSX.Element {
  const [scelta, setScelta] = useState(false)
  const p = screening[0]
  // Esc torna all'elenco dei pazienti (con la finestra del report aperta chiude quella)
  useScorciatoie([{ tasto: 'Escape', azione: onIndietro, attiva: !scelta }])

  const elimina = async (s: ScreeningRiepilogo): Promise<void> => {
    if (
      !(await chiedi(
        `Eliminare lo screening del ${formatData(s.data)}?\nI valori misurati andranno persi.`
      ))
    ) {
      return
    }
    try {
      await window.api.screeningSvolti.remove(s.id)
      await onCambiato()
      if (screening.length === 1) onIndietro()
    } catch (e) {
      toastErrore(errMsg(e))
    }
  }

  if (!p) {
    onIndietro()
    return <p className="hint caricamento-ritardato">Caricamento…</p>
  }

  return (
    <div className="page">
      <header className="page-header builder-header">
        <h2>
          {p.paziente_cognome} {p.paziente_nome}
          <span className="titolo-sport"> · screening</span>
        </h2>
        <span className="row-actions">
          <button onClick={onIndietro}>
            <ChevronLeft size={18} /> Tutti i pazienti
          </button>
        </span>
      </header>

      <div className="scheda">
        <section className="card">
          <div className="card-header-row">
            <h3>Screening svolti</h3>
            <span className="row-actions">
              <button
                title="Report che confronta due screening"
                disabled={screening.length === 0}
                onClick={() => setScelta(true)}
              >
                <FileText size={18} /> Report
              </button>
            </span>
          </div>
          <ul className="sedute-list">
            {screening.map((s) => (
              <li key={s.id} className="riga-screening">
                <button
                  className="nome-cliccabile"
                  title="Apri lo screening"
                  onClick={() => onApri(s.id)}
                >
                  {formatData(s.data)}
                </button>
                <span className="colonna-protocollo">{s.protocollo_nome}</span>
                <span className="colonna-sport">{s.sport}</span>
                <span className="colonna-data" />
                {s.num_valori === 0 ? <span className="badge">da compilare</span> : <span />}
                <span className="row-actions">
                  <button className="danger" title="Elimina" onClick={() => void elimina(s)}>
                    <Trash2 size={18} />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {scelta && <SceltaConfronto screening={screening} onChiudi={() => setScelta(false)} />}
    </div>
  )
}

// I test con la pedana del paziente, da richiamare in un report di screening: non
// appartengono a uno screening, quindi si scelgono a parte (nessuno di default).
// Ogni riga e' un test, o la coppia destro/sinistro dello stesso. Non compare se
// il paziente non ne ha. `onCambia` riceve gli id delle registrazioni spuntate.
function SceltaPedana({
  pazienteId,
  onCambia
}: {
  pazienteId: number | undefined
  onCambia: (ids: number[]) => void
}): React.JSX.Element | null {
  const [gruppi, setGruppi] = useState<GruppoPedana[]>([])
  const [righe, setRighe] = useState<Set<string>>(new Set())
  useEffect(() => {
    if (pazienteId == null) return
    window.api.pedana
      .archivio(pazienteId)
      .then((a) => setGruppi(riepilogoPedana(a)))
      .catch(() => setGruppi([]))
  }, [pazienteId])

  const chiaveRiga = (g: GruppoPedana, r: GiornoPedana): string =>
    `${g.chiave}|${r.test.map((t) => t.id).join(',')}`
  const cambia = (chiave: string, dentro: boolean): void => {
    const nuovo = new Set(righe)
    if (dentro) nuovo.add(chiave)
    else nuovo.delete(chiave)
    setRighe(nuovo)
    onCambia(
      gruppi.flatMap((g) =>
        g.giorni.filter((r) => nuovo.has(chiaveRiga(g, r))).flatMap((r) => r.test.map((t) => t.id))
      )
    )
  }
  const descrizione = (g: GruppoPedana, r: GiornoPedana): string => {
    const date = r.dataFine
      ? `${formatData(r.data)} – ${formatData(r.dataFine)}`
      : formatData(r.data)
    return `${date} · ${g.nome}`
  }

  if (gruppi.length === 0) return null
  return (
    <>
      <div className="sotto-titolo">Test con pedana (facoltativo)</div>
      <p className="modal-testo">
        Spunta i test della pedana da portare nel report: compaiono in una sezione a parte, a
        confronto fra loro.
      </p>
      <div className="checkbox-list">
        {gruppi.flatMap((g) =>
          g.giorni.map((r) => (
            <label key={chiaveRiga(g, r)} className="checkbox-inline">
              <input
                type="checkbox"
                checked={righe.has(chiaveRiga(g, r))}
                onChange={(e) => cambia(chiaveRiga(g, r), e.target.checked)}
              />
              {descrizione(g, r)}
            </label>
          ))
        )}
      </div>
    </>
  )
}

// Quali screening mettere nel report. Due sono la scelta giusta quasi sempre —
// il prima e il dopo — ma se ne possono spuntare di più: ogni screening in più
// e' un punto in più sulle linee dell'andamento.
function SceltaConfronto({
  screening,
  onChiudi
}: {
  screening: ScreeningRiepilogo[]
  onChiudi: () => void
}): React.JSX.Element {
  // L'elenco arriva dal più recente: i due in cima sono il confronto naturale.
  const [scelti, setScelti] = useState<number[]>(screening.slice(0, 2).map((s) => s.id))

  // i test con la pedana spuntati (si scelgono a parte, nessuno di default)
  const pazienteId = screening[0]?.paziente_id
  const [pedanaIds, setPedanaIds] = useState<number[]>([])
  // Esc chiude la finestra, ovunque sia il cursore
  useScorciatoie([{ tasto: 'Escape', azione: onChiudi, inCasella: true }])

  const cambia = (id: number, dentro: boolean): void =>
    setScelti((prec) => (dentro ? [...prec, id] : prec.filter((x) => x !== id)))

  const apri = async (): Promise<void> => {
    // dal più vecchio al più recente: l'ultimo è quello che si legge nelle
    // tabelle del report
    const ordinati = screening
      .filter((s) => scelti.includes(s.id))
      .slice()
      .reverse()
      .map((s) => s.id)
    try {
      await window.api.screeningSvolti.anteprimaReport(ordinati, pedanaIds)
      onChiudi()
    } catch (e) {
      toastErrore(errMsg(e))
    }
  }

  // Invio e clic fuori aprono il report come farebbe il pulsante "primary",
  // ma solo se c'e' almeno uno screening spuntato (come il suo "disabled");
  // altrimenti chiudono e basta.
  const confermaAttuale = (): void | Promise<void> => (scelti.length > 0 ? apri() : onChiudi())

  return (
    <Modale onConferma={confermaAttuale}>
      <h3>Quali screening mettere a confronto?</h3>
      <p className="modal-testo">
        Il più recente fra quelli spuntati è quello che si legge nelle tabelle; gli altri diventano
        i punti dei grafici dell&apos;andamento.
      </p>
      <div className="checkbox-list">
        {screening.map((s) => (
          <label key={s.id} className="checkbox-inline">
            <input
              type="checkbox"
              checked={scelti.includes(s.id)}
              onChange={(e) => cambia(s.id, e.target.checked)}
            />
            {formatData(s.data)} · {s.protocollo_nome}
            {s.num_valori === 0 && ' · vuoto'}
          </label>
        ))}
      </div>
      <SceltaPedana pazienteId={pazienteId} onCambia={setPedanaIds} />
      <div className="modal-actions">
        {scelti.length > 2 && (
          <span className="hint">
            Con più di due i grafici si affollano: due si leggono meglio.
          </span>
        )}
        <span className="spacer" />
        <button onClick={onChiudi}>Annulla</button>
        <button className="primary" disabled={scelti.length === 0} onClick={() => void apri()}>
          <FileText size={16} /> Apri il report
        </button>
      </div>
    </Modale>
  )
}

function NuovoScreening({
  onAnnulla,
  onCreato
}: {
  onAnnulla: () => void
  onCreato: (id: number) => Promise<void>
}): React.JSX.Element {
  const [pazienti, setPazienti] = useState<PazienteDettaglio[]>([])
  const [protocolli, setProtocolli] = useState<ProtocolloScreening[]>([])
  const [pazienteId, setPazienteId] = useState<number | ''>('')
  const [protocolloId, setProtocolloId] = useState<number | ''>('')
  const [data, setData] = useState(oggiIso())
  // i protocolli consigliati per la patologia del paziente scelto
  const [consigliati, setConsigliati] = useState<number[]>([])
  // Un protocollo scelto a mano resta anche cambiando paziente; quello messo dal
  // programma (era l'unico consigliato) segue il paziente.
  const sceltoAMano = useRef(false)
  const ultimoPaziente = useRef<number | ''>('')

  const scegliPaziente = async (id: number | ''): Promise<void> => {
    setPazienteId(id)
    ultimoPaziente.current = id
    const patologia = pazienti.find((p) => p.id === id)?.patologia_id
    let ids: number[] = []
    try {
      if (patologia != null) ids = await window.api.patologie.protocolli(patologia)
    } catch {
      // senza consigli si sceglie dall'elenco, come sempre
    }
    if (ultimoPaziente.current !== id) return
    const visibili = protocolli.filter((p) => ids.includes(p.id)).map((p) => p.id)
    setConsigliati(visibili)
    if (!sceltoAMano.current) setProtocolloId(visibili.length === 1 ? visibili[0] : '')
  }

  useEffect(() => {
    void window.api.pazienti.list().then(setPazienti)
    void window.api.screening.list(null).then(setProtocolli)
  }, [])

  const crea = async (): Promise<void> => {
    if (pazienteId === '' || protocolloId === '') return
    try {
      await onCreato(
        await window.api.screeningSvolti.create(Number(pazienteId), Number(protocolloId), data)
      )
    } catch (e) {
      toastErrore(errMsg(e))
    }
  }

  // Esc chiude senza creare niente, ovunque sia il cursore
  useScorciatoie([{ tasto: 'Escape', azione: onAnnulla, inCasella: true }])

  // Invio e clic fuori valgono come "Comincia", ma solo quando paziente e
  // protocollo sono scelti (come il suo "disabled"); altrimenti chiudono e
  // basta, senza creare uno screening vuoto.
  const confermaAttuale = (): void | Promise<void> =>
    pazienteId !== '' && protocolloId !== '' ? crea() : onAnnulla()

  return (
    <Modale
      overlayClassName="modal-overlay-contenuto"
      className="modal-nuovo-screening"
      onConferma={confermaAttuale}
    >
      <h3>Nuovo screening</h3>
      {protocolli.length === 0 && (
        <p className="hint">
          Non hai ancora protocolli: creane uno in Configurazione, scheda &ldquo;Protocolli di screening&rdquo;.
        </p>
      )}
      <div className="riga-campi">
        <label>
          Paziente
          <MenuScelta
            placeholder="— scegli —"
            valore={pazienteId}
            opzioni={pazienti.map((p) => ({ valore: p.id, etichetta: `${p.cognome} ${p.nome}` }))}
            onScegli={(id) => void scegliPaziente(id)}
            cercabile
            segnaposto="Cerca per nome…"
            placeholderSceglibile={false}
          />
        </label>
        <label>
          Protocollo
          <MenuScelta
            placeholder="— scegli —"
            valore={protocolloId}
            opzioni={[...protocolli]
              .sort((a, b) => Number(consigliati.includes(b.id)) - Number(consigliati.includes(a.id)))
              .map((p) => ({
                valore: p.id,
                etichetta: `${p.sport} · ${p.nome}${consigliati.includes(p.id) ? ' (consigliato)' : ''}`
              }))}
            onScegli={(id) => {
              sceltoAMano.current = true
              setProtocolloId(id)
            }}
            cercabile
            segnaposto="Cerca per sport o nome…"
            placeholderSceglibile={false}
          />
        </label>
        <label className="data-field">
          Data
          <input type="date" value={data} onChange={(e) => setData(e.target.value)} />
        </label>
      </div>
      <div className="modal-actions">
        <button onClick={onAnnulla}>Annulla</button>
        <button
          className="primary"
          disabled={pazienteId === '' || protocolloId === ''}
          onClick={() => void crea()}
        >
          Comincia
        </button>
      </div>
    </Modale>
  )
}

function Esecuzione({
  id,
  onIndietro,
  onSalvato
}: {
  id: number
  onIndietro: (pazienteId: number) => void
  onSalvato: () => Promise<void>
}): React.JSX.Element {
  const [dati, setDati] = useState<ScreeningCompleto | null>(null)
  // I valori si tengono come testo mentre si scrivono: "1," a metà digitazione
  // non è ancora un numero, e convertirlo subito cancellerebbe la virgola.
  const [valori, setValori] = useState<Record<string, string>>({})
  const [data, setData] = useState('')
  const [note, setNote] = useState('')
  const [modificato, setModificato] = useState(false)
  // Questionario da compilare adesso, se ce n'e' uno aperto.
  const [compila, setCompila] = useState<number | null>(null)
  // La finestra che chiede quali test della pedana mettere nel report.
  const [sceltaReport, setSceltaReport] = useState(false)
  // Il punteggio del cluster sui valori salvati; null se il protocollo non ne ha.
  const [risultato, setRisultato] = useState<RisultatoPunteggio | null>(null)
  // Chiudendo il programma, o uscendo da questa scheda, con valori non
  // salvati: si salvano da soli.
  const salvataggio = useSalvataggio(modificato)
  // L'ultimo screening dello stesso protocollo fatto prima di questo: serve a
  // scrivere accanto a ogni test com'era andata la volta scorsa.
  const [prima, setPrima] = useState<{ data: string; valori: RigaValore[] } | null>(null)
  // La parte dell'indice a cui si e' saltati per ultima.
  const [parteAttiva, setParteAttiva] = useState('parte-0')

  const aggiornaPunteggio = useCallback((): void => {
    window.api.screeningSvolti
      .punteggio(id)
      .then(setRisultato)
      .catch(() => setRisultato(null))
  }, [id])

  useEffect(aggiornaPunteggio, [aggiornaPunteggio])

  useEffect(() => {
    window.api.screeningSvolti
      .get(id)
      .then((d) => {
        setDati(d)
        setData(d.sessione.data)
        setNote(d.sessione.note ?? '')
        setValori(
          Object.fromEntries(
            d.valori.map((v) => [chiave(v.misura_id, v.lato, v.prova), String(v.valore)])
          )
        )
      })
      .catch((e) => toastErrore(errMsg(e)))
  }, [id])

  useEffect(() => {
    if (!dati) return
    const s = dati.sessione
    let vivo = true
    window.api.screeningSvolti
      .list(s.paziente_id)
      .then(async (tutti) => {
        const precedenti = tutti
          .filter(
            (x) =>
              x.id !== id &&
              x.protocollo_nome === s.protocollo_nome &&
              (x.data < s.data || (x.data === s.data && x.id < id))
          )
          .sort((a, b) => (a.data === b.data ? b.id - a.id : a.data < b.data ? 1 : -1))
        const ultimo = precedenti[0]
        if (!ultimo) return
        const d = await window.api.screeningSvolti.get(ultimo.id)
        if (vivo) setPrima({ data: ultimo.data, valori: d.valori })
      })
      .catch(() => undefined)
    return () => {
      vivo = false
    }
  }, [dati, id])

  salvataggio.funzione.current = () => salva()
  const salva = async (): Promise<boolean> => {
    const daSalvare: ValoreScreening[] = []
    for (const [k, testo] of Object.entries(valori)) {
      const numero = Number(testo.replace(',', '.'))
      if (testo.trim() === '' || !Number.isFinite(numero)) continue
      const [misura, lato, prova] = k.split('|')
      daSalvare.push({
        misura_id: Number(misura),
        lato: lato === '' ? null : (lato as 'dx' | 'sx'),
        prova: prova === '' ? null : Number(prova),
        valore: numero
      })
    }
    try {
      await window.api.screeningSvolti.salva(id, data, note.trim() || null, daSalvare)
      setModificato(false)
      aggiornaPunteggio()
      await onSalvato()
      toast('Screening salvato.')
      return true
    } catch (e) {
      toastErrore(errMsg(e))
      return false
    }
  }

  // I valori non salvati si salvano da soli uscendo (vedi useSalvaUscendo
  // sopra): qui si torna indietro e basta.
  const indietro = (): void => {
    if (dati) onIndietro(dati.sessione.paziente_id)
  }
  // Esc torna agli screening del paziente (i valori non salvati si salvano da soli
  // uscendo), ovunque sia il cursore; non se c'e' una finestra aperta sopra.
  useScorciatoie([
    {
      tasto: 'Escape',
      azione: indietro,
      attiva: compila == null && !sceltaReport,
      inCasella: true
    }
  ])

  // Salva e torna alla schermata del paziente con tutti i suoi screening.
  const salvaEChiudi = async (): Promise<void> => {
    if ((await salvataggio.salva()) && dati) onIndietro(dati.sessione.paziente_id)
  }

  // Il report legge dall'archivio, non dalle caselle: senza salvare mostrerebbe
  // i valori di prima.
  const apriReport = async (): Promise<void> => {
    if (modificato) {
      if (
        !(await chiedi('Ci sono valori non salvati: il report non li conterrebbe.\n\nSalvo prima?'))
      ) {
        return
      }
      if (!(await salvataggio.salva())) return
    }
    // se il paziente ha test con la pedana si chiede se metterne nel report
    try {
      const pedana = riepilogoPedana(await window.api.pedana.archivio(dati!.sessione.paziente_id))
      if (pedana.length > 0) {
        setSceltaReport(true)
        return
      }
      await window.api.screeningSvolti.anteprimaReport([id])
    } catch (e) {
      toastErrore(errMsg(e))
    }
  }

  const scrivi = (k: string, testo: string): void => {
    setValori((prec) => ({ ...prec, [k]: testo }))
    setModificato(true)
  }

  if (!dati) return <p className="hint caricamento-ritardato">Caricamento…</p>

  // Una voce e' "fatta" se ha almeno un numero scritto (o il questionario
  // compilato): l'indice a sinistra conta quante ne mancano.
  const voceFatta = (v: VoceEseguita): boolean =>
    v.tipo === 'questionario'
      ? v.compilazione_id != null
      : v.misure.some(
          (m) =>
            m.id != null &&
            Object.entries(valori).some(([k, t]) => k.startsWith(`${m.id}|`) && t.trim() !== '')
        )
  const vaiAllaParte = (chiaveParte: string): void => {
    setParteAttiva(chiaveParte)
    document
      .getElementById(`scr-${chiaveParte}`)
      ?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }

  return (
    <div className="page pagina-compila-screening">
      {/* Testata che resta in vista: chi e', che screening, la data e il
          salvataggio sempre a portata, senza tornare in cima o in fondo. */}
      <div className="val-testa scr-testa">
        <button className="leggero" onClick={() => void indietro()}>
          <ChevronLeft size={18} /> Screening
        </button>
        <div className="scr-chi">
          <h2>
            {dati.sessione.paziente_cognome} {dati.sessione.paziente_nome}
          </h2>
          <span>
            {dati.sessione.protocollo_nome} · {dati.sessione.sport}
          </span>
        </div>
        <label className="campo-data-pillola">
          <small>Data</small>
          <input
            type="date"
            value={data}
            onChange={(e) => {
              setData(e.target.value)
              setModificato(true)
            }}
          />
        </label>
        <span className="val-spazio" />
        <IndicatoreSalvataggio stato={salvataggio.stato} errore={salvataggio.errore} />
        <button title="Guarda il report, poi lo scarichi da lì" onClick={() => void apriReport()}>
          <FileText size={16} /> Report
        </button>
        <button
          className="primary"
          disabled={!modificato || salvataggio.stato === 'salvo'}
          onClick={() => void salvaEChiudi()}
        >
          <Save size={18} /> Salva
        </button>
      </div>

      <div className="scr-corpo">
        <nav className="scr-indice" aria-label="Parti dello screening">
          {dati.sezioni.map((sez, i) => {
            const fatte = sez.voci.filter(voceFatta).length
            const completa = sez.voci.length > 0 && fatte === sez.voci.length
            return (
              <button
                key={i}
                className={[parteAttiva === `parte-${i}` ? 'attiva' : '', completa ? 'completa' : '']
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => vaiAllaParte(`parte-${i}`)}
              >
                <b>{sez.nome}</b>
                <small>
                  {fatte}/{sez.voci.length}
                  {completa ? ' ✓' : ''}
                </small>
              </button>
            )
          })}
          <button
            className={parteAttiva === 'note' ? 'attiva' : ''}
            onClick={() => vaiAllaParte('note')}
          >
            <b>Note</b>
            <small>{note.trim() ? 'scritte' : 'facoltative'}</small>
          </button>
          {risultato && (
            <button
              className={parteAttiva === 'punteggio' ? 'attiva' : ''}
              onClick={() => vaiAllaParte('punteggio')}
            >
              <b>Punteggio</b>
              <small>
                {String(risultato.totale ?? '—').replace('.', ',')} /{' '}
                {String(risultato.massimo ?? '—').replace('.', ',')}
              </small>
            </button>
          )}
        </nav>

        <div className="scr-colonna">
          {dati.sezioni.length === 0 && (
            <p className="hint">
              Il protocollo di questo screening è stato eliminato: restano i valori già salvati.
            </p>
          )}
          {dati.sezioni.map((sez, i) => (
            <section key={i} id={`scr-parte-${i}`} className="card sezione-screening">
              <h3>
                {sez.nome}
                <span className="scr-quanti">
                  {sez.voci.filter(voceFatta).length} di {sez.voci.length}
                </span>
              </h3>
              {sez.voci.length === 0 && <p className="hint">Nessun test in questa sezione.</p>}
              {sez.voci.map((v, j) => (
                <Voce
                  key={j}
                  voce={v}
                  valori={valori}
                  onScrivi={scrivi}
                  onCompila={(questionarioId) => setCompila(questionarioId)}
                  artoOperato={dati.sessione.arto_operato}
                  prima={prima}
                />
              ))}
            </section>
          ))}

          {/* Solo per i protocolli che hanno un punteggio: gli altri non mostrano niente. */}
          {risultato && (
            <div id="scr-punteggio">
              <RisultatoCluster risultato={risultato} daAggiornare={modificato} />
            </div>
          )}

          <section id="scr-note" className="card note-screening">
            <label>
              Note (facoltative)
              <textarea
                rows={3}
                placeholder="es. terreno bagnato, atleta reduce da influenza, test interrotto per dolore"
                value={note}
                onChange={(e) => {
                  setNote(e.target.value)
                  setModificato(true)
                }}
              />
            </label>
          </section>
        </div>
      </div>

      {sceltaReport && (
        <ReportConPedana
          sessioneId={id}
          pazienteId={dati.sessione.paziente_id}
          onChiudi={() => setSceltaReport(false)}
        />
      )}

      {/* Il questionario si compila da qui e si salva nella scheda del paziente
          come tutti gli altri, con la sua data: allo screening resta collegato,
          ma non e' una copia a parte. */}
      {compila != null && (
        <CompilaQuestionario
          pazienteId={dati.sessione.paziente_id}
          questionarioId={compila}
          compilazione={null}
          soloLettura={false}
          onChiudi={(compilazioneId) => {
            const q = compila
            setCompila(null)
            if (compilazioneId == null || q == null) return
            void window.api.screeningSvolti
              .collegaQuestionario(id, q, compilazioneId)
              .then(() => window.api.screeningSvolti.get(id))
              .then((d) => {
                setDati(d)
                aggiornaPunteggio()
              })
              .catch((e) => toastErrore(errMsg(e)))
          }}
        />
      )}
    </div>
  )
}

// Il report di un solo screening: prima di aprirlo si sceglie se aggiungere dei test
// con la pedana (i test della pedana non appartengono a uno screening).
function ReportConPedana({
  sessioneId,
  pazienteId,
  onChiudi
}: {
  sessioneId: number
  pazienteId: number
  onChiudi: () => void
}): React.JSX.Element {
  const [pedanaIds, setPedanaIds] = useState<number[]>([])
  useScorciatoie([{ tasto: 'Escape', azione: onChiudi, inCasella: true }])
  const apri = async (): Promise<void> => {
    try {
      await window.api.screeningSvolti.anteprimaReport([sessioneId], pedanaIds)
      onChiudi()
    } catch (e) {
      toastErrore(errMsg(e))
    }
  }
  return (
    <Modale onConferma={apri}>
      <h3>Report dello screening</h3>
      <SceltaPedana pazienteId={pazienteId} onCambia={setPedanaIds} />
      <div className="modal-actions">
        <span className="spacer" />
        <button onClick={onChiudi}>Annulla</button>
        <button className="primary" onClick={() => void apri()}>
          <FileText size={16} /> Apri il report
        </button>
      </div>
    </Modale>
  )
}

function Voce({
  voce,
  valori,
  onScrivi,
  onCompila,
  artoOperato,
  prima
}: {
  voce: VoceEseguita
  valori: Record<string, string>
  onScrivi: (k: string, testo: string) => void
  onCompila: (questionarioId: number) => void
  artoOperato: 'dx' | 'sx' | null
  prima: { data: string; valori: RigaValore[] } | null
}): React.JSX.Element {
  const [mostraComeSiFa, setMostraComeSiFa] = useState(false)

  if (voce.tipo === 'questionario') {
    return (
      <div className="voce-test">
        <div className="voce-testata">
          <span className="voce-nome">{voce.nome}</span>
          <span className="badge">questionario</span>
        </div>
        {voce.compilazione_id != null ? (
          <p className="hint">
            <ClipboardList size={14} /> Compilato il {formatData(voce.compilazione_data ?? '')}
            {voce.fascia && ` · ${voce.fascia}`}
          </p>
        ) : (
          <button onClick={() => onCompila(voce.questionario_id)}>
            <ClipboardList size={16} /> Compila
          </button>
        )}
      </div>
    )
  }

  const lati: ('dx' | 'sx' | null)[] = voce.per_lato ? ['dx', 'sx'] : [null]

  return (
    <div className="voce-test">
      <div className="voce-testata">
        <span className="voce-nome">{voce.nome}</span>
        {voce.per_lato === 1 && <span className="badge">per lato</span>}
        {/* Come si esegue il test si legge solo se serve: qui davanti servono le
            caselle, non il ripasso del protocollo. */}
        {voce.protocollo && (
          <button
            className="btn-icona-tonda"
            title={mostraComeSiFa ? 'Nascondi come si esegue' : 'Come si esegue'}
            onClick={() => setMostraComeSiFa(!mostraComeSiFa)}
          >
            <HelpCircle size={16} />
          </button>
        )}
      </div>
      {voce.protocollo && mostraComeSiFa && <p className="hint">{voce.protocollo}</p>}
      {voce.misure.length === 0 ? (
        <p className="hint">
          Questo test non ha misure: definiscile in Configurazione, &ldquo;Test di
          valutazione&rdquo;.
        </p>
      ) : (
        voce.misure.map((m) => (
          <Misura
            key={m.id ?? m.nome}
            misura={m}
            misure={voce.misure}
            prove={voce.prove}
            lati={lati}
            lsiCutoff={voce.lsi_cutoff}
            artoOperato={artoOperato}
            valori={valori}
            onScrivi={onScrivi}
            prima={prima}
          />
        ))
      )}
    </div>
  )
}

function Misura({
  misura,
  misure,
  prove,
  lati,
  lsiCutoff,
  artoOperato,
  valori,
  onScrivi,
  prima
}: {
  misura: MisuraTest
  // Tutte le misure del test: servono a chi si calcola dalle altre.
  misure: MisuraTest[]
  prove: number
  lati: ('dx' | 'sx' | null)[]
  lsiCutoff: number | null
  artoOperato: 'dx' | 'sx' | null
  valori: Record<string, string>
  onScrivi: (k: string, testo: string) => void
  prima: { data: string; valori: RigaValore[] } | null
}): React.JSX.Element {
  const misuraId = misura.id ?? 0
  const calcolata = misura.calcolo != null && misura.calcolo_a != null && misura.calcolo_b != null
  // Le misure "a ogni prova" hanno una casella per prova; le altre una sola.
  const colonne = misura.per_prova === 1 ? Array.from({ length: prove }, (_, i) => i + 1) : [null]

  // Le caselle diventano le stesse righe che il report legge dal database, e da
  // li' i calcoli sono quelli di shared/misure: prova migliore nel verso giusto,
  // misure calcolate anche da altre calcolate, LSI dei tempi girato. Prima qui
  // c'era una copia a parte di quei calcoli, e schermo e report potevano dire
  // due cose diverse.
  const righe = useMemo((): RigaValore[] => {
    const tutte: RigaValore[] = []
    for (const m of misure) {
      if (m.id == null) continue
      const prove_ = m.per_prova === 1 ? Array.from({ length: prove }, (_, i) => i + 1) : [null]
      for (const lato of lati) {
        for (const prova of prove_) {
          const t = valori[chiave(m.id, lato, prova)]
          if (t == null || t.trim() === '') continue
          const n = Number(t.replace(',', '.'))
          if (Number.isFinite(n)) tutte.push({ misura_id: m.id, lato, prova, valore: n })
        }
      }
    }
    return tutte
  }, [valori, misure, lati, prove])

  const sintesi = new Map<string, number | null>(
    lati.map((lato) => [lato ?? '', valoreDi(righe, misura, misure, lato)])
  )

  const dx = sintesi.get('dx') ?? null
  const sx = sintesi.get('sx') ?? null
  // L'LSI vero e' arto operato rispetto all'arto sano. Senza sapere quale sia
  // l'operato resta il confronto fra i due lati, che dice quanto sono diversi
  // ma non in che verso.
  const lsi = lati.length === 2 ? lsiDi(dx, sx, artoOperato, misura.cutoff_direzione) : null
  const superato = esito(lsi, lsiCutoff)
  // Il colore dell'LSI: con la soglia del test vale quella, altrimenti 90 / 80.
  const livello =
    lsi == null
      ? ''
      : lsiCutoff != null
        ? superato
          ? 'ok'
          : 'no'
        : lsi >= LSI_OTTIMO
          ? 'ok'
          : lsi >= LSI_ATTENZIONE
            ? 'att'
            : 'no'

  // Com'era andata la volta scorsa: l'LSI se il test ha due lati, altrimenti il valore.
  let testoPrima: string | null = null
  if (prima && !calcolata) {
    if (lati.length === 2) {
      const l = lsiDi(
        valoreDi(prima.valori, misura, misure, 'dx'),
        valoreDi(prima.valori, misura, misure, 'sx'),
        artoOperato,
        misura.cutoff_direzione
      )
      if (l != null) {
        testoPrima = `${arrotonda(l, DECIMALI_PERCENTUALE).toFixed(DECIMALI_PERCENTUALE)}%`
      }
    } else {
      const v = valoreDi(prima.valori, misura, misure, null)
      if (v != null) testoPrima = arrotonda(v, DECIMALI_MISURA).toFixed(DECIMALI_MISURA)
    }
    if (testoPrima != null) {
      const giorno = new Date(`${prima.data}T12:00:00`).toLocaleDateString('it-IT', {
        day: 'numeric',
        month: 'short'
      })
      testoPrima = `${testoPrima} · ${giorno}`
    }
  }

  return (
    <div className="misura-riga">
      <div className="misura-nome">
        {misura.nome}
        {misura.unita && <span className="unita"> ({misura.unita})</span>}
        {calcolata && <span className="unita"> — calcolata</span>}
      </div>
      {/* La tabella scorre di lato dentro al suo riquadro: con il testo
          ingrandito non ci sta piu' in larghezza, e prima usciva fuori. */}
      <div className="tabella-scorre">
        <table className="tabella-misura">
          <thead>
            <tr>
              <th />
              {!calcolata &&
                colonne.map((c) => (
                  <th key={c ?? 'unica'}>{c == null ? 'Valore' : `Prova ${c}`}</th>
                ))}
              <th>
                {calcolata
                  ? 'Risultato'
                  : misura.riassunto === 'media'
                    ? 'Media'
                    : misura.riassunto === 'peggiore'
                      ? 'Peggiore'
                      : 'Migliore'}
              </th>
            </tr>
          </thead>
          <tbody>
            {lati.map((lato) => (
              <tr key={lato ?? 'unico'}>
                <th>
                  {lato == null ? '' : lato === 'dx' ? 'Destra' : 'Sinistra'}
                  {lato != null && artoOperato === lato && (
                    <span className="unita"> (interessato)</span>
                  )}
                </th>
                {!calcolata &&
                  colonne.map((c) => (
                    <td key={c ?? 'unica'}>
                      <input
                        inputMode="decimal"
                        value={valori[chiave(misuraId, lato, c)] ?? ''}
                        onChange={(e) => onScrivi(chiave(misuraId, lato, c), e.target.value)}
                      />
                    </td>
                  ))}
                <td className="valore-sintesi">
                  {sintesi.get(lato ?? '') != null
                    ? arrotonda(Number(sintesi.get(lato ?? '')), DECIMALI_MISURA).toFixed(
                        DECIMALI_MISURA
                      )
                    : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="misura-esito">
        {lsi != null && (
          <span className={`pillola-lsi ${livello}`}>
            {artoOperato != null ? 'LSI' : 'Simmetria'}{' '}
            {arrotonda(lsi, DECIMALI_PERCENTUALE).toFixed(DECIMALI_PERCENTUALE)}%
          </span>
        )}
        {lsi != null && lsiCutoff != null && (
          <small>
            {superato ? 'superato' : 'sotto la soglia'} del {lsiCutoff}%
          </small>
        )}
        {testoPrima != null && <small className="misura-prima">La volta prima: {testoPrima}</small>}
      </div>
    </div>
  )
}
