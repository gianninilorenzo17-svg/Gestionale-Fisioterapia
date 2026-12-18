// I compiti della home della guida («Cosa vuoi fare?», «Se qualcosa non va»):
// ognuno rimanda a una domanda precisa di un argomento, che si apre da sola.
// `argomento` e `blocco` devono esistere in contenuti.ts: lo controlla test/guida.test.ts.

export interface CompitoGuida {
  icona: string
  titolo: string
  breve?: string
  argomento: string // id dell'argomento
  blocco: string // titolo del blocco da aprire
}

export const COSA_VUOI_FARE: CompitoGuida[] = [
  {
    icona: '💾',
    titolo: 'Fare o ripristinare una copia',
    breve: 'Copie di sicurezza, chiavetta, OneDrive',
    argomento: 'dati',
    blocco: 'Le copie di sicurezza'
  },
  {
    icona: '🦵',
    titolo: 'Aggiungere una variante a un esercizio',
    breve: 'Per esempio normale o con stimolo cognitivo',
    argomento: 'esercizi',
    blocco: 'Come aggiungo una variante?'
  },
  {
    icona: '🖼️',
    titolo: 'Ritagliare una foto',
    breve: 'Ritaglio e foto già caricate da sistemare',
    argomento: 'esercizi',
    blocco: 'Come ritaglio una foto?'
  },
  {
    icona: '📈',
    titolo: 'Programmare una progressione',
    breve: 'La scala a step e il collegamento alla fase',
    argomento: 'progressioni',
    blocco: 'Come si costruisce la scala'
  },
  {
    icona: '⚖️',
    titolo: 'Impostare la dose settimanale',
    breve: 'Modelli, minimi, assegnarli alle fasi',
    argomento: 'dose',
    blocco: 'I modelli e le fasi'
  },
  {
    icona: '🧪',
    titolo: 'Importare un test della pedana',
    breve: 'File .pedana.json, abbinare il paziente',
    argomento: 'pedana',
    blocco: 'Come si importa un file'
  }
]

export const SE_QUALCOSA_NON_VA: CompitoGuida[] = [
  {
    icona: '🔑',
    titolo: 'Ho dimenticato la password',
    argomento: 'dati',
    blocco: 'La chiave di recupero'
  },
  {
    icona: '💻',
    titolo: 'Ho cambiato o rotto il computer',
    argomento: 'dati',
    blocco: 'Se il computer si rompe'
  },
  {
    icona: '🗑',
    titolo: 'Ho eliminato qualcosa per sbaglio',
    argomento: 'dati',
    blocco: 'Il cestino'
  },
  {
    icona: '🦵',
    titolo: 'Non riesco a togliere una variante',
    argomento: 'esercizi',
    blocco: 'Perché non riesco a togliere una variante?'
  }
]
