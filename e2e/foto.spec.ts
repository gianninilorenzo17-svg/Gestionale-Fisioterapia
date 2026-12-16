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
      c.width = c.height = 500
      const g = c.getContext('2d')!
      g.fillStyle = '#789'
      g.fillRect(0, 0, 500, 500)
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
    await pagina.screenshot({ path: join(FOTO, '91-foto-ritaglio.png') })
    await pagina.getByRole('button', { name: 'Usa questa foto' }).click()
    await expect(pagina.locator('.avviso-foto')).toHaveCount(0)
    expect(prova.errori, 'errori nella console').toEqual([])
  } finally {
    await prova.chiudi()
  }
})
