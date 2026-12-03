// Il colore di una sezione della scheda del paziente (a schermo e nel PDF): e'
// quello del suo obiettivo, lo stesso della dose. Le sezioni che non contano
// (riscaldamento, defaticamento...) sono grigie. Alle sedute senza obiettivo
// salvato si risponde con quello che dice il nome.
import type { ObiettivoSezione } from './dose'
import { obiettivoDaNome } from './dose-partenza'

export type ColoreSezione = Exclude<ObiettivoSezione, 'non_conta'> | 'grigio'

export function coloreSezione(nome: string, obiettivo?: ObiettivoSezione | null): ColoreSezione {
  const o = obiettivo ?? obiettivoDaNome(nome)
  return o == null || o === 'non_conta' ? 'grigio' : o
}
