import { BrowserWindow, shell } from 'electron'
import { join } from 'path'
import { SESSION_PARTITION } from './index.js'
import { getSettings } from './store.js'

let mainWindow: BrowserWindow | null = null

export function getMainWindow(): BrowserWindow | null {
  return mainWindow
}

export function createMainWindow(): BrowserWindow {
  // Match the window background to the persisted theme to avoid a flash.
  const settings = getSettings()
  const isDark = settings.theme === 'dark'
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: isDark ? '#0f1116' : '#f4f6f9',
    titleBarStyle: 'hiddenInset',
    frame: process.platform === 'darwin' ? false : true,
    trafficLightPosition: process.platform === 'darwin' ? { x: 16, y: 18 } : undefined,
    webPreferences: {
      preload: join(__dirname, '../preload/index.mjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: true
    }
  })

  // Open external links in the user's real browser, not inside the chrome.
  mainWindow.webContents.on('will-navigate', (e) => e.preventDefault())

  // Devtools for the chrome itself (debug only).
  if (process.env.NODE_ENV === 'development' || process.env.DEBUG_CHROME) {
    mainWindow.webContents.openDevTools({ mode: 'detach' })
  }

  // electron-vite serves the renderer in dev, loads the built file in prod.
  if (process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  return mainWindow
}
