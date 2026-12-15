import { useEffect, useRef, useState } from 'react'
import { ImageOff } from 'lucide-react'

// Le foto non viaggiano con l'elenco: ogni miniatura chiede la sua solo quando
// entra nello schermo, e la tiene in memoria per non chiederla due volte.
const memoria = new Map<number, string | null>()

export function dimenticaMiniature(): void {
  memoria.clear()
}

export default function MiniaturaEsercizio({
  esercizioId,
  nome,
  haImmagine
}: {
  esercizioId: number
  nome: string
  haImmagine: boolean
}): React.JSX.Element {
  const radice = useRef<HTMLDivElement>(null)
  const [src, setSrc] = useState<string | null>(memoria.get(esercizioId) ?? null)

  useEffect(() => {
    if (!haImmagine || memoria.has(esercizioId) || !radice.current) return
    let annullato = false
    const osserva = new IntersectionObserver(
      (voci) => {
        if (!voci.some((v) => v.isIntersecting)) return
        osserva.disconnect()
        window.api.esercizi
          .immagine(esercizioId)
          .then((d) => {
            memoria.set(esercizioId, d)
            if (!annullato) setSrc(d)
          })
          .catch(() => undefined)
      },
      { rootMargin: '200px' }
    )
    osserva.observe(radice.current)
    return () => {
      annullato = true
      osserva.disconnect()
    }
  }, [esercizioId, haImmagine])

  return (
    <div ref={radice} className={`miniatura-esercizio${haImmagine ? '' : ' senza'}`}>
      {src ? (
        <img src={src} alt={nome} />
      ) : haImmagine ? null : (
        <span title="Nessuna foto">
          <ImageOff size={22} />
          <small>Senza foto</small>
        </span>
      )}
    </div>
  )
}
