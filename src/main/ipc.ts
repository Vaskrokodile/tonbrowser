import { ipcMain, BrowserWindow } from 'electron'
import { IPC } from '@shared/types'
import {
  createTab,
  closeTab,
  activateTab,
  navigateTab,
  goBack,
  goForward,
  reloadTab,
  openDevtools,
  listTabs,
  initTabManagement
} from './tabs.js'
import {
  getHistory,
  clearHistory,
  getBookmarks,
  addBookmark,
  removeBookmark,
  getSettings,
  setSettings,
  setProviderConfig,
  setSecret,
  getSecret,
  deleteSecret
} from './store.js'
import { extractPage } from './ai/extract.js'
import { runAgent, cancelAgent, resolveConfirmation } from './ai/agent.js'
import { OllamaProvider } from './ai/ollama.js'
import { getMainWindow } from './window.js'
import { buildProvider, chat, searchAnswer } from './ai/chat.js'
import { webSearch } from './ai/websearch.js'
import {
  checkBonsaiStatus,
  downloadBonsai,
  loadBonsai,
  stopServer,
  getBonsaiStatus,
  pickBonsaiDownloadDir,
  getBonsaiDownloadDir
} from './ai/bonsai.js'

export function registerIpcHandlers(): void {
  initTabManagement()

  // ---- Tabs / navigation ----
  ipcMain.handle(IPC.TAB_CREATE, (_e, url?: string) => createTab(url))
  ipcMain.handle(IPC.TAB_CLOSE, (_e, id: string) => closeTab(id))
  ipcMain.handle(IPC.TAB_ACTIVATE, (_e, id: string) => activateTab(id))
  ipcMain.handle(IPC.TAB_NAVIGATE, (_e, id: string, url: string) => navigateTab(id, url))
  ipcMain.handle(IPC.TAB_GO_BACK, (_e, id: string) => goBack(id))
  ipcMain.handle(IPC.TAB_GO_FORWARD, (_e, id: string) => goForward(id))
  ipcMain.handle(IPC.TAB_RELOAD, (_e, id: string) => reloadTab(id))
  ipcMain.handle(IPC.TAB_OPEN_DEVTOOLS, (_e, id: string) => openDevtools(id))
  ipcMain.handle(IPC.TAB_LIST, () => listTabs())

  // ---- History / bookmarks ----
  ipcMain.handle(IPC.HISTORY_GET, () => getHistory())
  ipcMain.handle(IPC.HISTORY_CLEAR, () => clearHistory())
  ipcMain.handle(IPC.BOOKMARK_GET_ALL, () => getBookmarks())
  ipcMain.handle(IPC.BOOKMARK_ADD, (_e, url: string, title: string) => addBookmark(url, title))
  ipcMain.handle(IPC.BOOKMARK_REMOVE, (_e, id: string) => removeBookmark(id))

  // ---- AI: chat (sidebar Q&A, non-agentic) ----
  // Streams tokens back via ai:chatChunk, ends with ai:chatDone or ai:chatError.
  ipcMain.handle(IPC.AI_CHAT_STREAM, async (e, payload: { messages: import('@shared/types').ChatMessage[]; withPageContext: boolean }) => {
    try {
      await chat(payload.messages, payload.withPageContext, (delta) => {
        e.sender.send(IPC.AI_CHAT_CHUNK, delta)
      })
      e.sender.send(IPC.AI_CHAT_DONE)
    } catch (err) {
      e.sender.send(IPC.AI_CHAT_ERROR, String(err))
    }
  })

  // ---- AI: agent ----
  ipcMain.handle(IPC.AI_AGENT_RUN, (_e, goal: string) => runAgent(goal))
  ipcMain.handle(IPC.AI_AGENT_CANCEL, (_e, runId: string) => cancelAgent(runId))
  ipcMain.handle(IPC.AI_AGENT_CONFIRM_RESPONSE, (_e, runId: string, approved: boolean) =>
    resolveConfirmation(runId, approved)
  )

  // ---- AI: page extraction (manual, for sidebar context view) ----
  ipcMain.handle(IPC.AI_EXTRACT_PAGE, async () => extractPage())

  // ---- AI: search (research query → streaming AI answer) ----
  ipcMain.handle(IPC.AI_SEARCH, async (e, query: string) => {
    try {
      await searchAnswer(query, (delta) => {
        e.sender.send(IPC.AI_SEARCH_CHUNK, delta)
      })
      e.sender.send(IPC.AI_SEARCH_DONE)
    } catch (err) {
      e.sender.send(IPC.AI_SEARCH_ERROR, String(err))
    }
  })

  // ---- Web search (DuckDuckGo HTML parse) ----
  ipcMain.handle(IPC.WEB_SEARCH, async (_e, query: string) => {
    return webSearch(query)
  })

  // ---- Settings ----
  ipcMain.handle(IPC.SETTINGS_GET, () => getSettings())
  ipcMain.handle(IPC.SETTINGS_SET, (_e, patch: Parameters<typeof setSettings>[0]) => setSettings(patch))
  ipcMain.handle(IPC.SETTINGS_SET_KEY, (_e, providerId: string, key: string, value: string) => {
    setSecret(providerId, key, value)
    return true
  })
  ipcMain.handle(IPC.SETTINGS_GET_KEY, (_e, providerId: string, key: string) => getSecret(providerId, key))

  // ---- Ollama-specific helpers ----
  ipcMain.handle(IPC.SETTINGS_OLLAMA_PING, async () => {
    const cfg = getSettings().providers.ollama
    const p = new OllamaProvider(cfg.baseUrl, cfg.model)
    return p.ping()
  })
  ipcMain.handle(IPC.SETTINGS_OLLAMA_MODELS, async () => {
    const cfg = getSettings().providers.ollama
    const p = new OllamaProvider(cfg.baseUrl, cfg.model)
    try {
      return await p.listModels()
    } catch {
      return []
    }
  })

  // ---- Window controls (frameless window) ----
  ipcMain.handle(IPC.WINDOW_MINIMIZE, () => {
    const win = BrowserWindow.getFocusedWindow() ?? getMainWindow()
    win?.minimize()
  })
  ipcMain.handle(IPC.WINDOW_MAXIMIZE, () => {
    const win = BrowserWindow.getFocusedWindow() ?? getMainWindow()
    if (!win) return
    if (win.isMaximized()) win.unmaximize()
    else win.maximize()
  })
  ipcMain.handle(IPC.WINDOW_CLOSE, () => {
    const win = BrowserWindow.getFocusedWindow() ?? getMainWindow()
    win?.close()
  })
  ipcMain.handle(IPC.WINDOW_IS_MAXIMIZED, () => {
    const win = getMainWindow()
    return win?.isMaximized() ?? false
  })
  // Notify renderer when maximize state changes.
  const win = getMainWindow()
  if (win) {
    const sendMaximizeState = () => {
      win.webContents.send(IPC.WINDOW_ON_MAXIMIZE_CHANGE, win.isMaximized())
    }
    win.on('maximize', sendMaximizeState)
    win.on('unmaximize', sendMaximizeState)
  }

  // ---- Bonsai local model ----
  ipcMain.handle(IPC.BONSAI_STATUS, () => checkBonsaiStatus())
  ipcMain.handle(IPC.BONSAI_DOWNLOAD, async () => { await downloadBonsai(); return getBonsaiStatus() })
  ipcMain.handle(IPC.BONSAI_LOAD, async () => { await loadBonsai(); return getBonsaiStatus() })
  ipcMain.handle(IPC.BONSAI_UNLOAD, () => { stopServer(); return getBonsaiStatus() })
  ipcMain.handle(IPC.BONSAI_SET_DOWNLOAD_DIR, async () => { return pickBonsaiDownloadDir() })
  ipcMain.handle(IPC.BONSAI_GET_DOWNLOAD_DIR, () => getBonsaiDownloadDir())
}
