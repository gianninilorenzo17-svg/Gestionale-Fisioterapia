# Riabilitazione Sportiva — guida per chi sviluppa (umani e Claude Code)

App desktop Windows per un fisioterapista sportivo: costruisce, salva ed esporta le sedute
di riabilitazione dei pazienti. Uso personale, mono-utente, dati solo locali e cifrati.
Specifica originale e feedback dell'utente sono nei file `prompt-*.md` alla radice.

## Stack e struttura
- Electron + TypeScript + React, bundling con **electron-vite**; SQLite via
  `better-sqlite3-multiple-ciphers` (SQLCipher); Word con `docx`; PDF con `printToPDF`.
- `src/main/` processo principale: `ipc.ts` (tutti i canali, uno per `entita:azione`),
  `db.ts` (apertura db cifrato, migrazioni), `migrations.ts` (array di SQL versionate),
  `auth.ts` (password, recovery key, DEK avvolta), `export*.ts` (PDF/Word),
  `impostazioni.ts` (cartella dati/export), `file-dati.ts` (spostamento file).
- `src/preload/index.ts` espone `window.api` tipizzato; il contratto è `Api` in `src/shared/types.ts`.
  `src/preload/finestra.ts` è il ponte minimo delle finestre dei documenti (anteprima cartella,
  relazioni, report): espone solo i comandi della barra in cima (riduci, ingrandisci, chiudi).
- Tutte le finestre nascono senza barra di Windows (`barraDisegnata()` in `main/finestre.ts`): la
  barra la disegna la pagina (`components/BarraFinestra.tsx`, `conBarra()` per l'HTML generato).
- **Salvataggio, una regola sola** (`renderer/src/salvataggio.ts`): in una scheda di lavoro (seduta,
  valutazione, body chart, screening, configurazione, indicazioni, misure, profilo) quello che si
  scrive si salva da solo uscendo dalla scheda o chiudendo il programma; «Salva»/Ctrl+S lo fa subito.
  Accanto al pulsante sempre `<IndicatoreSalvataggio>` (modifiche non salvate / salvataggio… /
  salvato / non salvato e perché: l'errore resta finché un salvataggio non riesce). Un editor nuovo
  usa `useSalvataggio(modificato)` e `salvataggio.funzione.current = salva`; sotto ci sono
  `useSalvaUscendo` (uscita) e `useModificheInCorso` (chiusura del programma). Le anamnesi si
  salvano mentre si scrive, con lo stesso indicatore. Le finestre brevi (`Modale`) seguono la loro:
  Invio e clic fuori salvano, «Annulla» scarta.
- `src/renderer/src/` React: `App.tsx` (shell, sidebar, modali globali), `pages/`, `components/`,
  `styles.css` (indice che importa, in ordine, i file di `stili/` per area: l'ordine conta per la
  cascata; design token in `:root` dentro `stili/01-temi.css`).
- La costruzione della seduta sta in `components/seduta/`: `modello.ts` (dati e trasformazioni senza
  React, provati in `test/costruzione-seduta.test.ts`), `useSezioni` (reducer con Ctrl+Z), `useBozza`,
  e i pezzi della schermata; `SedutaBuilder.tsx` carica, salva ed esce. È il modello per dividere gli
  altri componenti grandi.
- Le progressioni di esercizi a step (es. Vertical braking) servono SOLO a programmare e non devono
  mai entrare in cartella, referti, stampe o esportazioni. I dati: `main/progressioni.ts` (gruppi,
  progressioni, step che rimandano a esercizi della libreria, collegamento alle fasi, lo step attuale),
  il calcolo puro in `shared/progressioni.ts`, l'esito per seduta (solo avanza/indietro, mai copiato
  programmando la settimana) in `seduta_progressioni`. Lo step del paziente NON è salvato: si ricalcola
  dagli esiti delle sedute. L'interfaccia: `ProgressioniLibreria` (linguetta della libreria),
  `ProgressioniFase` (tab della fase), `ProgressioniPaziente` e `SpecchiettoProgressioni` (specchietto),
  `seduta/SuggerimentiProgressioni` (una pastiglia per progressione + lucchettino per sbloccare lo step dopo) e
  `seduta/EsitiProgressioni`. In seduta una progressione si suggerisce da sola
  solo nelle sezioni che propongono la categoria del suo esercizio (`sezioneAmmetteStep` in
  `seduta/modello.ts`, regola stretta): niente squat nel riscaldamento. Sezione al volo, senza categorie o di
  un'altra categoria = solo il pulsante «Progressioni ▸» in `SezioneSeduta`, che le apre a mano.
- Le **varianti** di un esercizio (equilibrio monopodalico normale o con uno stimolo cognitivo) si
  scrivono sull'esercizio in libreria (`esercizio_varianti`, migrazione 70, ordinate dalla più facile
  alla più difficile; `EsercizioInput.varianti` le salva insieme all'esercizio, `salvaVarianti` in
  `main/esercizi.ts`). Quasi tutti gli esercizi non ne hanno e non cambia niente: il menu «normale ▾»
  compare in `RigaSeduta` solo dove ce ne sono. Sulla riga della seduta si salva il **testo**
  (`seduta_esercizi.variante`, come la dose: rinominare la variante non cambia le sedute fatte); sullo
  step di una progressione il **rimando** (`progressione_step.variante_id`: la scala segue le
  rinominazioni, e una variante usata da uno step non si toglie). «Normale» = nessuna variante e sulla
  scheda non si scrive niente; altrimenti si legge sotto il nome (`nomeConVariante` in
  `shared/varianti.ts`, PDF/Word/finestra della scheda/CSV). Prove: `esercizi`, `progressioni`,
  `sedute`, `costruzione-seduta`, `export-seduta`, `e2e/varianti.spec.ts`.
  Una variante può avere la **foto sua** (`esercizio_varianti.immagine`, migrazione 80; `VarianteInput.immagine`
  assente = non toccata, null = tolta): scheda illustrata, PDF e «Vedi immagine» usano quella della variante
  scelta, altrimenti quella dell'esercizio (si ritrova dal nome della variante).
- La **foto** di un esercizio sta in una tabella sua (`esercizio_foto`, migrazione 82), mai in una colonna di
  `esercizi`: dentro alla riga rallentava ogni lettura delle colonne dopo (elenco pazienti da 0,1 a 10 secondi con 200
  foto). Le voci del cestino di prima hanno ancora la colonna: le converte `conFotoAParte` in `cestino.ts`.
  L'avviso «dolore in salita» dell'elenco pazienti si calcola per tutti insieme (`pazientiConDoloreInSalita`), mai
  paziente per paziente.
  Tutte le foto hanno la forma del riquadro delle schede (4:3, `shared/foto.ts`): si ritagliano quando si
  scelgono (`RitaglioImmagine`), e quelle di un'altra forma sono elencate in Libreria → Esercizi
  (`FotoDaSistemare`, prova `e2e/foto.spec.ts`).
- I **consigliati** di una patologia (`consigliati` / `impostaConsigliati` in `main/percorso.ts`): distretti già
  spuntati nella valutazione, questionari e protocolli di screening (migrazione 83) proposti per primi. Si spuntano in
  Patologie e fasi, non obbligano a niente. Prova: `e2e/consigliati.spec.ts`.
- La **dose** (ridisegnata con la migrazione 79) serve SOLO a programmare, come le progressioni: non entra in
  nessun documento. Disegno di riferimento: `prova-dosi-v7.html`. L'esercizio ha un **tipo** (`esercizi.tipo`:
  `rinforzo` / `plio_est` / `plio_int` / `non_conta`, vuoto = «Da sistemare») e per muscolo la sua categoria; le
  **sezioni** stanno in libreria (`sezioni_libreria`) con un **obiettivo** e le fasi le richiamano
  (`sezioni.libreria_id`; senza = «solo di questa fase», con categorie e obiettivo propri; eliminando quella di
  libreria le fasi la tengono come propria). L'obiettivo decide solo il rinforzo, la pliometria si conta ovunque.
  La dose è un **modello** (`dose_modelli` + `dose_modello_voci`: per seduta, volte a settimana, indicazione;
  `alternativa` = potenza o plio intensiva, ne basta una) scelto dalla fase (`fasi.dose_modello_id`), in Libreria →
  Dosi o nella linguetta «Dose». Sulla riga della seduta si fotografano `tipo` e l'eccezione `conta` (barretta
  colorata), sulla sezione `obiettivo`. Il calcolo è tutto in `shared/dose.ts` (`voceRiga`, `contaRighe`,
  `valutaSeduta`): la dose è un **minimo** — si segnala solo ciò che manca, mai l'eccesso, e niente se le altre
  sedute della settimana hanno già dato il minimo le volte chieste (muscolo per muscolo). Non aggiungere avvisi:
  l'utente non li vuole. In seduta `seduta/RigaDose.tsx` è UNA riga sopra gli esercizi (dettaglio solo cliccando,
  in sovraimpressione, senza velo: la pagina si scorre). I numeri sono verdi / arancioni (almeno metà) / rossi
  (`livelloDose`), chiesti dall'utente. Le regole con cui la migrazione ha assegnato tipi e obiettivi sono in
  `shared/dose-partenza.ts`; le query in `main/dose.ts`. Il Quadro (ciambella) e il carico settimanale
  (`components/CaricoSettimane.tsx`, `shared/carico-settimane.ts`) usano le stesse voci e colori
  (`stili/16-dose.css`, `.voce-…`), **senza confronti con la dose**; resta l'avviso se il dolore sale tre settimane
  con il carico. La tabella `fase_dose` e `categorie.conta_come` non si usano più (restano per il cestino e per la
  migrazione). Prove: `dose`, `dose-aggiornamento`, `carico-settimane`, `e2e/dose.spec.ts`, `e2e/carico.spec.ts`.
- Il colore delle sezioni nella scheda del paziente (finestra e PDF) e' quello dell'obiettivo
  (`shared/colore-sezione.ts`, grigio dove non conta): ai documenti arriva solo il colore, niente della dose.
- Lo **sport** di un esercizio (`esercizi.sport`, migrazione 81, piu' sport separati da virgola) serve solo a
  ritrovarlo: non entra in nessun documento. La regola di ricerca e' una sola, `corrispondePerSport` in
  `shared/varianti.ts` (anche «pallavolo salto»: le altre parole si cercano in nome e categoria), usata in seduta
  (`daProporre`: i risultati per sport non hanno il limite di dodici), in Libreria e nelle progressioni.
- **Nomi lunghi**: nella riga della seduta il nome si legge intero (va a capo quanto serve, con le icone di video e foto dentro al testo, dopo l'ultima parola) con «Mono/Bipodalico» dopo il nome e, sotto, sulla stessa riga (`.testata-opzioni` in `RigaSeduta`), solo la variante (si accorcia, mai a capo); il cestino sta sempre di lato a destra, la riga non va a capo; la seduta e' compatta: riquadri bassi, «Come va oggi» su una riga, «Esercizi» e dose sulla stessa riga (disegno `prova-seduta-v1.html`, B + nomi interi);
  nelle schede del paziente (finestra e PDF, con e senza immagini) va a capo fino a due righe.
- **Monopodalico**: l'esercizio in libreria ha `gambe` (`due` / `scelta` / `una`). Su quelli «a
  scelta» la riga della seduta ha un bottoncino che mostra la modalità in corso («Bipodalico» / «Monopodalico»; il clic passa all'altra); «Monopodalico» si salva sulla riga
  (`seduta_esercizi.monopodalico`, fotografato come la dose: si copia, si ricopia dall'ultima volta) e
  nella scheda del paziente a schermo e nel PDF normale si legge accanto al nome, in viola, «Monopodalico»
  o «Bipodalico» (`gambeTesto` in `shared/scheda-riga.ts`: «Bipodalico» solo sugli esercizi «a scelta» a due
  gambe; abbreviati «Mono»/«Bi» quando manca spazio) e la variante accanto, in terracotta; la dose è una frase
  (`fraseDose`: «3 serie da 5 rip.») con carico e recupero in due etichette a contorno (stile `bolle` nel codice, «Frase ed etichette» a schermo), oppure, a scelta
  in Impostazioni › Accesso e aspetto, quattro caselle bianche (`caselleDose`: Serie, Rip., Carico, Recupero) o una tabella per sezione
  (stile `tabella`: intestazione una volta sola, `tabella()` in `export-doc.ts` e `TabellaSezione` nella finestra). Lo
  stile si sceglie a parte per la scheda senza immagini (finestra e PDF) e per quella con immagini (scheda
  illustrata e PDF): `shared/stile-scheda.ts`, salvato in impostazioni.json come il tema; la scheda con immagini
  è la stessa carta con la foto a sinistra. Nella scheda
  illustrata e nel Word resta «Squat monopodalico» (`nomeConMonopodalico` in `shared/varianti.ts`). Gli
  esercizi «sempre una» o «sempre due» non scrivono niente: lo dice già il nome.
- I test con la pedana di forza (file `*.pedana.json` della Balance Squat App, contratto in
  `docs/formato-pedana.md`, esempio vero in `docs/esempio.pedana.json`) hanno un archivio proprio, NON
  righe di screening: `main/pedana.ts` (anteprima con candidati paziente, importazione senza doppioni
  per `id_esterno`, archivio), lettura/validazione, somiglianza dei nomi, accoppiamento dei lati, LSI e
  frasi in `shared/pedana.ts`, tabelle `pedana_*` (migrazione 65). Il paziente non si abbina mai da
  solo (si conferma nella finestra `components/pedana/ImportaPedana.tsx`). Il lato interessato si
  sceglie per test (`pedana_lato_interessato`, chiave = `chiaveTestPedana`), altrimenti vale l'arto
  operato. Interfaccia: linguetta «Pedana» fra Clinica e Percorso della scheda paziente
  (`components/pedana/PedanaPaziente.tsx`: solo un elenco data + test come il diario sedute; il
  dettaglio sta nella finestra a sezioni `DettaglioPedana.tsx`; prova e2e in `e2e/pedana.spec.ts`) e pulsante di importazione nella lista pazienti. Nei
  documenti: `main/pedana-report.ts` (cartella = sezione «Test con pedana» con lo storico completo;
  relazione della valutazione = sintesi in fondo, tabella + frasi; report di screening = i test che
  si spuntano nella finestra «Quali screening mettere a confronto?», passati come secondo argomento
  `pedanaIds` di `screeningSvolti:anteprimaReport`/`report`), disegni in `main/pedana-disegni.ts`
  (SVG con stili in linea). Le curve (forza nel tempo, salto, oscillazione) sono descritte da
  `curvePedana` e disegnate da `curvaSvg` in `shared/pedana-curve.ts`: lo stesso SVG nella pagina
  (`GraficiCurve.tsx`) e nei documenti. Prove in `test/pedana.test.ts`.
- I **farmaci** (migrazione 77) sono uno strumento di SOLA CONSULTAZIONE: non danno consigli e non dicono se
  il paziente prende un farmaco. Il database (`farmaco_*`) e' separato dai dati dei pazienti: schede per
  principio attivo (classe, usi, info per la fisioterapia, avvertenze, livello 0/1/2, etichette, fonte, data,
  stato bozza/validata), indice dei nomi (`farmaco_nomi`: origine `aifa` / `iniziale` / `manuale`; il manuale
  vince sull'elenco) e parole da non sottolineare. Il paziente ha solo `paziente_farmaci` (testo scritto + nota
  facoltativa): la scheda si ritrova dal nome, quindi un collegamento fatto dopo vale anche per il passato.
  Logica in `main/farmaci.ts` (le schede iniziali, tutte in bozza, in `main/farmaci-iniziali.ts`, caricate una
  sola volta al primo uso); i nomi commerciali in `NOMI_INIZIALI` si completano a ogni salita di `NOMI_VERSIONE`, e le schede nuove (`SCHEDE_V2`…`SCHEDE_V4`, `SCHEDE_VERSIONE`) si aggiungono in bozza, anche su database già esistenti, riconoscimento nel testo e lettura del CSV AIFA in `shared/farmaci.ts`. L'importazione
  AIFA (CSV delle liste di trasparenza, Windows-1252) si UNISCE: non toglie mai schede, collegamenti o nomi di prima.
  Nel campo «Storia precedente» (`components/farmaci/TestoConFarmaci.tsx`) il `<textarea>` resta quello di prima;
  dietro c'e' un livello trasparente con le sottolineature (stessi stili copiati, scorrimento sincronizzato), il
  controllo parte 350 ms dopo l'ultima lettera e il testo salvato resta testo semplice. Bolla al passaggio
  (`BollaFarmaco`), scheda completa (`SchedaFarmaco`, host in App), lista nell'anamnesi remota
  (`FarmaciPaziente`), pagina in Configurazione → Farmaci (`pages/FarmaciPage.tsx`, elenco per categorie: la categoria si ricava dalla classe con `categoriaFarmaco` in `shared/farmaci.ts`, nessun dato in più nel database; cercando si guardano tutte). Nei documenti
  (cartella, relazione, `anamnesi.csv`) escono SOLO i nomi come scritti (`farmaciPerDocumento`): mai note,
  schede, avvertenze o etichette. Prove: `farmaci` ed `e2e/farmaci.spec.ts`.
- Promemoria («rifai questo questionario / screening / test pedana», `main/promemoria.ts`, tabella
  ricostruita dalla migrazione 66): quello della pedana si riconosce da `pedana_chiave` (`chiaveTestPedana`)
  e si chiude da solo importando quel test (`chiudiFatti` in `importaPedana`).
- Il **Quadro** del paziente (prima linguetta della scheda, `components/quadro/`) e' una panoramica di sola
  lettura: non scrive niente, rilegge cose che l'app ha gia'. Un solo caricamento per tutta la scheda
  (`useDatiQuadro`, richiamato da `SchedaPaziente` e rifatto a ogni cambio di linguetta o di parte): lo usano il Quadro e
  le note degli elenchi di Clinica e Percorso. I calcoli puri sono in `shared/quadro.ts` (LSI piu' basso fra i test di
  pedana con confronto fra i lati, da quando e' nella fase, settimana corrente, sintesi del dolore, ultimo questionario,
  promemoria), provati in `test/quadro.test.ts`. Le soglie dei colori dell'LSI (90 / 80) sono in `shared/quadro.ts` e
  servono solo al colore. La variazione di un questionario nell'app e' rispetto alla PRIMA compilazione e solo se il
  questionario ha il cambiamento minimo (MCID): il Quadro mostra sempre la differenza dalla prima e colora solo con MCID.
  LSI, questionario e promemoria compaiono solo se il paziente li ha. Ogni riquadro e' un pulsante intero (`Destinazione`
  in `quadro/sezioni.ts`: linguetta + parte). Clinica e Percorso hanno a sinistra `IndiceSezioni` (una voce per parte, con
  la nota di cosa c'e' dentro; le parti restano tutte montate e si nasconde quella non scelta; le voci vuote in fondo, in
  grigio). Le body chart sono una parte della Clinica (`BodyChartPaziente`, non piu' nell'Anamnesi). I tasti 1-5 cambiano
  linguetta (`useScorciatoie` con `senzaFinestre`). Il Diario e' una riga per seduta divisa per mese, con il cambio di fase
  e i pulsanti visibili solo al passaggio del mouse (`stili/20-diario.css`). Prove: `quadro` ed `e2e/quadro.spec.ts`.
- Eliminare con cestino (`eliminaConCestino`) avvisa le finestre (`quandoEliminato` → evento
  `cestino:eliminato` → avviso con «Annulla» in `App.tsx`, che ripristina e ricarica la pagina). I PDF
  passano tutti da `htmlToPdf` in `main/export.ts`, che scrive nel piede nome, data e «Pagina X di Y».
  `components/StatoVuoto.tsx` è il riquadro delle pagine senza niente dentro.
- Le schermate grandi sono divise così: `pages/paziente/` (scheda, diario, obiettivi, scheda illustrata),
  `pages/questionari/` (elenco, editor, una scheda per tab; costanti e id provvisori in `modello.ts`),
  `pages/impostazioni/` (una scheda per file), `components/anamnesi/` e `components/valutazione/`. Il
  file di prima (es. `PazientiPage.tsx`) resta il punto d'ingresso e tiene stato e caricamento.
- La **Guida** (Impostazioni → Guida, `pages/impostazioni/SchedaGuida.tsx`) spiega a chi usa il programma le
  funzioni che si usano di rado e si dimenticano: campo di ricerca e un elenco a righe come quello dei pazienti; in cima una home per compiti («Cosa vuoi fare?», «Se qualcosa non va», in `guida/compiti.ts`: ognuno apre una domanda precisa di un argomento, e una prova controlla che esista), poi l'elenco di tutti gli argomenti; un clic apre il testo in pagina («‹ Tutta la guida» per tornare). I testi
  sono dati, una voce per file in `pages/impostazioni/guida/argomenti/` (formato in `guida/modello.ts`,
  `**grassetto**` per i nomi di pulsanti e linguette; la ricerca è in `guida/ricerca.ts`), raccolti in
  `guida/contenuti.ts`. **Chi cambia una di queste funzioni (esercizi e varianti, progressioni, dose, patologie
  e fasi, screening, pedana, questionari, dati e copie) aggiorna anche la sua voce**: i nomi di linguette e
  pulsanti nella guida devono essere quelli veri. Voce nuova = file in `argomenti/` + riga in `contenuti.ts`.
  Prove: `guida` ed `e2e/schermate.spec.ts`.
- Lingua dell'interfaccia, dei commenti e dei commit: **italiano**.

## Regole che contano
- **Migrazioni**: mai modificare una migrazione già rilasciata; aggiungerne una nuova in coda a
  `MIGRATIONS` in `src/main/migrations.ts`. Il db dell'utente si aggiorna da solo al login.
- **Nuova funzionalità end-to-end** = tipo in `shared/types.ts` (interfaccia `Api`) → logica in un
  modulo di servizio in `main/` → canale in `main/ipc.ts` → voce in `preload/index.ts` → uso in
  `renderer`. Il typecheck impone la coerenza.
- **Logica fuori dai canali**: SQL, validazione e transazioni stanno in un modulo per dominio senza
  Electron (modello: `main/sedute.ts`; anche `questionari.ts`, `screening.ts`, `valutazione.ts`…);
  in `ipc.ts` il canale chiama solo il servizio (`handle('sedute:get', (id) => leggiSeduta(id))`).
  Così le prove in `test/` chiamano il codice vero invece di ricopiarne le query. Gli elenchi
  ordinabili usano `main/elenchi.ts`: `riordina`, `prossimoOrdine`, e per quelli fatti solo di nomi
  `elencoSemplice` + `registraElenco` in `ipc.ts`. Già spostati: sedute, pazienti (anche follow-up),
  tecniche, percorso (patologie/fasi/obiettivi/sezioni/test), anamnesi, esercizi e categorie,
  obiettivi terapeutici, body chart, indicazioni, massimali, segni, bozze. Restano in `ipc.ts`:
  distretti, parti di questionari/screening/test di valutazione, e tutto ciò che apre un dialogo o
  tocca una finestra (auth, copie, impostazioni, export, referti): lì il canale ha davvero della
  logica di Electron. Un dominio che si tocca si sposta con lo stesso modello, con la sua prova.
- I dati delle sedute sono **snapshot** (serie/ripetizioni/carico/recupero copiati), gli
  esercizi usati nello storico non si eliminano (si archiviano). La fase è fotografata sulla seduta.
- Niente `alert()`: usare `toast()` / `toastErrore()` da `components/Toast.tsx`. I `confirm()`
  per le eliminazioni vanno bene. `window.prompt` NON funziona in Electron.
- Nuove icone: `lucide-react`. Nuovi testi: sempre in italiano, tono semplice (l'utente non è tecnico).

## Comandi
```bash
npm install        # prima volta
npm run dev        # app in sviluppo con hot reload
                   # (per l'utente: scripts/avvia-prova.cmd, collegamento sul Desktop)
npm run typecheck  # obbligatorio prima di committare
npm run build      # build di produzione in out/
npm test           # prove automatiche (Vitest, cartella test/) dentro al motore dell'app
npm test -- cestino  # solo i file di prova che contengono "cestino"
npm run test:node  # le stesse prove con Node
npm run smoke:ripristino  # prova del ripristino delle copie e dell'aggiornamento di un archivio
                   # vecchio (avvia Electron per davvero)
npm run dev:reset  # azzera i dati di sviluppo (li archivia, non li cancella)
npm run build:win  # installer Windows in dist/
```

### Dati di sviluppo separati da quelli reali
In sviluppo (`!app.isPackaged`) l'app usa `%APPDATA%/riabilitazione-sportiva (dev)` e, come
cartella dati di default, `Documenti/Riabilitazione (dev)`. L'app installata usa i percorsi senza
suffisso. Serve perché le migrazioni si applicano da sole al login e **non hanno rollback**: una
prova andata male non deve toccare il database vero. Vedi `index.ts` (setPath userData) e
`nomeCartellaDati()` in `impostazioni.ts`. `npm run dev:reset` agisce solo sui percorsi che
contengono `(dev)` e archivia con un suffisso data/ora invece di cancellare.

### Il modulo nativo (SQLite cifrato)
`better-sqlite3-multiple-ciphers` dalla 13 usa la Node-API: i file gia' pronti (`prebuilds/`) vanno bene
per Electron e per Node, di qualunque versione. La vecchia trappola dell'ABI (ricompilarlo avanti e
indietro, l'app che si avviava «muta») non c'è più. Nell'installer entra solo il file di Windows
(`files` in `electron-builder.yml`).

`npm test` (`scripts/test-app.mjs`) esegue Vitest dentro il runtime di Electron avviato come Node
(`ELECTRON_RUN_AS_NODE=1`), quindi con lo stesso motore dell'app; funziona anche con l'app aperta.
`npm run test:node` fa le stesse prove con Node (la CI su Linux).

Da Electron 42 il pacchetto non scarica più il programma da solo: lo fa il nostro `postinstall`
(`install-electron`), senza il quale `npm run dev` si ferma con «Electron uninstall». Da Electron 43 le finestre «apri» senza `defaultPath` partono
da Download: dove si sceglie un file si usa `cartellaFile(tipo)` / `ricordaCartellaFile` (`impostazioni.ts`).

`npm run smoke:ripristino` sta un gradino più in là: gli servono le **vere** API di Electron
(`app.getPath`/`setPath`, da cui passano `impostazioni.ts` e `backup.ts`), che sotto
`ELECTRON_RUN_AS_NODE=1` non ci sono. `scripts/smoke-ripristino.js` riavvia quindi se stesso
dentro a Electron avviato per davvero (togliendo `ELECTRON_RUN_AS_NODE` dall'ambiente) ed esegue
`scripts/smoke-ripristino.ts` con il loader di `tsx`. Gira nel job Windows della CI; in locale va lanciato quando si tocca `backup.ts`, `db.ts` o
le migrazioni. Lavora solo in cartelle temporanee.

### Le prove automatiche (`test/`)
Un file per area (`cestino.test.ts`, `questionari.test.ts`, `auth.test.ts`…). Chi lavora sul
database chiama `archivioDiProva()` (`test/archivio-di-prova.ts`): un archivio cifrato suo, in
una cartella temporanea; le prove dello stesso file girano in fila su quell'archivio, file diversi
non si vedono (un processo per file). Una funzionalità nuova porta con sé la sua prova nel file
dell'area, o in un file nuovo. Niente dati veri: solo cartelle temporanee.

### Le prove dell'interfaccia (`e2e/`)
`npm run e2e` costruisce il programma e lo guida con Playwright come lo userebbe una persona
(primo avvio, pazienti, sedute, ricerca, protezioni della finestra). Ogni prova parte da una
cartella temporanea sua: `e2e/app.ts` avvia Electron con `RIABILITAZIONE_CARTELLA_PROVA`, che
`src/main/cartelle-di-avvio.ts` usa per impostazioni e dati (ignorata nel programma installato).
Una prova fallisce anche se la pagina scrive errori nella console, comprese le violazioni della
CSP. Durante le prove le finestre sono invisibili e non prendono il fuoco (`main/prove-in-sottofondo.ts`;
`RIAB_PROVE_VISIBILI=1` per guardarle). Le schermate restano in `e2e-risultati/schermate` (fuori da git): guardarle quando si tocca
l'interfaccia. Gira nel job Windows della CI, che le allega come artefatto.

Il **contratto dei canali** sta in `src/shared/canali.ts`: `Canali` (firma di ogni canale) e
`MAPPA_API` (metodo di `window.api` → canale). Da lì si ricavano il tipo `Api` (in `types.ts`, più
`ApiExtra` per ciò che non è una chiamata) e il ponte, che costruisce `window.api` dalla mappa. In
`ipc.ts` `handle()` accetta solo canali del contratto con gli argomenti giusti (`handleConFinestra`
per chi deve sapere la finestra), e all'avvio controlla che ogni canale abbia il gestore. Funzione
nuova = firma in `Canali` + voce in `MAPPA_API` + gestore.

La finestra principale gira nel **sandbox** con il ponte `src/preload/index.ts` (un file solo,
importa da Electron solo `contextBridge` e `ipcRenderer`): il ponte non può importare moduli di
Node. La CSP sta in `electron.vite.config.ts` e si scrive solo nella build; una risorsa nuova
caricata da fuori (font, immagini, script) va dichiarata lì, e `e2e/protezioni.spec.ts` lo controlla.

## Release
1. Aggiornare `version` in `package.json` e la sezione novità nel `README.md`. Se la versione porta
   migrazioni nuove, aggiungere una riga a `test/migrazioni-rilasciate.json` (versione, quante
   migrazioni, impronta: si ricava come nel test `test/migrazioni.test.ts`): da quel momento non si
   toccano più, e il test lo fa rispettare.
2. `git commit`, `git push`, poi `git tag vX.Y.Z && git push --tags`.
3. GitHub Actions (`.github/workflows/release.yml`) compila l'installer Windows e lo pubblica
   nei Releases in ~3 minuti. Poi `gh release edit vX.Y.Z --notes "..."` con le note in italiano.
4. L'utente finale scarica sempre da `.../releases/latest`; installando sopra, i dati restano.

## Flusso di lavoro in due
- `main` è sempre funzionante e rilasciabile: le release si taggano solo da `main`.
- Modifiche piccole: direttamente su `main`. Lavori grossi: branch `feature/nome`, poi merge
  in `main` quando `npm run typecheck` è verde.
- Prima di iniziare `git pull`; prima di pushare `npm run typecheck`. Messaggi di commit in italiano,
  al presente, che descrivono il "cosa" per l'utente (es. "Diario: menu download PDF/Word").
- A ogni push GitHub Actions (`.github/workflows/ci.yml`) esegue typecheck, prove e build su
  Linux, e le prove più `smoke:ripristino` su Windows: se il badge è rosso, non rilasciare
  finché non è verde.
