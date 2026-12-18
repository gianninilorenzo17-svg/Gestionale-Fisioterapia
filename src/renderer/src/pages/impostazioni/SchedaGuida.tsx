import { Fragment, useMemo, useState } from 'react'
import { ChevronRight, Search, X } from 'lucide-react'
import type { ArgomentoGuida, ElementoGuida } from './guida/modello'
import { ARGOMENTI } from './guida/contenuti'
import { cercaArgomenti, evidenzia, paroleCercate, vociPercorso } from './guida/ricerca'
import { COSA_VUOI_FARE, SE_QUALCOSA_NON_VA, type CompitoGuida } from './guida/compiti'
import { useScorciatoie } from '../../scorciatoie'

// La guida: per le funzioni che si usano di rado e si dimenticano. Un elenco di
// argomenti (come quello dei pazienti) con il campo per cercare: un clic su un
// titolo apre la finestra con la spiegazione. I testi sono in guida/contenuti.ts.

const testiDi = (e: ElementoGuida): string[] =>
  typeof e === 'string' ? [e] : 'passi' in e ? e.passi : e.punti

// Le parole cercate colorate dentro un pezzo di testo.
function Colorato({ testo, parole }: { testo: string; parole: string[] }): React.JSX.Element {
  return (
    <>
      {evidenzia(testo, parole).map(([t, trovato], k) =>
        trovato ? <mark key={k}>{t}</mark> : <Fragment key={k}>{t}</Fragment>
      )}
    </>
  )
}

// Un testo con il grassetto (**cosi'**), le sequenze di clic ([[A > B]], tasti
// uniti da frecce) e le parole cercate colorate. Vedi guida/modello.ts.
function Testo({ testo, parole }: { testo: string; parole: string[] }): React.JSX.Element {
  // diviso sulle sequenze: i pezzi pari sono testo, i dispari sono sequenze
  return (
    <>
      {testo.split(/\[\[(.+?)\]\]/).map((pezzo, n) =>
        n % 2 === 1 ? (
          <span key={n} className="guida-percorso">
            {vociPercorso(pezzo).map((voce, i) => (
              <Fragment key={i}>
                {i > 0 && (
                  <span className="guida-freccia" aria-hidden="true">
                    ›
                  </span>
                )}
                <span className="guida-tasto">
                  <Colorato testo={voce} parole={parole} />
                </span>
              </Fragment>
            ))}
          </span>
        ) : (
          <Fragment key={n}>
            {pezzo.split('**').map((parte, i) =>
              i % 2 === 1 ? (
                <b key={i}>
                  <Colorato testo={parte} parole={parole} />
                </b>
              ) : (
                <Colorato key={i} testo={parte} parole={parole} />
              )
            )}
          </Fragment>
        )
      )}
    </>
  )
}

function Elemento({
  e,
  parole
}: {
  e: ElementoGuida
  parole: string[]
}): React.JSX.Element {
  if (typeof e === 'string') {
    return (
      <p>
        <Testo testo={e} parole={parole} />
      </p>
    )
  }
  const voci = 'passi' in e ? e.passi : e.punti
  const Lista = 'passi' in e ? 'ol' : 'ul'
  return (
    <Lista className={'passi' in e ? 'guida-passi' : undefined}>
      {voci.map((v, i) => (
        <li key={i}>
          <Testo testo={v} parole={parole} />
        </li>
      ))}
    </Lista>
  )
}

export function SchedaGuida(): React.JSX.Element {
  const [ricerca, setRicerca] = useState('')
  const [apertoId, setApertoId] = useState<string | null>(null)
  // la domanda da aprire quando si arriva da un compito della home
  const [bloccoScelto, setBloccoScelto] = useState<string | null>(null)
  const apri = (id: string, blocco: string | null = null): void => {
    setApertoId(id)
    setBloccoScelto(blocco)
    window.scrollTo?.(0, 0)
  }
  const chiudi = (): void => {
    setApertoId(null)
    setBloccoScelto(null)
  }

  const trovati = useMemo(() => cercaArgomenti(ARGOMENTI, ricerca), [ricerca])
  const parole = useMemo(() => paroleCercate(ricerca), [ricerca])
  const aperto: ArgomentoGuida | undefined = ARGOMENTI.find((a) => a.id === apertoId)

  // si legge una domanda per volta: aperta la prima, o quelle che contengono
  // le parole cercate
  const daAprire = useMemo(
    () =>
      bloccoScelto != null && parole.length === 0
        ? [bloccoScelto]
        : (aperto?.blocchi ?? [])
        .filter((b) =>
          [b.titolo, ...b.elementi.flatMap(testiDi)].some((t) =>
            evidenzia(t, parole).some(([, trovato]) => trovato)
          )
        )
        .map((b) => b.titolo),
    [aperto, parole, bloccoScelto]
  )

  useScorciatoie([{ tasto: 'Escape', azione: chiudi, attiva: aperto != null }])

  const compito = (c: CompitoGuida, guaio = false): React.JSX.Element => (
    <button
      key={c.titolo}
      className={guaio ? 'guida-guaio' : 'guida-compito'}
      onClick={() => apri(c.argomento, c.blocco)}
    >
      <span className="guida-icona" aria-hidden="true">
        {c.icona}
      </span>
      <span>
        <b>{c.titolo}</b>
        {c.breve && <small>{c.breve}</small>}
      </span>
    </button>
  )

  if (aperto) {
    return (
      <section className="card guida">
        <button className="guida-indietro" onClick={chiudi}>
          ‹ Tutta la guida
        </button>
        <div className="guida-testo guida-pagina">
          <h2>{aperto.titolo}</h2>
          <p className="guida-perche">{aperto.breve}</p>
          {aperto.blocchi.map((b, n) => (
            <details
              key={`${aperto.id} ${b.titolo}`}
              className="guida-blocco"
              open={daAprire.length > 0 ? daAprire.includes(b.titolo) : n === 0}
            >
              <summary>
                <span>
                  <Testo testo={b.titolo} parole={parole} />
                </span>
              </summary>
              <div className="guida-risposta">
                {b.elementi.map((e, i) => (
                  <Elemento key={i} e={e} parole={parole} />
                ))}
              </div>
            </details>
          ))}
        </div>
      </section>
    )
  }

  const inizio = ricerca.trim() === ''

  return (
    <section className="card guida">
      <div className="guida-ricerca">
        <Search size={15} />
        <input
          type="text"
          value={ricerca}
          placeholder="Cerca nella guida…"
          aria-label="Cerca nella guida"
          onChange={(e) => setRicerca(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && ricerca !== '') {
              e.stopPropagation()
              setRicerca('')
            }
          }}
        />
        {ricerca !== '' && (
          <button className="guida-svuota" title="Cancella la ricerca" onClick={() => setRicerca('')}>
            <X size={14} />
          </button>
        )}
      </div>
      {inizio && (
        <>
          <h3 className="guida-gruppo">Cosa vuoi fare?</h3>
          <div className="guida-compiti">{COSA_VUOI_FARE.map((c) => compito(c))}</div>
          <h3 className="guida-gruppo">Se qualcosa non va</h3>
          <div className="guida-guai">{SE_QUALCOSA_NON_VA.map((c) => compito(c, true))}</div>
          <h3 className="guida-gruppo">Tutti gli argomenti</h3>
        </>
      )}
      <p className="guida-legenda">
        <Testo testo="Clicca un argomento per leggerlo. Dove vedi [[A > B > C]] clicca in questo ordine." parole={[]} />
      </p>

      {trovati.length === 0 ? (
        <p className="guida-nessuno">Nessun argomento parla di «{ricerca.trim()}».</p>
      ) : (
        <nav className="guida-righe" aria-label="Argomenti della guida">
          {trovati.map((a) => (
            <button key={a.id} className="guida-riga" onClick={() => apri(a.id)}>
              <span className="guida-riga-titolo">{a.titolo}</span>
              <span className="guida-riga-breve">{a.breve}</span>
              <ChevronRight size={18} className="guida-riga-freccia" aria-hidden="true" />
            </button>
          ))}
        </nav>
      )}

    </section>
  )
}
