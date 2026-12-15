// Gli elenchi delle pagine di configurazione, tenuti da parte.
//
// Premendo una linguetta (Patologie, Distretti, Libreria esercizi...) la pagina
// si monta da capo e legge i suoi elenchi: senza questo, per un istante si
// vedeva la pagina vuota e le schede comparivano dopo. Qui si tiene l'ultimo
// elenco letto: la pagina parte da quello e lo rilegge in silenzio, cosi' le
// schede ci sono gia' al primo disegno. `precaricaConfigurazione` li legge tutti
// appena il programma e' sbloccato, e di nuovo ogni volta che si entra in
// Configurazione, cosi' anche la prima visita trova gli elenchi pronti.
import { chiaveSettimana, iso, lunediDi } from './dateSettimana'

const elenchi = new Map<string, unknown>()

// L'ultimo elenco letto con questo nome, o `vuoto` se non ce n'e' ancora.
export const daPrecarico = <T,>(chiave: string, vuoto: T): T =>
  elenchi.has(chiave) ? (elenchi.get(chiave) as T) : vuoto

// C'e' gia' qualcosa da parte con questo nome?
export const haPrecarico = (chiave: string): boolean => elenchi.has(chiave)

// Da mettere nella catena della lettura: tiene da parte l'elenco e lo lascia passare.
export const ricorda =
  <T,>(chiave: string) =>
  (valore: T): T => {
    elenchi.set(chiave, valore)
    return valore
  }

// Quello che si legge aprendo Impostazioni: il profilo, il blocco e la domanda di
// recupero, e per «Dati e backup» le copie, le cartelle, il cestino e l'avviso
// sulla password. Come sopra: la scheda parte da
// quello che c'e' qui e lo rilegge in silenzio, senza il «Caricamento…».
export async function precaricaImpostazioni(): Promise<void> {
  const api = window.api
  const leggi = <T,>(chiave: string, lettura: Promise<T>): Promise<unknown> =>
    lettura.then(ricorda<T>(chiave)).catch(() => undefined)
  await Promise.all([
    leggi('backupInfo', api.backup.info()),
    leggi('impostazioniInfo', api.impostazioni.info()),
    leggi('cestino', api.cestino.list()),
    leggi('profilo', api.profilo.leggi()),
    leggi('blocco', api.sicurezza.blocco()),
    leggi('domanda', api.auth.domanda()),
    leggi('passwordDebole', api.auth.passwordDebole())
  ])
}

export async function precaricaConfigurazione(): Promise<void> {
  const api = window.api
  const leggi = <T,>(chiave: string, lettura: Promise<T>): Promise<unknown> =>
    lettura.then(ricorda<T>(chiave)).catch(() => undefined)
  await Promise.all([
    leggi('patologie', api.patologie.list()),
    leggi('gruppi', api.gruppi.list()),
    leggi('distretti', api.distretti.list()),
    leggi('categorie', api.categorie.list()),
    leggi('esercizi', api.esercizi.list(false)),
    leggi('questionariCategorie', api.questionariCategorie.list()),
    leggi('questionari', api.questionari.list(false)),
    leggi('testCategorie', api.testCategorie.list()),
    leggi('test', api.testValutazione.list(false)),
    leggi('protocolli', api.screening.list(null))
  ])
}

// Dentro a una pagina vale la stessa regola: prima di cambiare linguetta o di
// entrare in una patologia o in una fase si legge quello che si vedra', e solo
// dopo si cambia; il componente parte da li' (daPrecarico) e rilegge in
// silenzio. Si legge a ogni clic, quindi non compare mai un elenco vecchio.
async function leggiTutto(letture: Record<string, Promise<unknown>>): Promise<void> {
  await Promise.all(
    Object.entries(letture).map(([chiave, lettura]) =>
      lettura.then(ricorda<unknown>(chiave)).catch(() => undefined)
    )
  )
}

export type VistaLibreria = 'esercizi' | 'progressioni' | 'sezioni' | 'dosi'

export function preparaLibreria(vista: VistaLibreria): Promise<void> {
  const api = window.api
  if (vista === 'sezioni') {
    return leggiTutto({ sezioniLibreria: api.sezioniLibreria.list(), categorie: api.categorie.list() })
  }
  if (vista === 'dosi') {
    return leggiTutto({ doseModelli: api.dose.modelli(), doseFasi: api.dose.fasi() })
  }
  if (vista === 'progressioni') {
    return leggiTutto({
      progGruppi: api.progressioni.gruppi(),
      progressioni: api.progressioni.list(),
      esercizi: api.esercizi.list(false)
    })
  }
  return Promise.resolve()
}

export function preparaPatologia(patologiaId: number): Promise<void> {
  const api = window.api
  return leggiTutto({
    [`fasi:${patologiaId}`]: api.fasi.list(patologiaId),
    distretti: api.distretti.list(),
    [`patologiaDistretti:${patologiaId}`]: api.patologie.distretti(patologiaId),
    questionari: api.questionari.list(false),
    [`patologiaQuestionari:${patologiaId}`]: api.patologie.questionari(patologiaId),
    protocolli: api.screening.list(null),
    [`patologiaProtocolli:${patologiaId}`]: api.patologie.protocolli(patologiaId)
  })
}

export function preparaFase(faseId: number): Promise<void> {
  const api = window.api
  return leggiTutto({
    [`sezioni:${faseId}`]: api.sezioni.list(faseId),
    sezioniLibreria: api.sezioniLibreria.list(),
    categorie: api.categorie.list(),
    [`obiettivi:${faseId}`]: api.obiettivi.list(faseId),
    progGruppi: api.progressioni.gruppi(),
    progressioni: api.progressioni.list(),
    [`progFase:${faseId}`]: api.progressioni.fase(faseId),
    doseModelli: api.dose.modelli(),
    [`doseFase:${faseId}`]: api.dose.modelloFase(faseId),
    [`testFase:${faseId}`]: api.testAvanzamento.list(faseId)
  })
}

// Prima di aprire una sezione (Pazienti, Settimana) si legge quello che mostra al
// primo disegno: finche' non e' arrivato resta in vista la pagina di prima, e la
// nuova compare gia' piena invece di vuotarsi e riempirsi. Non blocca mai: se la
// lettura fallisce la pagina si apre comunque e legge da sola.
export async function preparaSezione(sezione: string): Promise<void> {
  const api = window.api
  try {
    if (sezione === 'pazienti') {
      // anche i gruppi: arrivando dopo, l'elenco si divideva in riquadri e scendeva
      const [pazienti, gruppi, patologie] = await Promise.all([
        api.pazienti.list(),
        api.gruppi.list(),
        api.patologie.list()
      ])
      ricorda<unknown>('pazienti')(pazienti)
      ricorda<unknown>('gruppi')(gruppi)
      ricorda<unknown>('patologie')(patologie)
    } else if (sezione === 'settimana') {
      const lunedi = lunediDi(new Date())
      const domenica = new Date(lunedi)
      domenica.setDate(lunedi.getDate() + 6)
      const [sedute, pazienti] = await Promise.all([
        api.sedute.settimana(iso(lunedi), iso(domenica)),
        api.pazienti.list()
      ])
      ricorda<unknown>(chiaveSettimana(lunedi))(sedute)
      ricorda<unknown>('pazienti')(pazienti)
    }
  } catch {
    // la pagina si apre lo stesso e rilegge da sola
  }
}
