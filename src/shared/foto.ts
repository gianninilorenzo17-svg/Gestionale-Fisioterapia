// La forma delle foto degli esercizi: la stessa del riquadro delle schede (4:3),
// cosi' sulla carta escono tutte grandi uguali.

export const FOTO_LARGHEZZA = 960
export const FOTO_ALTEZZA = 720

// Larghezza e altezza di un PNG o JPEG scritto come data URL; null se non si capisce.
export function misureImmagine(dataUrl: string): { larghezza: number; altezza: number } | null {
  const virgola = dataUrl.indexOf(',')
  if (virgola < 0) return null
  let b: string
  try {
    b = atob(dataUrl.slice(virgola + 1))
  } catch {
    return null
  }
  const byte = (i: number): number => b.charCodeAt(i)
  const due = (i: number): number => byte(i) * 256 + byte(i + 1)
  // PNG: le misure sono nel primo blocco, subito dopo la firma.
  if (b.startsWith('\x89PNG') && b.length >= 24) {
    return { larghezza: due(16) * 65536 + due(18), altezza: due(20) * 65536 + due(22) }
  }
  // JPEG: si saltano i blocchi fino a quello che descrive il fotogramma (SOF).
  if (byte(0) !== 0xff || byte(1) !== 0xd8) return null
  let i = 2
  while (i + 9 < b.length && byte(i) === 0xff) {
    const tipo = byte(i + 1)
    if (tipo >= 0xc0 && tipo <= 0xcf && tipo !== 0xc4 && tipo !== 0xc8 && tipo !== 0xcc) {
      return { larghezza: due(i + 7), altezza: due(i + 5) }
    }
    i += 2 + due(i + 2)
  }
  return null
}

export function fotoDaSistemare(dataUrl: string): boolean {
  const m = misureImmagine(dataUrl)
  if (!m || !m.altezza) return false
  return Math.abs(m.larghezza / m.altezza - FOTO_LARGHEZZA / FOTO_ALTEZZA) > 0.02
}
