// Le foto degli esercizi hanno la forma del riquadro delle schede (4:3): quelle
// che non ce l'hanno si elencano in Libreria e si ritagliano.
import { test, expect } from '@playwright/test'
import { join } from 'node:path'
import { avvia, creaArchivio, FOTO, vaiA } from './app'

test('foto: avviso in Libreria, ritaglio e sparizione dall\'elenco', async () => {
  const prova = await avvia()
  try {
    const { pagina } = prova
    await creaArchivio(pagina)
    await pagina.evaluate(async () => {
      const api = window.api
      const categoria = await api.categorie.create('Mobilità foto')
      const c = document.createElement('canvas')
      c.width = 600
      c.height = 900
      const g = c.getContext('2d')!
      g.fillStyle = '#789'
      g.fillRect(0, 0, 600, 900)
      g.fillStyle = '#c63'
      g.beginPath()
      g.arc(300, 250, 120, 0, 7)
      g.fill()
      const id = await api.esercizi.create({
        nome: 'Rotazione dorsale in piedi con elastico', categoria_id: categoria, serie_default: null,
        cluster_default: null, ripetizioni_default: null, rir_default: null, carico_default: null,
        unita_carico: null, recupero_cluster_default: null, recupero_default: null, nota_tecnica: null,
        link: null, nome_alternativo: null, sport: null, gambe: 'due', tipo: null, varianti: []
      })
      await api.esercizi.setImmagine(id, c.toDataURL('image/png'))
    })

    await vaiA(pagina, 'Configurazione')
    await pagina.getByRole('button', { name: 'Libreria esercizi' }).click()
    await expect(pagina.locator('.avviso-foto')).toContainText('1 foto da ritagliare')
    await pagina.screenshot({ path: join(FOTO, '90-foto-avviso.png') })
    await pagina.getByRole('button', { name: 'Vedi quali' }).click()
    await pagina.getByRole('button', { name: 'Ritaglia' }).click()
    await expect(pagina.getByRole('button', { name: 'Usa questa foto' })).toBeEnabled()
    // il rettangolo si sposta e si rimpicciolisce tirando un angolo
    const riquadro = pagina.locator('.ritaglio-riquadro')
    const prima = (await riquadro.boundingBox())!
    await pagina.mouse.move(prima.x + prima.width - 8, prima.y + prima.height - 8)
    await pagina.mouse.down()
    await pagina.mouse.move(prima.x + prima.width * 0.6, prima.y + prima.height * 0.6, { steps: 5 })
    await pagina.mouse.up()
    const piccolo = (await riquadro.boundingBox())!
    expect(piccolo.width).toBeLessThan(prima.width * 0.75)
    expect(piccolo.width / piccolo.height).toBeCloseTo(4 / 3, 1)
    await pagina.mouse.move(piccolo.x + piccolo.width / 2, piccolo.y + piccolo.height / 2)
    await pagina.mouse.down()
    await pagina.mouse.move(piccolo.x + piccolo.width / 2 + 500, piccolo.y - 500, { steps: 5 })
    await pagina.mouse.up()
    // non esce dalla foto
    const area = (await pagina.locator('.ritaglio-area').boundingBox())!
    const spostato = (await riquadro.boundingBox())!
    expect(spostato.x + spostato.width).toBeLessThanOrEqual(area.x + area.width + 1)
    expect(spostato.y).toBeGreaterThanOrEqual(area.y - 1)
    await pagina.screenshot({ path: join(FOTO, '91-foto-ritaglio.png') })
    await pagina.getByRole('button', { name: /Tieni la foto intera/ }).click()
    await expect(riquadro).toHaveCount(0)
    await pagina.screenshot({ path: join(FOTO, '92-foto-intera.png') })
    await pagina.getByRole('button', { name: 'Usa questa foto' }).click()
    await expect(pagina.locator('.avviso-foto')).toHaveCount(0)
    expect(prova.errori, 'errori nella console').toEqual([])
  } finally {
    await prova.chiudi()
  }
})
