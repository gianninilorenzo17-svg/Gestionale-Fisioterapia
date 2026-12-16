import { useState } from 'react'
import { Crop, ImageIcon } from 'lucide-react'
import type { FotoDaSistemare as Foto } from '../../../shared/types'
import { errMsg } from '../lib'
import { toast, toastErrore } from './Toast'
import Modale from './Modale'
import RitaglioImmagine from './RitaglioImmagine'

// L'avviso in Libreria: quali foto non hanno la forma del riquadro delle schede,
// da ritagliare una alla volta.
export default function FotoDaSistemare({
  elenco,
  onSistemata
}: {
  elenco: Foto[]
  onSistemata: () => Promise<void>
}): React.JSX.Element | null {
  const [aperto, setAperto] = useState(false)
  const [inRitaglio, setInRitaglio] = useState<{ foto: Foto; src: string } | null>(null)

  const nomeDi = (f: Foto): string => (f.variante ? `${f.nome} — ${f.variante}` : f.nome)

  const apri = async (foto: Foto): Promise<void> => {
    try {
      const src = await window.api.esercizi.immagine(foto.esercizio_id, foto.variante)
      if (src) setInRitaglio({ foto, src })
    } catch (e) {
      toastErrore(errMsg(e))
    }
  }

  const salva = async (dataUrl: string): Promise<void> => {
    if (!inRitaglio) return
    const { foto } = inRitaglio
    try {
      await window.api.esercizi.setImmagine(foto.esercizio_id, dataUrl, foto.variante_id)
      setInRitaglio(null)
      toast(`Foto di ${nomeDi(foto)} sistemata.`)
      await onSistemata()
    } catch (e) {
      toastErrore(errMsg(e))
    }
  }

  if (elenco.length === 0) return null
  const quante = elenco.length === 1 ? '1 foto da ritagliare' : `${elenco.length} foto da ritagliare`

  return (
    <>
      <div className="avviso-foto">
        <ImageIcon size={18} />
        <span>
          <b>{quante}</b>: nelle schede dei pazienti escono di una misura diversa dalle altre.
        </span>
        <button onClick={() => setAperto(true)}>Vedi quali</button>
      </div>
      {aperto && !inRitaglio && (
        <Modale onConferma={() => setAperto(false)}>
          <h3>{quante}</h3>
          <ul className="elenco-foto">
            {elenco.map((f) => (
              <li key={`${f.esercizio_id}:${f.variante_id ?? ''}`}>
                <span>{nomeDi(f)}</span>
                <button onClick={() => void apri(f)}>
                  <Crop size={14} /> Ritaglia
                </button>
              </li>
            ))}
          </ul>
          <div className="modal-actions">
            <button className="primary" onClick={() => setAperto(false)}>
              Chiudi
            </button>
          </div>
        </Modale>
      )}
      {inRitaglio && (
        <RitaglioImmagine
          titolo={nomeDi(inRitaglio.foto)}
          src={inRitaglio.src}
          onConferma={(d) => void salva(d)}
          onAnnulla={() => setInRitaglio(null)}
        />
      )}
    </>
  )
}
