import { app, BrowserWindow, session } from 'electron'
import { createMainWindow, getMainWindow } from './window.js'
import { registerIpcHandlers } from './ipc.js'
import { initStore } from './store.js'

// Single-instance lock — only one TonBrowser process.
if (!app.requestSingleInstanceLock()) {
  app.quit()
  process.exit(0)
}

app.on('second-instance', () => {
  const win = getMainWindow()
  if (win) {
    if (win.isMinimized()) win.restore()
    win.focus()
  }
})

// Use a partitioned session so the browser has its own cookies/cache,
// isolated from any other Electron app on the machine.
const SESSION_PARTITION = 'persist:tonbrowser'

app.whenReady().then(async () => {
  // Set a realistic UA so sites don't serve degraded "Electron" experiences.
  session.fromPartition(SESSION_PARTITION).setUserAgent(
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
    '(KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 TonBrowser/0.1'
  )

  // CSP: strict in production, permissive in dev (Vite needs inline scripts for HMR).
  // Applied to the chrome renderer only, not to browser content views (those load
  // arbitrary web pages and must not be constrained by our CSP).
  const isDev = !!process.env.ELECTRON_RENDERER_URL
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    // Only apply CSP to the chrome renderer (localhost / file://), not to web content.
    const isChrome = details.resourceType === 'mainFrame' && (
      details.url.startsWith('http://localhost') ||
      details.url.startsWith('file://')
    )
    if (!isChrome) {
      callback({})
      return
    }
    const policy = isDev
      ? "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self' http://localhost:* ws://localhost:* http://localhost:11434 https:;"
      : "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self' http://localhost:11434 https:;"
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [policy]
      }
    })
  })

  await initStore()
  registerIpcHandlers()

  createMainWindow()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createMainWindow()
})

export { SESSION_PARTITION }
