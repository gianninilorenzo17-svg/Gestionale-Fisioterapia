import { useEffect, type RefObject } from 'react'

// Le fasce di linguette scorrono senza barra (vedi stili/02-struttura.css). Per
// scorrerle con il mouse: la rotellina, sopra la fascia, la muove di lato.
export function useBarraAScomparsa(fascia: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const el = fascia.current
    if (!el) return
    const rotellina = (e: WheelEvent): void => {
      // niente da scorrere, o gesto gia' di lato (touchpad): fa da se'
      if (el.scrollWidth <= el.clientWidth || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return
      e.preventDefault()
      el.scrollLeft += e.deltaY
    }
    el.addEventListener('wheel', rotellina, { passive: false })
    // Una voce tagliata dal bordo non si mostra: niente mezze lettere. Compare
    // intera appena scorrendo ci sta tutta.
    const bordo = new IntersectionObserver(
      (voci) => {
        for (const v of voci) v.target.classList.toggle('a-meta', v.intersectionRatio < 0.98)
      },
      { root: el, threshold: [0, 0.98] }
    )
    for (const voce of el.children) bordo.observe(voce)
    return () => {
      el.removeEventListener('wheel', rotellina)
      bordo.disconnect()
    }
  }, [fascia])
}
