import { useEffect, useState } from 'react'
import type { Profilo } from '../../../../shared/types'
import IndicatoreSalvataggio from '../../components/IndicatoreSalvataggio'
import { useSalvataggio } from '../../salvataggio'
import { Eye, IdCard } from 'lucide-react'
import { toast, toastErrore } from '../../components/Toast'
import { errMsg } from '../../lib'
import { daPrecarico, ricorda } from '../../precarico'
import { CardImp } from './Riga'

// Chi firma i fogli stampati: si compila una volta, e da quel momento ogni
// documento esce con il tuo nome invece che anonimo.
const CAMPI_PROFILO: {
  chiave: Exclude<keyof Profilo, 'iscrizione_in_scheda'>
  etichetta: string
  esempio: string
}[] = [
  { chiave: 'nome', etichetta: 'Nome e cognome', esempio: 'es. Dott. Mario Rossi' },
  { chiave: 'qualifica', etichetta: 'Qualifica', esempio: 'es. Fisioterapista' },
  { chiave: 'studio', etichetta: 'Studio', esempio: 'es. Studio di Riabilitazione Sportiva' },
  { chiave: 'indirizzo', etichetta: 'Indirizzo', esempio: 'es. via Roma 3, Bari' },
  { chiave: 'codice_fiscale', etichetta: 'Codice fiscale', esempio: 'es. RSSMRA80A01A662X' },
  { chiave: 'partita_iva', etichetta: 'Partita IVA', esempio: 'es. 01234567890' },
  {
    chiave: 'numero_iscrizione',
    etichetta: "Numero di iscrizione all'OFI di Siena",
    esempio: 'es. 1234'
  },
  { chiave: 'telefono', etichetta: 'Telefono', esempio: 'es. 333 1234567' },
  { chiave: 'email', etichetta: 'Email', esempio: 'es. studio@esempio.it' }
]

// I campi in tre gruppi, invece di nove caselle tutte uguali.
const GRUPPI_PROFILO: { titolo: string; campi: (typeof CAMPI_PROFILO)[number]['chiave'][] }[] = [
  { titolo: 'Chi sei', campi: ['nome', 'qualifica', 'numero_iscrizione'] },
  { titolo: 'Studio e dati fiscali', campi: ['studio', 'indirizzo', 'codice_fiscale', 'partita_iva'] },
  { titolo: 'Contatti', campi: ['telefono', 'email'] }
]

const PROFILO_VUOTO: Profilo = {
  nome: null,
  qualifica: null,
  studio: null,
  indirizzo: null,
  codice_fiscale: null,
  partita_iva: null,
  numero_iscrizione: null,
  iscrizione_in_scheda: 1,
  telefono: null,
  email: null
}

export function SchedaProfilo(): React.JSX.Element {
  const [profilo, setProfilo] = useState<Profilo>(() => daPrecarico('profilo', PROFILO_VUOTO))
  const [salvato, setSalvato] = useState(true)
  // uscendo dalla scheda, o chiudendo il programma, si salva da solo
  const salvataggio = useSalvataggio(!salvato)

  useEffect(() => {
    void window.api.profilo
      .leggi()
      .then(ricorda<Profilo>('profilo'))
      .then((p) => setProfilo(p))
      .catch((e) => toastErrore(errMsg(e)))
  }, [])

  const cambia = (chiave: (typeof CAMPI_PROFILO)[number]['chiave'], valore: string): void => {
    setProfilo({ ...profilo, [chiave]: valore })
    setSalvato(false)
  }

  const salva = async (): Promise<boolean> => {
    try {
      await window.api.profilo.salva(profilo)
      ricorda<Profilo>('profilo')(profilo)
      setSalvato(true)
      toast('Profilo salvato.')
      return true
    } catch (e) {
      toastErrore(errMsg(e))
      return false
    }
  }
  salvataggio.funzione.current = salva

  // L'anteprima vera si apre in una finestra: usa i dati scritti qui, anche se
  // non ancora salvati.
  const anteprima = (): void => {
    void window.api.profilo.anteprima(profilo).catch((e) => toastErrore(errMsg(e)))
  }

  return (
    <div className="imp-profilo">
      <div className="imp-colonna">
        <p className="imp-intro">
          Compaiono in cima a cartella, report e certificato. Sulla scheda per il paziente restano
          solo nome e qualifica. Lascia vuoto quello che non serve.
        </p>
        {GRUPPI_PROFILO.map((g) => (
          <CardImp key={g.titolo} titolo={g.titolo}>
            <div className="imp-campi">
              {g.campi.map((chiave) => {
                const c = CAMPI_PROFILO.find((x) => x.chiave === chiave)!
                return (
                  <label key={c.chiave} className="field">
                    {c.etichetta}
                    <input
                      type="text"
                      placeholder={c.esempio}
                      value={profilo[c.chiave] ?? ''}
                      onChange={(e) => cambia(c.chiave, e.target.value)}
                    />
                  </label>
                )
              })}
              {/* L'iscrizione all'Ordine si scrive in cima ai fogli solo se lo
                  si decide qui. Sul certificato di presenza compare sempre. */}
              {g.titolo === 'Chi sei' && (
                <label className="checkbox-inline imp-campo-largo">
                  <input
                    type="checkbox"
                    checked={profilo.iscrizione_in_scheda !== 0}
                    onChange={(e) => {
                      setProfilo({ ...profilo, iscrizione_in_scheda: e.target.checked ? 1 : 0 })
                      setSalvato(false)
                    }}
                  />
                  Scrivi l&apos;iscrizione all&apos;OFI di Siena in cima ai fogli
                </label>
              )}
              {g.titolo === 'Chi sei' && (
                <p className="hint imp-campo-largo" style={{ margin: '-6px 0 0 28px' }}>
                  Sul certificato di presenza compare sempre.
                </p>
              )}
            </div>
          </CardImp>
        ))}

        <div className="modal-actions">
          <IndicatoreSalvataggio stato={salvataggio.stato} errore={salvataggio.errore} />
          <button onClick={anteprima} title="Apre l'intestazione come uscirà sui fogli, a grandezza naturale">
            <Eye size={16} /> Anteprima
          </button>
          <button
            className="primary"
            disabled={salvato || salvataggio.stato === 'salvo'}
            onClick={() => void salvataggio.salva()}
          >
            <IdCard size={16} /> Salva il profilo
          </button>
        </div>
      </div>
    </div>
  )
}
