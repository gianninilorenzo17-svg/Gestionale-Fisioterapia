// I questionari e i protocolli consigliati per una patologia: si spuntano in
// Configurazione e per i suoi pazienti sono i primi da scegliere.
import { test, expect } from '@playwright/test'
import { join } from 'node:path'
import { avvia, creaArchivio, FOTO, vaiA } from './app'

test('consigliati: si spuntano sulla patologia e si trovano sul paziente', async () => {
  const prova = await avvia()
  try {
    const { pagina } = prova
    await creaArchivio(pagina)
    await pagina.evaluate(async () => {
      const api = window.api
      const pat = await api.patologie.create('Ricostruzione LCA')
      const spalla = await api.patologie.create('Cuffia dei rotatori')
      await api.distretti.create('Ginocchio')
      const cat = await api.questionariCategorie.create('Ginocchio prova')
      for (const n of ['IKDC prova', 'KOOS prova', 'ACL-RSI prova']) await api.questionari.create(n, cat)
      await api.screening.create('RTP calcio prova', 'Calcio')
      await api.screening.create('Arto superiore prova', 'Pallavolo')
      const anagrafica = {
        data_nascita: null, codice_fiscale: null, telefono: null, email: null, lavoro: null, inviato_da: null,
        sport: null, diagnosi: null, tipo_intervento: null, data_intervento: null, precauzioni: null,
        fase_corrente_id: null, gruppo_id: null, arto_operato: null
      }
      await api.pazienti.create({ ...anagrafica, nome: 'Luca', cognome: 'Rossi', patologia_id: pat })
      await api.pazienti.create({ ...anagrafica, nome: 'Anna', cognome: 'Bianchi', patologia_id: spalla })
    })

    await vaiA(pagina, 'Configurazione')
    await pagina.getByRole('button', { name: 'Patologie e fasi', exact: true }).click()
    await pagina.getByText('Ricostruzione LCA', { exact: true }).first().click()
    await pagina.getByText('Questionari consigliati (0)').click()
    await pagina.getByLabel('IKDC prova').check()
    await pagina.getByLabel('ACL-RSI prova').check()
    await expect(pagina.getByText('Questionari consigliati (2)')).toBeVisible()
    await pagina.getByText('Protocolli di screening consigliati (0)').click()
    await pagina.getByLabel('Calcio · RTP calcio prova').check()
    await pagina.screenshot({ path: join(FOTO, '80-consigliati-patologia.png'), fullPage: true })

    // Sul paziente: i consigliati sono in cima, un clic e si compila.
    await vaiA(pagina, 'Pazienti')
    await pagina.getByText('Rossi Luca').first().click()
    await pagina.getByRole('button', { name: 'Clinica', exact: true }).click()
    await pagina.locator('.indice-sezioni, nav').getByRole('button', { name: /^Questionari/ }).first().click()
    await pagina.getByRole('button', { name: 'Compila', exact: true }).click()
    const proposti = pagina.locator('.scelte-questionari.consigliati button')
    await expect(proposti).toHaveText(['IKDC prova', 'ACL-RSI prova'], { useInnerText: true })
    await expect(pagina.getByText('Oppure scegli la categoria')).toBeVisible()
    await pagina.screenshot({ path: join(FOTO, '81-consigliati-questionari.png') })
    await pagina.getByRole('button', { name: 'Annulla', exact: true }).click()

    // Screening: l'unico consigliato e' gia' scelto, e cambiando paziente si toglie.
    await vaiA(pagina, 'Return To Play')
    await pagina.getByRole('button', { name: 'Nuovo screening' }).first().click()
    const menu = (nome: string) =>
      pagina.locator('.modal-nuovo-screening label', { hasText: nome }).locator('.menu-scelta-bottone')
    const scegli = async (nome: string, voce: string): Promise<void> => {
      await menu(nome).click()
      await pagina.locator('.menu-scelta-popup').getByRole('button', { name: voce }).click()
    }
    await scegli('Paziente', 'Rossi Luca')
    await expect(menu('Protocollo')).toContainText('RTP calcio prova')
    await menu('Protocollo').click()
    await expect(pagina.locator('.menu-scelta-popup')).toContainText('Calcio · RTP calcio prova (consigliato)')
    await pagina.screenshot({ path: join(FOTO, '82-consigliati-screening.png') })
    await menu('Protocollo').click()
    await scegli('Paziente', 'Bianchi Anna')
    await expect(menu('Protocollo')).toContainText('scegli')
    // scelto a mano, resta anche cambiando paziente
    await scegli('Protocollo', 'Pallavolo · Arto superiore prova')
    await scegli('Paziente', 'Rossi Luca')
    await expect(menu('Protocollo')).toContainText('Arto superiore prova')
    expect(prova.errori, 'errori nella console').toEqual([])
  } finally {
    await prova.chiudi()
  }
})
