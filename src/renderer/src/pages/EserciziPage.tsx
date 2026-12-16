import { useEffect, useRef, useState } from 'react'
import {
  Archive,
  ArchiveRestore,
  ArrowDownAZ,
  ArrowDownWideNarrow,
  ChevronDown,
  ChevronUp,
  ImageIcon,
  ImageOff,
  ImagePlus,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Trash2,
  Video
} from 'lucide-react'
import type { Categoria, EsercizioConCategoria, EsercizioInput, VarianteInput, FotoDaSistemare as FotoDaRitagliare } from '../../../shared/types'
import { toastErrore } from '../components/Toast'
import { chiedi } from '../components/Conferma'
import CategorieEsercizi from '../components/CategorieEsercizi'
import ProgressioniLibreria from '../components/ProgressioniLibreria'
import SezioniLibreria from '../components/SezioniLibreria'
import DosiLibreria from '../components/DosiLibreria'
import { PillTipo } from '../components/dose/comune'
import SceltaConRicerca from '../components/SceltaConRicerca'
import MiniaturaEsercizio, { dimenticaMiniature } from '../components/MiniaturaEsercizio'
import ImmagineEsercizio from '../components/ImmagineEsercizio'
import RitaglioImmagine from '../components/RitaglioImmagine'
import Modale from '../components/Modale'
import FotoDaSistemare from '../components/FotoDaSistemare'
import MenuAltro from '../components/MenuAltro'
import { errMsg } from '../lib'
import { daPrecarico, preparaLibreria, ricorda, type VistaLibreria } from '../precarico'
import type { Dosaggio } from '../../../shared/dosaggio'
import Tendina from '../components/Tendina'
import { TIPI_ESERCIZIO, type Gambe, type TipoEsercizio } from '../../../shared/dose'
import {
  aCluster,
  caricoTesto,
  recuperoEsteso,
  recuperoTesto,
  ripetizioniTesto,
  volumeTesto
} from '../../../shared/dosaggio'
import { elencoSport } from '../../../shared/varianti'

interface FormState {
  id: number | null
  nome: string
  nome_alternativo: string
  sport: string
  categoria_id: number | ''
  serie_default: string
  cluster_default: string
  ripetizioni_default: string
  rir_default: string
  carico_default: string
  unita_carico: string
  recupero_cluster_default: string
  recupero_default: string
  nota_tecnica: string
  link: string
  // A una gamba: mai, a scelta in seduta (il segno monopodalico), sempre.
  gambe: Gambe
  // Come si conta nella dose; '' = ancora da scegliere.
  tipo: TipoEsercizio | ''
  // null = nessuna immagine. `immagineCambiata` evita di riscrivere il campo
  // (pesante) quando si salva un esercizio senza aver toccato l'immagine.
  immagine: string | null
  immagineCambiata: boolean
  // Dalla piu' facile alla piu' difficile. Quasi sempre vuote.
  varianti: (VarianteInput & { immagineCambiata?: boolean })[]
}

const FORM_VUOTO: FormState = {
  id: null,
  nome: '',
  nome_alternativo: '',
  sport: '',
  categoria_id: '',
  serie_default: '',
  cluster_default: '',
  ripetizioni_default: '',
  rir_default: '',
  carico_default: '',
  unita_carico: '',
  recupero_cluster_default: '',
  recupero_default: '',
  nota_tecnica: '',
  link: '',
  gambe: 'due',
  tipo: '',
  immagine: null,
  immagineCambiata: false,
  varianti: []
}

function spostaVariante(varianti: FormState['varianti'], da: number, a: number): FormState['varianti'] {
  const copia = [...varianti]
  const [spostata] = copia.splice(da, 1)
  copia.splice(a, 0, spostata)
  return copia
}

// URL vuoto -> null; senza schema -> prefissa https://
function normalizzaLink(valore: string): string | null {
  const v = valore.trim()
  if (!v) return null
  return /^https?:\/\//i.test(v) ? v : `https://${v}`
}

export default function EserciziPage(): React.JSX.Element {
  const [esercizi, setEsercizi] = useState<EsercizioConCategoria[]>(() => daPrecarico('esercizi', []))
  const [categorie, setCategorie] = useState<Categoria[]>(() => daPrecarico('categorie', []))
  const [mostraArchiviati, setMostraArchiviati] = useState(false)
  const [ordine, setOrdine] = useState<'alfabetico' | 'usati'>('alfabetico')
  const [ricerca, setRicerca] = useState('')
  // Sale a ogni pressione della linguetta «Esercizi»: la libreria torna alle schede.
  const [giroCategorie, setGiroCategorie] = useState(0)
  // Le linguette della libreria: gli esercizi (che si aprono dalle schede delle
  // loro categorie), le progressioni, le sezioni della seduta e le dosi.
  const [vista, setVista] = useState<VistaLibreria>('esercizi')
  // La linguetta cambia a lettura fatta; fra due clic di fila vince l'ultimo.
  const richiestaVista = useRef(0)
  const apriVista = async (nuova: VistaLibreria): Promise<void> => {
    const mia = ++richiestaVista.current
    await preparaLibreria(nuova)
    if (mia === richiestaVista.current) setVista(nuova)
  }
  // Nelle caselle in cui si sceglie l'elenco e' a due livelli: prima le
  // categorie, e premendone una i suoi distretti, scritti col loro nome e basta.
  const vociCategorie = categorie
    .filter((c) => c.padre_id == null)
    .flatMap((c) => [
      c,
      ...categorie
        .filter((f) => f.padre_id === c.id)
        .map((f) => ({ ...f, padre: c.id, gruppo: c.nome }))
    ])
    // Rete di sicurezza: una categoria il cui padre non c'e' piu' resta
    // comunque scegliibile. Sparire da questo elenco vorrebbe dire non poterla
    // piu' usare, e nemmeno capire perche'.
    .concat(
      categorie.filter((c) => c.padre_id != null && !categorie.some((x) => x.id === c.padre_id))
    )

  // Elenco a righe o galleria con le foto: si ricorda la scelta.
  const [galleria, setGalleria] = useState(() => localStorage.getItem('libreriaGalleria') === '1')
  const [versioneFoto, setVersioneFoto] = useState(0)
  const cambiaGalleria = (v: boolean): void => {
    setGalleria(v)
    localStorage.setItem('libreriaGalleria', v ? '1' : '0')
  }

  const [form, setForm] = useState<FormState | null>(null)
  const [daSistemare, setDaSistemare] = useState<FotoDaRitagliare[]>([])
  const [immagineAperta, setImmagineAperta] = useState<EsercizioConCategoria | null>(null)
  // L'immagine (appena scelta da file, o gia' presente nell'esercizio) in
  // attesa di essere ritagliata: null quando la finestra di ritaglio e' chiusa.
  // `variante` e' la posizione della variante a cui va la foto; null = esercizio.
  const [inRitaglio, setInRitaglio] = useState<{ src: string; variante: number | null } | null>(null)

  const load = async (archiviati = mostraArchiviati): Promise<void> => {
    const lista = await window.api.esercizi.list(archiviati)
    setEsercizi(archiviati ? lista : ricorda<EsercizioConCategoria[]>('esercizi')(lista))
    setDaSistemare(await window.api.esercizi.fotoDaSistemare())
  }

  const loadCategorie = (): Promise<void> => window.api.categorie.list().then(ricorda('categorie')).then(setCategorie)

  useEffect(() => {
    void load()
    void loadCategorie()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // L'elenco si puo' leggere in due modi: in ordine alfabetico, per trovare un
  // esercizio che si sa gia' come si chiama, oppure dai piu' usati, che sono
  // quelli che si rimettono in quasi tutte le schede. A parita' di utilizzi
  // resta l'alfabetico, cosi' l'ordine non balla a ogni ricarica.
  const ordinati = (lista: EsercizioConCategoria[]): EsercizioConCategoria[] =>
    ordine === 'usati'
      ? [...lista].sort((a, b) => b.usi - a.usi || a.nome.localeCompare(b.nome))
      : lista

  const salva = async (): Promise<void> => {
    if (!form) return
    if (!form.nome.trim()) {
      toastErrore('Il nome è obbligatorio.')
      return
    }
    if (form.categoria_id === '') {
      toastErrore('Seleziona una categoria.')
      return
    }
    const data: EsercizioInput = {
      nome: form.nome,
      nome_alternativo: form.nome_alternativo.trim() || null,
      sport: elencoSport(form.sport).join(', ') || null,
      categoria_id: form.categoria_id,
      serie_default: form.serie_default.trim() || null,
      // Fuori da una categoria a cluster i due campi non si vedono nemmeno:
      // si salvano vuoti, cosi' spostando l'esercizio non si porta dietro
      // numeri che nessuno ha piu' modo di correggere.
      cluster_default: clusterNelForm ? form.cluster_default.trim() || null : null,
      ripetizioni_default: form.ripetizioni_default.trim() || null,
      // Come per il cluster: fuori da una categoria che usa il RIR il campo non
      // si vede, e si salva vuoto.
      rir_default: rirNelForm ? form.rir_default.trim() || null : null,
      carico_default: form.carico_default.trim() || null,
      unita_carico: form.unita_carico.trim() || null,
      recupero_cluster_default: clusterNelForm
        ? form.recupero_cluster_default.trim() || null
        : null,
      recupero_default: form.recupero_default.trim() || null,
      nota_tecnica: form.nota_tecnica.trim() || null,
      link: normalizzaLink(form.link),
      gambe: form.gambe,
      tipo: form.tipo || null,
      varianti: form.varianti.map(({ immagine, immagineCambiata, ...v }) =>
        immagineCambiata ? { ...v, immagine: immagine ?? null } : v
      )
    }
    try {
      const id =
        form.id == null
          ? await window.api.esercizi.create(data)
          : (await window.api.esercizi.update(form.id, data), form.id)
      if (form.immagineCambiata) {
        await window.api.esercizi.setImmagine(id, form.immagine)
        dimenticaMiniature()
        setVersioneFoto((n) => n + 1)
      }
      setForm(null)
      await load()
    } catch (e) {
      toastErrore(errMsg(e))
    }
  }

  // Cliccando fuori dalla finestra si salva, come nel resto della
  // configurazione: si butta via solo un esercizio nuovo ancora senza nome.
  // Usata sia dallo sfondo della finestra sia da quello del ritaglio foto,
  // che sta sopra e altrimenti intercetterebbe il clic da solo.
  const chiudiCliccandoFuori = (): void => {
    if (!form) return
    if (form.id == null && !form.nome.trim()) setForm(null)
    else void salva()
  }

  // Nome e dosaggio si salvano insieme: sono due domande sulla stessa cosa.
  // Il dosaggio di un esercizio della libreria, nella forma che sanno leggere
  // le funzioni condivise.
  const dosaggioDi = (e: EsercizioConCategoria): Dosaggio => ({
    serie: e.serie_default,
    cluster: e.cluster_default,
    ripetizioni: e.ripetizioni_default,
    rir: e.rir_default,
    recupero_cluster: e.recupero_cluster_default,
    recupero: e.recupero_default
  })

  // I campi del cluster compaiono nel form solo se li prevede la categoria
  // scelta in quel momento: cambiando categoria, compaiono o spariscono.
  const clusterNelForm =
    form != null && categorie.find((c) => c.id === form.categoria_id)?.dosaggio_cluster === 1

  const rirNelForm =
    form != null && categorie.find((c) => c.id === form.categoria_id)?.dosaggio_rir === 1

  // Come verra' scritto il dosaggio sulla scheda: finche' i campi sono vuoti si
  // mostra un esempio, cosi' si capisce cosa ci va senza doverlo spiegare.
  const anteprimaCluster =
    form == null
      ? ''
      : [
          volumeTesto({
            serie: form.serie_default,
            cluster: form.cluster_default,
            ripetizioni: form.ripetizioni_default
          }),
          recuperoEsteso({
            recupero_cluster: form.recupero_cluster_default,
            recupero: form.recupero_default
          })
        ]
          .filter(Boolean)
          .join(' · ') || `4 × (3 × 2) · rec. 15" tra i cluster, 2' tra le serie`

  // Gli sport gia' scritti su altri esercizi, da aggiungere con un clic: cosi'
  // non nascono due modi di scrivere lo stesso sport.
  const sportNelForm = elencoSport(form?.sport)
  const sportDaProporre = elencoSport(esercizi.map((e) => e.sport ?? '').join(','))
    .filter((s) => !sportNelForm.some((x) => x.toLowerCase() === s.toLowerCase()))
    .sort((a, b) => a.localeCompare(b, 'it'))

  // Apre il form di modifica caricando l'immagine, che l'elenco non trasporta.
  const apriModifica = async (e: EsercizioConCategoria): Promise<void> => {
    try {
      const immagine = e.ha_immagine ? await window.api.esercizi.immagine(e.id) : null
      const foto = e.varianti.some((v) => v.ha_immagine) ? await window.api.esercizi.immaginiVarianti(e.id) : []
      setForm({
        id: e.id,
        nome: e.nome,
        nome_alternativo: e.nome_alternativo ?? '',
        sport: e.sport ?? '',
        categoria_id: e.categoria_id,
        serie_default: e.serie_default ?? '',
        cluster_default: e.cluster_default ?? '',
        ripetizioni_default: e.ripetizioni_default ?? '',
        rir_default: e.rir_default ?? '',
        carico_default: e.carico_default ?? '',
        unita_carico: e.unita_carico ?? '',
        recupero_cluster_default: e.recupero_cluster_default ?? '',
        recupero_default: e.recupero_default ?? '',
        nota_tecnica: e.nota_tecnica ?? '',
        link: e.link ?? '',
        gambe: e.gambe,
        tipo: e.tipo ?? '',
        immagine,
        immagineCambiata: false,
        varianti: e.varianti.map((v) => ({
          id: v.id,
          nome: v.nome,
          immagine: foto.find((x) => x.id === v.id)?.immagine
        }))
      })
    } catch (err) {
      toastErrore(errMsg(err))
    }
  }

  // Scegliere il file apre subito il ritaglio: si salva nel form solo il
  // risultato gia' ritagliato, non la foto intera appena caricata.
  const scegliImmagine = async (variante: number | null = null): Promise<void> => {
    if (!form) return
    try {
      const dataUrl = await window.api.scegliImmagine()
      if (dataUrl) setInRitaglio({ src: dataUrl, variante })
    } catch (e) {
      toastErrore(errMsg(e))
    }
  }

  const fotoVariante = (indice: number, immagine: string | null): void =>
    setForm((f) =>
      f
        ? {
            ...f,
            varianti: f.varianti.map((v, j) => (j === indice ? { ...v, immagine, immagineCambiata: true } : v))
          }
        : f
    )

  const confermaRitaglio = (dataUrlRitagliata: string): void => {
    const variante = inRitaglio?.variante ?? null
    if (variante != null) fotoVariante(variante, dataUrlRitagliata)
    else setForm((f) => (f ? { ...f, immagine: dataUrlRitagliata, immagineCambiata: true } : f))
    setInRitaglio(null)
  }

  const archivia = async (e: EsercizioConCategoria): Promise<void> => {
    try {
      await window.api.esercizi.setArchiviato(e.id, e.archiviato === 0)
      await load()
    } catch (err) {
      toastErrore(errMsg(err))
    }
  }

  const elimina = async (e: EsercizioConCategoria): Promise<void> => {
    if (!(await chiedi(`Eliminare "${e.nome}"?\nSe è stato usato in sedute passate non si può: in quel caso usa "Archivia".\nFinisce nel cestino: puoi rimetterlo a posto da Impostazioni entro un mese.`)))
      return
    try {
      await window.api.esercizi.remove(e.id)
      await load()
    } catch (err) {
      toastErrore(errMsg(err))
    }
  }

  // La barra e la tabella degli esercizi: la disegna la categoria aperta (o la
  // ricerca per nome) con gli esercizi che le spettano. `categoriaNuovo` e' la
  // categoria in cui nasce un esercizio creato da qui, '' fuori da una categoria.
  const blocco = (
    lista: EsercizioConCategoria[],
    categoriaNuovo: number | '',
    mostraCategoria: boolean
  ): React.ReactNode => (
    <>
      <div className="toolbar">
        {categoriaNuovo !== '' && (
          <input
            type="search"
            placeholder="Cerca esercizio…"
            value={ricerca}
            onChange={(e) => setRicerca(e.target.value)}
          />
        )}
        {/* Due interruttori, non due scritte: l'ordine e gli archiviati sono
            stati dell'elenco, e da pulsanti occupano un quarto dello spazio. */}
        <button
          className="btn-solo-icona"
          title={
            ordine === 'alfabetico'
              ? 'Ordine alfabetico — clicca per mettere prima i più usati'
              : 'Prima i più usati — clicca per tornare all’ordine alfabetico'
          }
          onClick={() => setOrdine(ordine === 'alfabetico' ? 'usati' : 'alfabetico')}
        >
          {ordine === 'alfabetico' ? (
            <ArrowDownAZ size={18} />
          ) : (
            <ArrowDownWideNarrow size={18} />
          )}
        </button>
        <button
          className={mostraArchiviati ? 'attivo' : ''}
          title="Mostra anche gli esercizi archiviati"
          onClick={() => {
            const acceso = !mostraArchiviati
            setMostraArchiviati(acceso)
            void load(acceso)
          }}
        >
          <Archive size={16} /> Archiviati
        </button>
        <button
          className="btn-solo-icona"
          title={galleria ? 'Torna all’elenco a righe' : 'Mostra la galleria con le foto'}
          onClick={() => cambiaGalleria(!galleria)}
        >
          {galleria ? <List size={18} /> : <LayoutGrid size={18} />}
        </button>
        <span className="spacer" />
        <button className="primary" onClick={() => setForm({ ...FORM_VUOTO, categoria_id: categoriaNuovo })}>
          <Plus size={16} /> Nuovo esercizio
        </button>
      </div>

      {/* Una riga per esercizio: il nome (con cosa ha di particolare), la dose
          in una frase sola e, passando sopra, le azioni. */}
      {galleria ? (
        <div className="galleria-esercizi">
          {ordinati(lista).map((e) => (
            <button
              key={e.id}
              className={`carta-esercizio${e.archiviato ? ' archiviato' : ''}`}
              onClick={() => void apriModifica(e)}
              title={e.nome_alternativo ? `${e.nome} (${e.nome_alternativo})` : e.nome}
            >
              <MiniaturaEsercizio key={versioneFoto} esercizioId={e.id} nome={e.nome} haImmagine={e.ha_immagine === 1} />
              <b>{e.nome}</b>
              <span className="hint">
                {mostraCategoria ? e.categoria_nome : ''}
                {e.varianti.length > 0 ? `${mostraCategoria ? ' · ' : ''}${e.varianti.length} var.` : ''}
              </span>
            </button>
          ))}
          {lista.length === 0 && <p className="empty riga-vuota">Nessun esercizio qui.</p>}
        </div>
      ) : (
      <div className={`tabella-esercizi elenco-righe${mostraCategoria ? ' con-categoria' : ''}`}>
        {ordinati(lista).map((e) => {
          const dose = [
            volumeTesto(dosaggioDi(e)),
            caricoTesto(e.carico_default, e.unita_carico),
            recuperoEsteso(dosaggioDi(e))
          ]
            .filter(Boolean)
            .join(' · ')
          return (
            <div
              key={e.id}
              className={`riga-lista riga-esercizio${e.archiviato ? ' archiviato' : ''}`}
              onClick={() => void apriModifica(e)}
            >
              <span className="chi-testo">
                <span
                  className="nome-esercizio"
                  title={e.nome_alternativo ? `${e.nome} (${e.nome_alternativo})` : e.nome}
                >
                  <b>{e.nome}</b>
                  {e.nome_alternativo && <span className="hint"> · {e.nome_alternativo}</span>}
                  <PillTipo tipo={e.tipo} />
                  {elencoSport(e.sport).map((s) => (
                    <span className="tag-riga" key={s}>
                      {s}
                    </span>
                  ))}
                  {e.gambe === 'scelta' && <span className="tag-riga">1 o 2 gambe</span>}
                  {e.gambe === 'una' && <span className="tag-riga">una gamba</span>}
                  {e.varianti.length > 0 && (
                    <span className="tag-riga acc" title={e.varianti.map((v) => v.nome).join('\n')}>
                      {e.varianti.length === 1 ? '1 variante' : `${e.varianti.length} varianti`}
                    </span>
                  )}
                  {e.archiviato ? <span className="tag-riga">archiviato</span> : null}
                </span>
                {mostraCategoria && <span className="dettaglio-riga">{e.categoria_nome}</span>}
              </span>
              <span
                className="dose-riga-esercizio"
                title={aCluster(dosaggioDi(e)) ? 'Serie × (cluster × ripetizioni)' : undefined}
              >
                {dose || <span className="hint">nessuna dose di partenza</span>}
              </span>
              <span className="azioni-riga" onClick={(ev) => ev.stopPropagation()}>
                {e.link && (
                  <button
                    className="btn-icona azione-sempre"
                    title="Apri video"
                    onClick={() => window.api.apriLink(e.link!).catch((err) => toastErrore(errMsg(err)))}
                  >
                    <Video size={16} />
                  </button>
                )}
                {e.ha_immagine === 1 && (
                  <button
                    className="btn-icona azione-sempre"
                    title="Vedi immagine"
                    onClick={() => setImmagineAperta(e)}
                  >
                    <ImageIcon size={16} />
                  </button>
                )}
                <button
                  className="btn-icona azione-nascosta"
                  title="Modifica"
                  onClick={() => void apriModifica(e)}
                >
                  <Pencil size={16} />
                </button>
                <MenuAltro
                  voci={[
                    {
                      etichetta: e.archiviato ? 'Rimetti in elenco' : 'Archivia',
                      title: e.archiviato
                        ? 'Rimetti in elenco'
                        : "Togli dall'elenco, tenendo le sedute in cui l'hai usato",
                      icona: e.archiviato ? ArchiveRestore : Archive,
                      onClick: () => void archivia(e)
                    },
                    { etichetta: 'Elimina', icona: Trash2, pericolo: true, onClick: () => void elimina(e) }
                  ]}
                />
              </span>
            </div>
          )
        })}
        {lista.length === 0 && <p className="empty riga-vuota">Nessun esercizio qui.</p>}
      </div>
      )}
    </>
  )

  return (
    // `step-flow` = la stessa colonna centrata delle categorie: titolo e linguette
    // ci stanno sopra, allineati a sinistra con la ricerca e le piastrelle.
    <div className="page step-flow">
      <header className="page-header">
        <h2>Libreria esercizi</h2>
      </header>

      {/* Si entra dalle schede delle categorie: un elenco unico di tutti gli
          esercizi serviva a poco, a un esercizio si arriva dal suo tipo di
          lavoro. La ricerca per nome li trova comunque, da qualunque parte. */}
      <div className="config-tabs">
        <button
          className={vista === 'esercizi' ? 'active' : ''}
          onClick={() => {
            void apriVista('esercizi')
            // Premuta da dentro una categoria, riporta alle schede.
            setGiroCategorie((g) => g + 1)
          }}
        >
          Esercizi
        </button>
        <button
          className={vista === 'progressioni' ? 'active' : ''}
          onClick={() => void apriVista('progressioni')}
        >
          Progressioni
        </button>
        <button className={vista === 'sezioni' ? 'active' : ''} onClick={() => void apriVista('sezioni')}>
          Sezioni
        </button>
        <button className={vista === 'dosi' ? 'active' : ''} onClick={() => void apriVista('dosi')}>
          Dosi
        </button>
      </div>

      {vista === 'progressioni' ? (
        <ProgressioniLibreria />
      ) : vista === 'sezioni' ? (
        <SezioniLibreria />
      ) : vista === 'dosi' ? (
        <DosiLibreria />
      ) : (
        <>
        <FotoDaSistemare
          elenco={daSistemare}
          onSistemata={async () => {
            dimenticaMiniature()
            setVersioneFoto((n) => n + 1)
            await load()
          }}
        />
        <CategorieEsercizi
          tornaAllInizio={giroCategorie}
          esercizi={esercizi}
          ricerca={ricerca}
          onRicerca={setRicerca}
          onNuovoEsercizio={() => setForm({ ...FORM_VUOTO })}
          renderEsercizi={blocco}
          onModificaEsercizio={(e) => void apriModifica(e)}
          onTipo={async (id, tipo) => {
            try {
              await window.api.esercizi.setTipo(id, tipo)
              await load()
            } catch (e) {
              toastErrore(errMsg(e))
            }
          }}
          onCambiato={async () => {
            await loadCategorie()
            await load()
          }}
        />
        </>
      )}

      {form && (
        // Cliccando fuori (o premendo Invio) si salva, come nel resto della
        // configurazione: si butta via solo un esercizio nuovo ancora senza
        // nome. "Annulla" resta il modo per uscire senza salvare.
        <Modale className="modal-schede" onConferma={chiudiCliccandoFuori}>
            <div className="modal-testata">
              <h3>{form.id == null ? 'Nuovo esercizio' : 'Modifica esercizio'}</h3>
              <button className="primary" onClick={() => void salva()}>
                Salva
              </button>
            </div>

            <section className="riquadro-form">
              <div className="titolo-riquadro">Esercizio</div>
              <label>
                Nome *
                <input
                  autoFocus
                  value={form.nome}
                  onChange={(e) => setForm({ ...form, nome: e.target.value })}
                />
              </label>
              <label>
                Nome alternativo (opzionale)
                <input
                  value={form.nome_alternativo}
                  placeholder="Per esempio il nome in inglese"
                  onChange={(e) => setForm({ ...form, nome_alternativo: e.target.value })}
                />
              </label>
              <label>
                Categoria *
                {/* Si scrive invece di scorrere: con trenta categorie la tendina
                    di Windows si apriva lunga mezza schermata. */}
                <SceltaConRicerca
                  voci={vociCategorie}
                  valore={form.categoria_id}
                  segnaposto="Scrivi o scegli la categoria…"
                  onCambia={(id) => setForm({ ...form, categoria_id: id })}
                />
              </label>
              <label>
                Sport (opzionale)
                <input
                  value={form.sport}
                  placeholder="es. Pallavolo, Calcio"
                  onChange={(e) => setForm({ ...form, sport: e.target.value })}
                />
              </label>
              {sportDaProporre.length > 0 && (
                <div className="sport-proposti">
                  {sportDaProporre.map((s) => (
                    <button
                      type="button"
                      key={s}
                      title={`Aggiungi ${s}`}
                      onClick={() => setForm({ ...form, sport: [...sportNelForm, s].join(', ') })}
                    >
                      <Plus size={13} /> {s}
                    </button>
                  ))}
                </div>
              )}
              <label>
                Tipo (per la dose)
                <Tendina
                  value={form.tipo}
                  onChange={(e) => setForm({ ...form, tipo: e.target.value as TipoEsercizio | '' })}
                >
                  <option value="">— da scegliere —</option>
                  {TIPI_ESERCIZIO.map((t) => (
                    <option key={t.tipo} value={t.tipo}>
                      {t.nome}
                    </option>
                  ))}
                </Tendina>
              </label>
              <p className="hint">Il muscolo principale è la categoria.</p>
              <label>
                Gambe
                <Tendina
                  value={form.gambe}
                  onChange={(e) => setForm({ ...form, gambe: e.target.value as Gambe })}
                >
                  <option value="due">Due</option>
                  <option value="scelta">A scelta in seduta (squat, CMJ, affondi…)</option>
                  <option value="una">Sempre una (single leg hop…)</option>
                </Tendina>
              </label>
            </section>

            <section className="riquadro-form">
              <div className="titolo-riquadro">Dose di partenza</div>
              <p className="hint">Proposta quando aggiungi l&apos;esercizio a una seduta.</p>
              <div className={`form-row ${clusterNelForm ? 'form-row-3' : 'form-row-4'}`}>
                <label>
                  Serie
                  <input
                    value={form.serie_default}
                    placeholder="es. 3"
                    onChange={(e) => setForm({ ...form, serie_default: e.target.value })}
                  />
                </label>
                {clusterNelForm && (
                  <label>
                    Cluster per serie
                    <input
                      value={form.cluster_default}
                      placeholder="es. 3"
                      onChange={(e) => setForm({ ...form, cluster_default: e.target.value })}
                    />
                  </label>
                )}
                <label>
                  {clusterNelForm ? 'Ripetizioni per cluster' : 'Ripetizioni'}
                  <input
                    value={form.ripetizioni_default}
                    placeholder={clusterNelForm ? 'es. 2' : 'es. 10'}
                    onChange={(e) => setForm({ ...form, ripetizioni_default: e.target.value })}
                  />
                </label>
                {rirNelForm && (
                  <label>
                    RIR
                    <input
                      value={form.rir_default}
                      placeholder="es. 2"
                      onChange={(e) => setForm({ ...form, rir_default: e.target.value })}
                    />
                  </label>
                )}
                {/* Carico e unita' stanno nella stessa casella: sono una cosa
                    sola ("10 kg"), e come campi separati avrebbero sballato la
                    griglia del form. L'unita' e' dell'esercizio, perche' la panca
                    si carica in chili e il plank si tiene in secondi. */}
                <label>
                  Carico
                  <span className="campo-con-unita">
                    <input
                      value={form.carico_default}
                      placeholder="es. 10"
                      onChange={(e) => setForm({ ...form, carico_default: e.target.value })}
                    />
                    <input
                      className="casella-unita"
                      value={form.unita_carico}
                      placeholder="kg"
                      maxLength={12}
                      title="Unità di misura: kg, sec, cm… Lascia vuoto se non serve."
                      onChange={(e) => setForm({ ...form, unita_carico: e.target.value })}
                    />
                  </span>
                </label>
                {clusterNelForm && (
                  <label>
                    Recupero tra i cluster
                    <input
                      value={form.recupero_cluster_default}
                      placeholder={'es. 15"'}
                      onChange={(e) =>
                        setForm({ ...form, recupero_cluster_default: e.target.value })
                      }
                    />
                  </label>
                )}
                <label>
                  {clusterNelForm ? 'Recupero tra le serie' : 'Recupero'}
                  <input
                    value={form.recupero_default}
                    placeholder="es. 1 min"
                    onChange={(e) => setForm({ ...form, recupero_default: e.target.value })}
                  />
                </label>
              </div>
              {clusterNelForm && (
                <p className="hint">
                  Sulla scheda: <b>{anteprimaCluster}</b>
                </p>
              )}
            </section>

            <section className="riquadro-form">
              <div className="titolo-riquadro">Varianti (opzionale)</div>
              <div className="campo-varianti">
                {form.varianti.map((v, i) => (
                  <div className="variante-riga" key={v.id ?? `nuova-${i}`}>
                    <input
                      value={v.nome}
                      placeholder="es. con conteggio all'indietro"
                      onChange={(e) =>
                        setForm({
                          ...form,
                          varianti: form.varianti.map((x, j) => (j === i ? { ...x, nome: e.target.value } : x))
                        })
                      }
                    />
                    <span className="variante-azioni">
                      <button
                        title={v.immagine ? 'Cambia la foto della variante' : 'Aggiungi una foto per questa variante'}
                        onClick={() => void scegliImmagine(i)}
                      >
                        {v.immagine ? <img className="variante-foto" src={v.immagine} alt="" /> : <ImagePlus size={16} />}
                      </button>
                      {v.immagine && (
                        <button title="Togli la foto della variante" onClick={() => fotoVariante(i, null)}>
                          <ImageOff size={16} />
                        </button>
                      )}
                      <button
                        title="Più in alto (più facile)"
                        disabled={i === 0}
                        onClick={() => setForm({ ...form, varianti: spostaVariante(form.varianti, i, i - 1) })}
                      >
                        <ChevronUp size={16} />
                      </button>
                      <button
                        title="Più in basso (più difficile)"
                        disabled={i === form.varianti.length - 1}
                        onClick={() => setForm({ ...form, varianti: spostaVariante(form.varianti, i, i + 1) })}
                      >
                        <ChevronDown size={16} />
                      </button>
                      <button
                        className="danger"
                        title="Togli la variante"
                        onClick={() => setForm({ ...form, varianti: form.varianti.filter((_, j) => j !== i) })}
                      >
                        <Trash2 size={16} />
                      </button>
                    </span>
                  </div>
                ))}
                <button
                  className="btn-aggiungi-lista"
                  onClick={() => setForm({ ...form, varianti: [...form.varianti, { id: null, nome: '' }] })}
                >
                  <Plus size={16} /> Aggiungi una variante
                </button>
                {form.varianti.length > 0 && (
                  <p className="hint">La foto è facoltativa: senza, sulla scheda va quella dell'esercizio.</p>
                )}
              </div>
            </section>

            {/* Video, immagine e nota sul gesto: si usano di rado, quindi stanno
                chiusi finche' non c'e' qualcosa di scritto o non si apre. */}
            <details
              className="riquadro-form ripiegato"
              open={!!(form.link || form.immagine || form.nota_tecnica)}
            >
              <summary>Video, immagine e nota sul gesto</summary>
              <label>
                Link video (opzionale)
                <input
                  value={form.link}
                  placeholder="es. https://youtube.com/watch?v=…"
                  onChange={(e) => setForm({ ...form, link: e.target.value })}
                />
              </label>
              <div className="campo-immagine">
                <span className="campo-immagine-etichetta">Immagine (opzionale)</span>
                {form.immagine ? (
                  <>
                    <img className="immagine-anteprima" src={form.immagine} alt="" />
                    <div className="campo-immagine-azioni">
                      <button onClick={() => void scegliImmagine()}>Sostituisci…</button>
                      <button onClick={() => setInRitaglio({ src: form.immagine!, variante: null })}>Ritaglia di nuovo…</button>
                      <button
                        className="danger"
                        onClick={() => setForm({ ...form, immagine: null, immagineCambiata: true })}
                      >
                        Rimuovi
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="campo-immagine-azioni">
                    <button onClick={() => void scegliImmagine()}>Scegli immagine…</button>
                  </div>
                )}
              </div>
              <label>
                Nota tecnica
                <textarea
                  rows={3}
                  value={form.nota_tecnica}
                  placeholder="Indicazioni sul gesto tecnico, precauzioni…"
                  onChange={(e) => setForm({ ...form, nota_tecnica: e.target.value })}
                />
              </label>
            </details>

            <div className="modal-actions">
              <button onClick={() => setForm(null)}>Annulla</button>
              <button className="primary" onClick={() => void salva()}>
                Salva
              </button>
            </div>
        </Modale>
      )}

      {immagineAperta && (
        <ImmagineEsercizio
          esercizioId={immagineAperta.id}
          nome={immagineAperta.nome}
          onClose={() => setImmagineAperta(null)}
        />
      )}

      {inRitaglio && (
        <RitaglioImmagine
          src={inRitaglio.src}
          onConferma={confermaRitaglio}
          onAnnulla={() => setInRitaglio(null)}
          onCliccaFuori={chiudiCliccandoFuori}
        />
      )}
    </div>
  )
}
