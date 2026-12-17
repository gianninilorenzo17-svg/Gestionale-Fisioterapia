import { useRef, useState } from 'react'
import Modale from './Modale'
import { FOTO_ALTEZZA, FOTO_LARGHEZZA } from '../../../shared/foto'

// Ritaglio con la forma del riquadro delle schede (4:3). Si vede tutta la foto
// e sopra un rettangolo che si sposta e si ingrandisce: quello che sta dentro
// e' quello che esce sulla scheda, mostrato anche nell'anteprima accanto. In
// alternativa si tiene la foto intera, con il bianco intorno. Alla conferma si
// disegna la scelta su un canvas a risoluzione fissa.
const FORMA = FOTO_LARGHEZZA / FOTO_ALTEZZA
const AREA_LARGA = 400 // spazio per la foto a schermo, in pixel CSS
const ANTEPRIMA = 150 // larghezza dell'anteprima

interface Props {
  src: string
  titolo?: string
  onConferma: (dataUrlRitagliata: string) => void
  onAnnulla: () => void
  // Cliccando fuori dal riquadro si annulla il ritaglio, ma non ci si ferma
  // li': e' lo stesso gesto di cliccare fuori dalla finestra sotto, e deve
  // chiuderla (salvando) come farebbe lei. Il pulsante "Annulla" invece
  // annulla solo il ritaglio, restando nella finestra sotto a modificare
  // altro.
  onCliccaFuori?: () => void
}

// Il rettangolo, in pixel della foto; l'altezza viene dalla forma.
type Riquadro = { x: number; y: number; w: number }

// Cosa si sta trascinando: tutto il rettangolo, o un angolo (allora resta fermo
// il punto opposto e si va nelle direzioni dx, dy).
type Presa =
  | { tipo: 'sposta'; scartoX: number; scartoY: number }
  | { tipo: 'angolo'; fermoX: number; fermoY: number; dx: number; dy: number }

const ANGOLI = [
  { nome: 'no', dx: -1, dy: -1 },
  { nome: 'ne', dx: 1, dy: -1 },
  { nome: 'so', dx: -1, dy: 1 },
  { nome: 'se', dx: 1, dy: 1 }
]

const fra = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v))

export default function RitaglioImmagine({
  src,
  titolo,
  onConferma,
  onAnnulla,
  onCliccaFuori
}: Props): React.JSX.Element {
  const imgRef = useRef<HTMLImageElement>(null)
  const areaRef = useRef<HTMLDivElement>(null)
  const [foto, setFoto] = useState<{ w: number; h: number } | null>(null)
  const [intera, setIntera] = useState(false)
  const [r, setR] = useState<Riquadro>({ x: 0, y: 0, w: 0 })
  const presa = useRef<Presa | null>(null)

  // a finestra bassa la foto si rimpicciolisce, cosi' i pulsanti restano in vista
  const areaAlta = fra(window.innerHeight - 430, 180, 340)
  const scala = foto ? Math.min(AREA_LARGA / foto.w, areaAlta / foto.h) : 1
  // il rettangolo piu' grande che sta nella foto, e il piu' piccolo che si concede
  const massimo = foto ? Math.min(foto.w, foto.h * FORMA) : 0
  const minimo = massimo / 4

  const dentro = (n: Riquadro): Riquadro => {
    if (!foto) return n
    const w = fra(n.w, minimo, massimo)
    return { w, x: fra(n.x, 0, foto.w - w), y: fra(n.y, 0, foto.h - w / FORMA) }
  }

  const alCaricamento = (): void => {
    const img = imgRef.current
    if (!img) return
    const w = img.naturalWidth
    const h = img.naturalHeight
    const largo = Math.min(w, h * FORMA)
    setFoto({ w, h })
    setR({ w: largo, x: (w - largo) / 2, y: (h - largo / FORMA) / 2 })
  }

  // Ingrandisce o rimpicciolisce tenendo fermo il centro (rotellina).
  const ridimensiona = (fattore: number): void =>
    setR((v) => {
      const w = fra(v.w * fattore, minimo, massimo)
      return dentro({ w, x: v.x + (v.w - w) / 2, y: v.y + (v.w - w) / FORMA / 2 })
    })

  const punto = (e: React.PointerEvent): { x: number; y: number } => {
    const b = areaRef.current!.getBoundingClientRect()
    return { x: (e.clientX - b.left) / scala, y: (e.clientY - b.top) / scala }
  }

  const alPuntatoreGiu = (e: React.PointerEvent<HTMLDivElement>): void => {
    if (!foto || intera) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const p = punto(e)
    const angolo = ANGOLI.find((a) => a.nome === (e.target as HTMLElement).dataset.angolo)
    if (angolo) {
      presa.current = {
        tipo: 'angolo',
        fermoX: angolo.dx > 0 ? r.x : r.x + r.w,
        fermoY: angolo.dy > 0 ? r.y : r.y + r.w / FORMA,
        dx: angolo.dx,
        dy: angolo.dy
      }
      return
    }
    const sopra = p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.w / FORMA
    // cliccando fuori il rettangolo va li'
    const n = sopra ? r : dentro({ w: r.w, x: p.x - r.w / 2, y: p.y - r.w / FORMA / 2 })
    setR(n)
    presa.current = { tipo: 'sposta', scartoX: p.x - n.x, scartoY: p.y - n.y }
  }

  const alPuntatoreMuovi = (e: React.PointerEvent<HTMLDivElement>): void => {
    const t = presa.current
    if (!t || !foto) return
    const p = punto(e)
    if (t.tipo === 'sposta') {
      setR((v) => dentro({ w: v.w, x: p.x - t.scartoX, y: p.y - t.scartoY }))
      return
    }
    const spazioX = t.dx > 0 ? foto.w - t.fermoX : t.fermoX
    const spazioY = t.dy > 0 ? foto.h - t.fermoY : t.fermoY
    const voluto = Math.max((p.x - t.fermoX) * t.dx, (p.y - t.fermoY) * t.dy * FORMA)
    const w = fra(voluto, minimo, Math.min(spazioX, spazioY * FORMA))
    setR({ w, x: t.dx > 0 ? t.fermoX : t.fermoX - w, y: t.dy > 0 ? t.fermoY : t.fermoY - w / FORMA })
  }

  const alPuntatoreSu = (): void => {
    presa.current = null
  }

  const conferma = (): void => {
    const img = imgRef.current
    if (!img || !foto) return
    const canvas = document.createElement('canvas')
    canvas.width = FOTO_LARGHEZZA
    canvas.height = FOTO_ALTEZZA
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, FOTO_LARGHEZZA, FOTO_ALTEZZA)
    ctx.imageSmoothingQuality = 'high'
    if (intera) {
      const k = Math.min(FOTO_LARGHEZZA / foto.w, FOTO_ALTEZZA / foto.h)
      const w = foto.w * k
      const h = foto.h * k
      ctx.drawImage(img, (FOTO_LARGHEZZA - w) / 2, (FOTO_ALTEZZA - h) / 2, w, h)
    } else {
      ctx.drawImage(img, r.x, r.y, r.w, r.w / FORMA, 0, 0, FOTO_LARGHEZZA, FOTO_ALTEZZA)
    }
    onConferma(canvas.toDataURL('image/jpeg', 0.85))
  }

  // Clic fuori (e Invio) qui annullano solo il ritaglio, non lo confermano:
  // e' lo stesso gesto di cliccare fuori dalla finestra sotto, e la cascina
  // fino a chiuderla salvando come farebbe lei (onCliccaFuori). Confermare un
  // ritaglio non ancora sistemato con un clic o un Invio finiti li' per
  // sbaglio sarebbe piu' rischioso che annullarlo.
  const annullaECascata = (): void => {
    onAnnulla()
    onCliccaFuori?.()
  }

  const k = r.w ? ANTEPRIMA / r.w : 0

  return (
    <Modale onConferma={annullaECascata}>
      <h3>{titolo ?? 'Ritaglia la foto'}</h3>
      <div className="ritaglio-modi">
        <button className={intera ? '' : 'attivo'} aria-pressed={!intera} onClick={() => setIntera(false)}>
          <b>Ritaglia un pezzo</b>
          <span>riempie tutto il riquadro</span>
        </button>
        <button className={intera ? 'attivo' : ''} aria-pressed={intera} onClick={() => setIntera(true)}>
          <b>Tieni la foto intera</b>
          <span>con il bianco ai lati</span>
        </button>
      </div>
      <p className="modal-testo">
        {intera
          ? 'La foto resta tutta: non c’è niente da spostare.'
          : 'Trascina il rettangolo sulla parte che vuoi tenere e tira un angolo per farlo più grande o più piccolo.'}
      </p>
      <div className="ritaglio-banco">
        <div
          ref={areaRef}
          className={intera ? 'ritaglio-area intera' : 'ritaglio-area'}
          style={foto ? { width: foto.w * scala, height: foto.h * scala } : { width: AREA_LARGA, height: areaAlta }}
          onWheel={(e) => !intera && ridimensiona(e.deltaY > 0 ? 0.93 : 1 / 0.93)}
          onPointerDown={alPuntatoreGiu}
          onPointerMove={alPuntatoreMuovi}
          onPointerUp={alPuntatoreSu}
          onPointerCancel={alPuntatoreSu}
        >
          <img ref={imgRef} src={src} alt="" draggable={false} onLoad={alCaricamento} />
          {foto && !intera && (
            <div
              className="ritaglio-riquadro"
              style={{ left: r.x * scala, top: r.y * scala, width: r.w * scala, height: (r.w / FORMA) * scala }}
            >
              {ANGOLI.map((a) => (
                <i key={a.nome} data-angolo={a.nome} className={a.nome} />
              ))}
            </div>
          )}
        </div>
        <figure className="ritaglio-anteprima">
          <div style={{ width: ANTEPRIMA, height: ANTEPRIMA / FORMA }}>
            {foto && (
              <img
                src={src}
                alt=""
                className={intera ? 'intera' : ''}
                style={intera ? undefined : { width: foto.w * k, left: -r.x * k, top: -r.y * k }}
              />
            )}
          </div>
          <figcaption>Così esce sulla scheda</figcaption>
        </figure>
      </div>
      <div className="modal-actions">
        <button onClick={onAnnulla}>Annulla</button>
        <button className="primary" disabled={!foto} onClick={conferma}>
          Usa questa foto
        </button>
      </div>
    </Modale>
  )
}
