// Come si scrive la dose nella scheda che si mostra al paziente.
//
// Tre stili: «bolle» (la dose a frase, con carico e recupero in due etichette
// a contorno; il nome interno e' rimasto quello di prima, cosi' chi l'aveva
// scelto non deve rifare niente), «caselle» (quattro caselle bianche fisse:
// Serie, Rip., Carico, Recupero) e «tabella» (una tabella per sezione, con
// l'intestazione scritta una volta sola). Si sceglie in Impostazioni > Aspetto, e per la scheda
// SENZA immagini e quella CON immagini la scelta e' indipendente.
//
// Come il tema (vedi temi.ts) lo scelto e' ricordato in impostazioni.json e il
// processo principale lo scrive qui all'avvio e a ogni cambio: i generatori dei
// documenti non dipendono da Electron e lo leggono da qui.

export type StileScheda = 'bolle' | 'caselle' | 'tabella'
export type QualeScheda = 'senza' | 'con'

export const STILI_SCHEDA: { valore: StileScheda; etichetta: string }[] = [
  { valore: 'bolle', etichetta: 'Frase ed etichette' },
  { valore: 'caselle', etichetta: 'Caselle bianche' },
  { valore: 'tabella', etichetta: 'Tabella' }
]

export function stileValido(v: unknown): StileScheda {
  return v === 'caselle' || v === 'tabella' ? v : 'bolle'
}

const corrente: Record<QualeScheda, StileScheda> = { senza: 'bolle', con: 'bolle' }

export function impostaStileCorrente(quale: QualeScheda, stile: unknown): void {
  corrente[quale] = stileValido(stile)
}

export function stileScheda(quale: QualeScheda): StileScheda {
  return corrente[quale]
}
