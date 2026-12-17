import type { ArgomentoGuida } from '../modello'

export const esercizi: ArgomentoGuida = {
  id: 'esercizi',
  titolo: 'Esercizi in libreria',
  breve: 'Categoria, una gamba o due, varianti più facili e più difficili',
  parole: [
    'monopodalico',
    'una gamba',
    'singola gamba',
    'variante',
    'archivia',
    'distretto',
    'cluster',
    'rir',
    'nuovo esercizio',
    'nome alternativo',
    'inglese',
    'cercare',
    'valori di default',
    'sport',
    'sport specifico',
    'pallavolo',
    'calcio'
  ],
  blocchi: [
    {
      titolo: 'A cosa serve la libreria?',
      elementi: [
        'È l’elenco degli esercizi che poi metti nelle sedute.',
        'Ogni esercizio ha i suoi valori di partenza, dice se si fa a una gamba o a due e può avere delle varianti.'
      ]
    },
    {
      titolo: 'Come creo un esercizio?',
      elementi: [
        {
          passi: [
            'Vai in [[Configurazione > Libreria esercizi > Esercizi]].',
            'Premi **Nuovo esercizio**.',
            'Scrivi il **Nome** e scegli la **Categoria**. Nello stesso campo trovi anche i distretti (per esempio Quadricipite).',
            'Scegli il **Tipo (per la dose)**: Rinforzo, Pliometria estensiva, Pliometria intensiva o Non conta.',
            'In **Gambe** scegli **Due**, **A scelta in seduta** (squat, affondi…) o **Sempre una** (single leg hop…).',
            'Scrivi **Serie**, **Ripetizioni**, **Carico** e **Recupero**.',
            'Premi **Salva**. Anche un clic fuori dalla finestra salva.'
          ]
        },
        '**Cluster per serie** e **RIR** compaiono solo se la categoria li prevede.'
      ]
    },
    {
      titolo: 'A cosa servono il nome alternativo e lo sport?',
      elementi: [
        'Solo a ritrovare l’esercizio. Sulla scheda e nei documenti non escono.',
        {
          punti: [
            '**Nome alternativo**: di solito il nome in inglese.',
            '**Sport**: se sono più di uno, separali con una virgola. Sotto la casella ci sono quelli già usati.'
          ]
        }
      ]
    },
    {
      titolo: 'Come cerco gli esercizi di uno sport?',
      elementi: [
        'Nella ricerca scrivi lo sport, per esempio **pallavolo**.',
        'Per restringere aggiungi un’altra parola: **pallavolo salto**.',
        'Funziona in seduta, in Libreria e nelle progressioni.'
      ]
    },
    {
      titolo: 'Come aggiungo una variante?',
      elementi: [
        'Una variante è lo stesso esercizio fatto in modo più facile o più difficile.',
        {
          passi: [
            'In [[Configurazione > Libreria esercizi > Esercizi]] apri l’esercizio con la matita.',
            'In fondo premi **Aggiungi una variante** e scrivi il nome.',
            'Mettile in ordine con le frecce: la più facile in alto.',
            'Se vuoi, aggiungi la sua foto con l’icona dell’immagine. Senza, vale quella dell’esercizio.',
            'Premi **Salva**.'
          ]
        }
      ]
    },
    {
      titolo: 'Cosa vedo in seduta e sulla scheda?',
      elementi: [
        {
          punti: [
            'Esercizio **A scelta**: un bottoncino passa da **Bipodalico** a **Monopodalico**. Sulla scheda si legge quale dei due.',
            'Esercizio con varianti: scegli dal menu **normale ▾**. La variante si legge sotto il nome.',
            'Con **normale** non si scrive niente.'
          ]
        }
      ]
    },
    {
      titolo: 'Come ritaglio una foto?',
      elementi: [
        'Il ritaglio si apre da solo quando scegli la foto.',
        {
          punti: [
            '**Ritaglia un pezzo**: sposta il riquadro sulla parte da tenere e tira un angolo per cambiarne la misura.',
            '**Tieni la foto intera**: resta tutta, con il bianco ai lati.'
          ]
        },
        'Accanto vedi come uscirà sulla scheda.'
      ]
    },
    {
      titolo: 'Dove sistemo le foto da ritagliare?',
      elementi: [
        'Vai in [[Configurazione > Libreria esercizi > Esercizi]].',
        'Se c’è l’avviso **foto da ritagliare**, premi **Vedi quali** e poi **Ritaglia** accanto a ogni foto.'
      ]
    },
    {
      titolo: 'Cosa succede se rinomino una variante?',
      elementi: [
        'Le sedute già fatte tengono il nome di prima e mostrano la foto dell’esercizio.'
      ]
    },
    {
      titolo: 'Perché non riesco a togliere una variante?',
      elementi: ['È usata in uno step di una progressione (vedi **Progressioni a step**).']
    },
    {
      titolo: 'Come tolgo un esercizio?',
      elementi: [
        'Premi **Togli dall’elenco**: si archivia e le sedute restano.',
        'Per rivederlo accendi **Archiviati**.',
        'Un esercizio già usato in una seduta non si può eliminare.'
      ]
    }
  ]
}
