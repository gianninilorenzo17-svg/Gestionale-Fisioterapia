import { memo } from 'react'
import { CornerDownLeft, ImageIcon, Video, X } from 'lucide-react'
import type { Massimale, UltimaVolta, VarianteEsercizio } from '../../../../shared/types'
import {
  infoVoce,
  voceRiga,
  VOCI,
  type Conta,
  type Gambe,
  type ObiettivoSezione,
  type TipoEsercizio
} from '../../../../shared/dose'
import { coloreDose, MenuDose, nomeObiettivo } from '../dose/comune'
import type { PropsContenitore, PropsPresa } from '../../riordino'
import { testoMassimale } from '../../../../shared/massimali'
import { errMsg, formatData } from '../../lib'
import { toast, toastErrore } from '../Toast'
import Tendina from '../Tendina'
import { stessaDoseDellUltima, testoUltima, type AzioneSezioni, type CampoRiga, type RigaBuilder } from './modello'

interface Props {
  riga: RigaBuilder
  sez: number
  indice: number
  // quali caselle in piu' mostrare (vedi mostraCluster e mostraRir)
  cluster: boolean
  rir: boolean
  // le varianti che l'esercizio ha in libreria (quasi sempre nessuna)
  varianti: VarianteEsercizio[]
  // 'scelta' = si puo' segnare monopodalico (null per un esercizio al volo)
  gambe: Gambe | null
  // per la dose: il tipo in libreria e l'obiettivo della sezione. dose = false
  // al campo, dove non si conta niente
  tipoLibreria: TipoEsercizio | null
  obiettivo: ObiettivoSezione | null
  dose: boolean
  // cosa aveva fatto l'ultima volta, se c'e' da mostrarlo
  ultima: UltimaVolta | undefined
  // i massimali segnati per questo esercizio, se ce ne sono
  massimali: Massimale[] | undefined
  dnd: PropsContenitore
  presa: PropsPresa
  invia: (a: AzioneSezioni) => void
  onRicopiata: (chiave: string) => void
  onImmagine: (esercizio: { id: number; nome: string; variante?: string | null }) => void
}

// Un esercizio della seduta: nome, i numeri di oggi, e l'ultima volta.
//
// Si ridisegna solo quando cambia lui: prima ogni lettera scritta in una
// casella ridisegnava tutte le righe di tutte le sezioni. Le funzioni del
// trascinamento cambiano a ogni disegno della seduta ma leggono solo
// riferimenti e mandano azioni, quindi una riga ferma puo' tenere le sue; dal
// trascinamento contano solo `draggable` e la classe, che si confrontano.
function RigaSeduta({
  riga: r,
  sez,
  indice,
  cluster,
  rir,
  varianti,
  gambe,
  tipoLibreria,
  obiettivo,
  dose,
  ultima,
  massimali,
  dnd,
  presa,
  invia,
  onRicopiata,
  onImmagine
}: Props): React.JSX.Element {
  const mono = r.monopodalico === 1
  // La barretta a sinistra: il colore e' la voce in cui finisce la riga, e il
  // clic apre le eccezioni. Un esercizio al volo non ha un tipo: parte da "Non
  // conta", e in cosa conta si sceglie anche dal menu accanto al nome.
  const conBarra = dose
  const alVolo = r.esercizio_id == null
  const tipo = r.tipo ?? tipoLibreria
  const voce = voceRiga({ tipo, conta: r.conta, obiettivo })
  const nomeVoce = (v: typeof voce): string =>
    v == null ? 'Non conta' : v === 'senza' ? 'Senza obiettivo' : infoVoce(v).nome
  const normale = voceRiga({ tipo, conta: null, obiettivo })
  const cambia = (campo: CampoRiga) => (e: { target: { value: string } }) =>
    invia({ tipo: 'valore', sez, riga: indice, campo, valore: e.target.value })

  return (
    <li
      {...dnd}
      {...presa}
      className={['riga-esercizio', conBarra ? 'con-barra' : '', dnd.className].filter(Boolean).join(' ')}
    >
      {conBarra && (
        <MenuDose
          titolo={`${r.nome}: ${tipo == null && !r.conta ? (alVolo ? 'non conta' : 'tipo da sistemare in libreria, non conta') : `conta come ${nomeVoce(voce)}`}. Clic per cambiare.`}
          className={`barra-dose ${coloreDose(voce)}${r.conta && !alVolo ? ' eccezione' : ''}`}
          valore={r.conta ?? ''}
          voci={[
            ...(alVolo
              ? [{ valore: '', etichetta: 'Non conta' }]
              : [
                  { valore: '', etichetta: `Come nella sezione (${nomeVoce(normale)})` },
                  { valore: 'non_conta', etichetta: 'Non conta', separa: true }
                ]),
            ...VOCI.map((v, i) => ({ valore: v.voce, etichetta: v.nome, separa: i === 0 }))
          ]}
          onScegli={(v) =>
            invia({ tipo: 'conta', sez, riga: indice, conta: v === '' ? null : (v as Conta) })
          }
        >
          <span aria-hidden="true" />
        </MenuDose>
      )}
      <div className="riga-principale">
      <div className="riga-testata">
        <span className="item-nome item-nome-corto">
          <span className="item-nome-testo" title={r.nome}>
            {r.nome}
          </span>
          {r.link && (
            <button
              className="icona-esercizio"
              title="Apri video"
              onClick={() => window.api.apriLink(r.link!).catch((err) => toastErrore(errMsg(err)))}
            >
              <Video size={16} />
            </button>
          )}
          {/* Il pulsante compare solo con ha_immagine === 1, cosa vera solo per
              un esercizio di libreria: qui esercizio_id c'e' sempre. */}
          {/* La foto della variante scelta vale anche dove l'esercizio non ne ha. */}
          {(r.ha_immagine === 1 || varianti.some((v) => v.nome === r.variante && v.ha_immagine === 1)) && (
            <button
              className="icona-esercizio"
              title="Vedi immagine"
              onClick={() => onImmagine({ id: r.esercizio_id!, nome: r.nome, variante: r.variante })}
            >
              <ImageIcon size={16} />
            </button>
          )}
        </span>
        {alVolo && dose && (
          <Tendina
            className={`select-variante select-conta${r.conta ? ' con-variante' : ''}`}
            title={`In cosa conta ${r.nome}`}
            value={r.conta ?? ''}
            onChange={(e) =>
              invia({
                tipo: 'conta',
                sez,
                riga: indice,
                conta: e.target.value === '' ? null : (e.target.value as Conta)
              })
            }
          >
            <option value="">Non conta</option>
            {VOCI.map((v) => (
              <option key={v.voce} value={v.voce}>
                {v.breve}
              </option>
            ))}
          </Tendina>
        )}
        {/* Solo sugli esercizi che in libreria si fanno "a scelta" a una o due
            gambe (o su una riga gia' segnata): il testo e' la modalita' in
            corso, "Bipodalico" (grigio) o "Monopodalico" (acceso); il clic passa
            all'altra. Sulla scheda si scrive solo "monopodalico". */}
        {(gambe === 'scelta' || mono) && (
          <button
            className={`btn-monopodalico${mono ? ' acceso' : ''}`}
            aria-pressed={mono}
            title={mono ? 'Monopodalico: clic per passare a bipodalico' : 'Bipodalico: clic per passare a monopodalico'}
            onClick={() => invia({ tipo: 'monopodalico', sez, riga: indice, valore: !mono })}
          >
            {mono ? 'Monopodalico' : 'Bipodalico'}
          </button>
        )}
        {/* Il menu compare solo sugli esercizi che hanno delle varianti (o su una
            riga che ne ha gia' una, anche se poi e' stata tolta dalla libreria):
            per tutti gli altri la riga e' quella di sempre. Sceglie "normale"
            e non si scrive niente sulla scheda. */}
        {(varianti.length > 0 || r.variante) && (
          <Tendina
            className={`select-variante${r.variante ? ' con-variante' : ''}`}
            title={`Variante di ${r.nome}`}
            value={r.variante ?? ''}
            onChange={cambia('variante')}
          >
            <option value="">normale</option>
            {varianti.map((v) => (
              <option key={v.id} value={v.nome}>
                {v.nome}
              </option>
            ))}
            {r.variante && !varianti.some((v) => v.nome === r.variante) && (
              <option value={r.variante}>{r.variante}</option>
            )}
          </Tendina>
        )}
      </div>
      {/* La dose accanto al nome, ogni casella con la sua etichetta sopra: si
          legge cosa e' cosa anche a riga piena. La nota sta su una riga sua,
          larga quanto tutta la riga (in fondo). */}
      <div className={`riga-params${cluster ? ' con-cluster' : ''}`}>
        <label className="campo-dose" title="Serie">
          <span>Serie</span>
          <input value={r.serie ?? ''} title={r.serie || undefined} onChange={cambia('serie')} />
        </label>
        {cluster && (
          <label className="campo-dose" title="Cluster per serie">
            <span>Cluster</span>
            <input value={r.cluster ?? ''} title={r.cluster || undefined} onChange={cambia('cluster')} />
          </label>
        )}
        <label className="campo-dose campo-medio" title={cluster ? 'Ripetizioni per cluster' : 'Ripetizioni'}>
          <span>Rip.</span>
          <input value={r.ripetizioni ?? ''} title={r.ripetizioni || undefined} onChange={cambia('ripetizioni')} />
        </label>
        {rir && (
          <label className="campo-dose" title="Ripetizioni di riserva">
            <span>RIR</span>
            <input value={r.rir ?? ''} title={r.rir || undefined} onChange={cambia('rir')} />
          </label>
        )}
        <label className="campo-dose campo-largo" title="Carico">
          <span>Carico</span>
          <input value={r.carico ?? ''} title={r.carico || undefined} onChange={cambia('carico')} />
        </label>
        {cluster && (
          <label className="campo-dose campo-medio" title="Recupero tra i cluster">
            <span>Rec. cl.</span>
            <input value={r.recupero_cluster ?? ''} title={r.recupero_cluster || undefined} onChange={cambia('recupero_cluster')} />
          </label>
        )}
        <label className="campo-dose campo-medio" title={cluster ? 'Recupero tra le serie' : 'Recupero'}>
          <span>Rec.</span>
          <input value={r.recupero ?? ''} title={r.recupero || undefined} onChange={cambia('recupero')} />
        </label>
      </div>
      <input
        className="riga-nota"
        title={r.nota || 'Nota'}
        aria-label={`Nota su ${r.nome}`}
        placeholder="Nota…"
        value={r.nota ?? ''}
        onChange={cambia('nota')}
      />
      {/* Il pulsante che toglie la riga sta in fondo alla riga del nome, sempre
          nello stesso posto: messo dopo la riga dell'ultima volta finiva a
          capo, in basso a sinistra. */}
      <button
        title="Rimuovi"
        className="danger btn-togli"
        onClick={() => {
          invia({ tipo: 'togliRiga', sez, riga: indice })
          toast(`${r.nome} tolto dalla seduta. Ctrl+Z per rimetterlo.`)
        }}
      >
        <X size={16} />
      </button>
      </div>
      {/* L'eccezione si legge sotto la riga; il caso normale non si scrive mai. */}
      {conBarra && !alVolo && r.conta && (
        <div className="ultima-volta eccezione-dose">
          <span>
            Qui conta come <b>{r.conta === 'non_conta' ? 'niente' : infoVoce(r.conta).nome.toLowerCase()}</b>
          </span>
          <span className="ultima-quando">
            (nella sezione: {normale === 'senza' ? nomeObiettivo(null).toLowerCase() : nomeVoce(normale).toLowerCase()})
          </span>
          <button className="btn-piccolo" onClick={() => invia({ tipo: 'conta', sez, riga: indice, conta: null })}>
            Ripristina
          </button>
        </div>
      )}
      {/* Cosa aveva fatto l'ultima volta con questo esercizio. Sta sotto ai
          numeri di oggi, dove serve: la progressione si decide guardando il
          dato, non a memoria. Il pulsante li rimette in riga tutti insieme,
          poi si ritocca — e da quel momento la riga sparisce, perche' quei
          numeri sono gia' li' sopra. Un esercizio "al volo" non ha uno storico. */}
      {ultima && !stessaDoseDellUltima(r, ultima) && (
        <div className="ultima-volta">
          <span className="ultima-quando">L&apos;ultima volta, {formatData(ultima.data)}:</span>
          <span className="ultima-dose">{testoUltima(r, ultima)}</span>
          <button
            className="btn-piccolo"
            title="Rimetti questi numeri nella riga"
            onClick={() => {
              invia({ tipo: 'ricopia', sez, riga: indice, ultima })
              onRicopiata(`${sez}:${r.esercizio_id}`)
            }}
          >
            <CornerDownLeft size={14} /> Ricopia
          </button>
        </div>
      )}
      {/* Il massimale, solo se e' segnato: "80%" si legge come peso senza
          uscire dalla seduta. Per gli esercizi a una gamba, un lato per riga. */}
      {massimali && massimali.length > 0 && (
        <div className="ultima-volta massimale-seduta">
          {massimali.map((m) => (
            <span key={m.id}>
              <span className="ultima-quando">massimale </span>
              <span className="ultima-dose">{testoMassimale(m)}</span>
            </span>
          ))}
        </div>
      )}
    </li>
  )
}

const uguali = (a: Props, b: Props): boolean =>
  a.riga === b.riga &&
  a.sez === b.sez &&
  a.indice === b.indice &&
  a.cluster === b.cluster &&
  a.rir === b.rir &&
  a.varianti === b.varianti &&
  a.gambe === b.gambe &&
  a.tipoLibreria === b.tipoLibreria &&
  a.obiettivo === b.obiettivo &&
  a.dose === b.dose &&
  a.ultima === b.ultima &&
  a.massimali === b.massimali &&
  a.dnd.draggable === b.dnd.draggable &&
  a.dnd.className === b.dnd.className &&
  a.invia === b.invia &&
  a.onRicopiata === b.onRicopiata &&
  a.onImmagine === b.onImmagine

export default memo(RigaSeduta, uguali)
