// Lanciatore della prova del ripristino (scripts/smoke-ripristino.ts).
//
// Questa prova, a differenza dello smoke, ha bisogno delle vere funzioni di
// Electron (app.getPath, app.setPath): ci passano le impostazioni, e da li' la
// cartella dati e quella delle copie. Quindi non si puo' avviare ne' con Node
// ne' con Electron-come-Node (ELECTRON_RUN_AS_NODE=1), dove "electron" non e'
// l'app ma solo un percorso: serve Electron avviato per davvero.
//
// Lo stesso file fa due mestieri:
//  - avviato con Node, prepara la cartella temporanea, riavvia se stesso dentro
//    a Electron e alla fine la cancella (da dentro non si riesce: finche' e'
//    acceso, Electron tiene aperta la sua cache in userData);
//  - dentro a Electron, prepara le cartelle finte ed esegue la prova.
const electron = require('electron')
const { mkdtempSync, mkdirSync, rmSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join } = require('node:path')

if (typeof electron === 'string') {
  // Siamo sotto Node: si riavvia dentro a Electron. La variabile
  // ELECTRON_RUN_AS_NODE va tolta davvero (non messa a undefined): se
  // l'ambiente ce l'ha gia', Electron partirebbe di nuovo come Node.
  const { spawnSync } = require('node:child_process')
  const env = { ...process.env }
  delete env.ELECTRON_RUN_AS_NODE
  const base = mkdtempSync(join(tmpdir(), 'riab-ripristino-'))
  env.RIAB_PROVA_DIR = base
  const esito = spawnSync(electron, [__filename], { stdio: 'inherit', env })
  try {
    rmSync(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
  } catch (e) {
    console.error(`Cartella della prova non cancellata: ${base}`, e)
  }
  process.exit(esito.status ?? 1)
} else {
  // Siamo dentro a Electron. Tutto va dirottato in una cartella temporanea
  // PRIMA di caricare i moduli dell'app: impostazioni.ts legge il suo file
  // gia' al caricamento, e i dati veri non devono essere sfiorati.
  const base = process.env.RIAB_PROVA_DIR
  if (!base) {
    console.error('Manca la cartella di prova: avviare con npm run smoke:ripristino.')
    process.exit(1)
  }
  for (const nome of ['userData', 'documenti']) mkdirSync(join(base, nome), { recursive: true })
  electron.app.setPath('userData', join(base, 'userData'))
  electron.app.setPath('documents', join(base, 'documenti'))

  try {
    require('tsx/cjs') // per poter caricare i file TypeScript dell'app
    require('./smoke-ripristino.ts')
  } catch (e) {
    console.error(e)
    electron.app.exit(1)
  }
}
