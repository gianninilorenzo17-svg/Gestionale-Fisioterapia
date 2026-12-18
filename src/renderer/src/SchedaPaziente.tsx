import { useCallback, useEffect, useState } from 'react'
import { RotateCw } from 'lucide-react'
import type { SchedaPaziente as Dati } from '../../shared/types'
import { errMsg, formatData } from './lib'
import { intensitaTesto, recuperoTesto } from '../../shared/dosaggio'
import { caselleDose, fraseDose, gambeTesto } from '../../shared/scheda-riga'
import BarraFinestra from './components/BarraFinestra'

// Quello che vede il paziente mentre si allena: solo il suo programma. Ne
// stanno aperte piu' d'una insieme, una per paziente.
//
// Una carta per esercizio dentro a una sezione colorata: si legge in piedi,
// spesso da un metro di distanza, quindi il nome a sinistra e la dose in grande
// a destra, sempre nello stesso posto; carico e recupero, piccoli, sotto la dose.
type Esercizio = Dati['sezioni'][number]['esercizi'][number]

// Il nome con le gambe (mono/bipodalico) e la variante accanto, sulla stessa riga.
function TitoloEsercizio({ e }: { e: Esercizio }): React.JSX.Element {
  const gambe = gambeTesto(e)
  return (
    <div className="titolo-es">
      <span className="nome" title={e.nome}>
        {e.nome}
      </span>
      {gambe && (
        <span className="gambe-es" title={gambe.pieno}>
          <span className="pieno">{gambe.pieno}</span>
          <span className="ab">{gambe.corto}</span>
        </span>
      )}
      {e.variante && (
        <span className="variante-es" title={e.variante}>
          {e.variante}
        </span>
      )}
    </div>
  )
}

// Lo stile «tabella»: l'intestazione una volta sola per sezione, poi solo numeri
// incolonnati. Un dato che manca e' un trattino.
function TabellaSezione({ esercizi }: { esercizi: Esercizio[] }): React.JSX.Element {
  return (
    <div className="tab-carta">
      <table className="tab-scheda">
        <thead>
          <tr>
            <th>Esercizio</th>
            <th>Serie</th>
            <th>Rip.</th>
            <th>Carico</th>
            <th>Rec.</th>
          </tr>
        </thead>
        <tbody>
          {esercizi.map((e, j) => {
            const c = caselleDose(e)
            return (
              <tr key={j}>
                <td>
                  <TitoloEsercizio e={e} />
                  {e.nota && <span className="nota-es">{e.nota}</span>}
                </td>
                {[c.serie, c.rip, c.carico, c.recupero].map((v, k) =>
                  v ? <td key={k}>{v}</td> : <td key={k} className="vuoto">–</td>
                )}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export default function SchedaPaziente({ sedutaId }: { sedutaId: number }): React.JSX.Element {
  const [dati, setDati] = useState<Dati | null>(null)
  const [errore, setErrore] = useState('')

  // Se durante la seduta cambi il programma, il paziente lo rivede premendo
  // "Aggiorna": la finestra non si accorge da sola delle modifiche.
  const carica = useCallback((): void => {
    window.api.scheda
      .dati(sedutaId)
      .then(setDati)
      .catch((e) => setErrore(errMsg(e)))
  }, [sedutaId])

  useEffect(carica, [carica])

  // La finestra e' nata nascosta: si mostra quando il programma e' disegnato
  // (il fotogramma dopo), cosi' compare gia' piena.
  const disegnata = dati != null || errore !== ''
  useEffect(() => {
    if (!disegnata) return
    const f = requestAnimationFrame(() => void window.api.finestra.pronta().catch(() => undefined))
    return () => cancelAnimationFrame(f)
  }, [disegnata])

  // La barra in cima alla finestra: il titolo, e la presa per spostarla.
  const barra = <BarraFinestra titolo={dati ? `Scheda — ${dati.paziente}` : 'Scheda'} />

  if (errore)
    return (
      <div className="finestra-scheda">
        {barra}
        <p className="auth-error">{errore}</p>
      </div>
    )
  if (!dati)
    return (
      <div className="finestra-scheda">
        {barra}
        <p className="hint caricamento-ritardato">Caricamento…</p>
      </div>
    )

  return (
    <div className="finestra-scheda">
    {barra}
    <div className="scheda-paziente">
      <header>
        <div>
          <h1>{dati.paziente}</h1>
          {/* La fase si legge nella scheda del paziente, non qui: qui e' il
              programma da fare, e la fase non gli serve. */}
          <p>{formatData(dati.data)}</p>
        </div>
        <button className="aggiorna-scheda" title="Aggiorna: ricarica il programma" aria-label="Aggiorna" onClick={carica}>
          <RotateCw size={18} />
        </button>
      </header>

      {dati.sezioni.length === 0 ? (
        <p className="hint">Questa seduta non ha ancora esercizi.</p>
      ) : (
        dati.sezioni.map((sez, i) => (
          <section key={i} className={`sezione-programma colore-${sez.colore}`}>
            <h2>{sez.nome}</h2>
            {/* Una carta per esercizio, tutta su una riga: il nome con le gambe (mono/
                bipodalico) e la variante accanto, la dose come frase, e carico e
                recupero in due etichette a contorno. Sotto al nome c'e' solo la
                nota, quando c'e'. Dove un dato manca non si scrive niente. */}
            {dati.stile === 'tabella' ? (
              <TabellaSezione esercizi={sez.esercizi} />
            ) : (
              sez.esercizi.map((e, j) => {
              const frase = fraseDose(e)
              const carico = intensitaTesto(e)
              const recupero = recuperoTesto(e)
              const caselle = dati.stile === 'caselle' ? caselleDose(e) : null
              return (
                <div className="esercizio-scheda" key={j}>
                  <div className="testa-es">
                    <TitoloEsercizio e={e} />
                    {e.nota && <span className="nota-es">{e.nota}</span>}
                  </div>
                  {caselle ? (
                    <div className="caselle-scheda">
                      {(
                        [
                          ['Serie', caselle.serie],
                          ['Rip.', caselle.rip],
                          ['Carico', caselle.carico],
                          ['Recupero', caselle.recupero]
                        ] as const
                      ).map(([et, v]) => (
                        <div key={et} className={`casella${v ? '' : ' vuota'}`}>
                          <small>{et}</small>
                          <b>{v ?? '–'}</b>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <>
                      {frase && (
                        <div className="frase-scheda">
                          <span className="lunga">
                            {frase.lunga.map((p, k) => (p.forte ? <b key={k}>{p.testo}</b> : p.testo))}
                          </span>
                          <span className="corta">
                            <b>{frase.corta}</b>
                          </span>
                        </div>
                      )}
                      {(carico || recupero) && (
                        <div className="bolle-scheda">
                          {carico && (
                            <span className="bolla carico">
                              <small>carico</small>
                              <b>{carico}</b>
                            </span>
                          )}
                          {recupero && (
                            <span className="bolla recupero">
                              <small>recupero</small>
                              <b>{recupero}</b>
                            </span>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )
            })
            )}
          </section>
        ))
      )}

      {dati.note && (
        <section className="note-scheda">
          <strong>Note della seduta:</strong>
          <p className="nota-seduta">{dati.note}</p>
        </section>
      )}
    </div>
    </div>
  )
}
