// Le prove dell'interfaccia (e2e/) non devono interrompere chi sta lavorando:
// il programma si apre, si clicca e scorre da solo, ma non si vede, non prende
// il fuoco, non compare nella barra delle applicazioni e lascia passare il
// mouse. Playwright guida la pagina da dentro, quindi non gli cambia niente,
// fotografie comprese.
//
// Vale per ogni finestra (principale, scheda, anteprime, report), senza che chi
// la crea debba saperlo. Per guardare le prove mentre girano si imposta
// RIAB_PROVE_VISIBILI=1.
import { app } from 'electron'

export function proveInSottofondo(): void {
  const inProva = !app.isPackaged && !!process.env['RIABILITAZIONE_CARTELLA_PROVA']
  if (!inProva || process.env['RIAB_PROVE_VISIBILI'] === '1') return

  // Una finestra che nessuno vede, o coperta da altre, Chromium la rallenta: le
  // prove scadrebbero e le misure delle transizioni non varrebbero piu'.
  app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion')
  app.commandLine.appendSwitch('disable-renderer-backgrounding')
  app.commandLine.appendSwitch('disable-background-timer-throttling')

  app.on('browser-window-created', (_evento, win) => {
    win.setOpacity(0)
    win.setFocusable(false)
    win.setSkipTaskbar(true)
    win.setIgnoreMouseEvents(true)
    // show() e focus() porterebbero la finestra davanti a quella su cui si lavora
    win.show = () => win.showInactive()
    win.focus = () => {}
  })
}
