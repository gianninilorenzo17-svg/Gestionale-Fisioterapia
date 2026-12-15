// Le prove automatiche dentro al runtime dell'app.
//
// Vitest gira dentro Electron avviato come Node: stesso motore, stessa
// crittografia e stesso modulo SQLite del programma vero. Funziona anche con
// l'app aperta. Gli argomenti passano a Vitest, per esempio
//   npm test -- cestino        (solo i file che contengono "cestino")
//   npm test -- --watch        (riparte a ogni modifica)
import { spawnSync } from 'node:child_process'
import electron from 'electron'

const argomenti = process.argv.slice(2)
const comando = argomenti.includes('--watch') ? [] : ['run']
const esito = spawnSync(
  electron,
  ['node_modules/vitest/vitest.mjs', ...comando, ...argomenti.filter((a) => a !== '--watch')],
  { stdio: 'inherit', env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' } }
)
process.exit(esito.status ?? 1)
