// Come si scrive un esercizio con la sua variante, in un posto solo.
//
// "Equilibrio monopodalico" da solo e' l'esercizio normale; con una variante
// diventa "Equilibrio monopodalico — con conteggio all'indietro". Sta in
// `shared` perche' lo usano l'interfaccia e i documenti (che girano nel
// processo principale e non possono importare niente di React).

export function nomeConVariante(nome: string, variante: string | null | undefined): string {
  const v = (variante ?? '').trim()
  return v === '' ? nome : `${nome} — ${v}`
}

// Un esercizio risponde a una ricerca col suo nome o con il nome alternativo
// (di solito l'inglese). `ricerca` e' gia' in minuscolo e senza spazi ai lati.
// Il nome alternativo serve solo qui: sulla scheda si scrive sempre `nome`.
export function esercizioCorrisponde(
  e: { nome: string; nome_alternativo?: string | null },
  ricerca: string
): boolean {
  return (
    e.nome.toLowerCase().includes(ricerca) ||
    (e.nome_alternativo ?? '').toLowerCase().includes(ricerca)
  )
}

// Gli sport di un esercizio, scritti in un campo solo e separati da virgola:
// senza spazi di troppo e senza ripetizioni.
export function elencoSport(testo: string | null | undefined): string[] {
  const visti = new Map<string, string>()
  for (const pezzo of (testo ?? '').split(',')) {
    const s = pezzo.trim().replace(/\s+/g, ' ')
    if (s !== '' && !visti.has(s.toLowerCase())) visti.set(s.toLowerCase(), s)
  }
  return [...visti.values()]
}

// La ricerca per sport: "pallavolo", oppure "pallavolo salto" per restringere.
// Almeno una parola (di tre lettere o piu') deve essere l'inizio di una parola
// dello sport; le altre si cercano nello sport, nei nomi o nella categoria.
export function corrispondePerSport(
  e: { nome: string; nome_alternativo?: string | null; sport?: string | null },
  categoria: string,
  ricerca: string
): boolean {
  const sport = elencoSport(e.sport).flatMap((s) => s.toLowerCase().split(' '))
  if (sport.length === 0) return false
  const resto = `${e.nome} ${e.nome_alternativo ?? ''} ${categoria}`.toLowerCase()
  const parole = ricerca.toLowerCase().split(/\s+/).filter(Boolean)
  const diSport = (p: string): boolean => sport.some((s) => s.startsWith(p))
  return parole.some((p) => p.length >= 3 && diSport(p)) && parole.every((p) => diSport(p) || resto.includes(p))
}

// Il nome di uno step di progressione: "Squat monopodalico — con conteggio".
export function nomeStep(
  nome: string,
  variante: string | null | undefined,
  monopodalico: number | null | undefined
): string {
  return nomeConVariante(nomeConMonopodalico(nome, monopodalico), variante)
}

// "Squat monopodalico": il segno messo in seduta si legge accanto al nome.
// A due gambe (il caso normale) non si scrive niente, e nemmeno per un
// esercizio che e' sempre a una gamba, dove il nome lo dice gia'.
export function nomeConMonopodalico(nome: string, monopodalico: number | null | undefined): string {
  return monopodalico === 1 ? `${nome} monopodalico` : nome
}
