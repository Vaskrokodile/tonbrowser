import { contextBridge, ipcRenderer } from 'electron'
import { IPC } from '@shared/types'
import type { ChatMessage, AgentRun, AgentAction } from '@shared/types'

const api = {
  // Platform info (for window controls, traffic light spacing, etc.)
  platform: process.platform,

  // Tabs
  tab: {
    create: (url?: string) => ipcRenderer.invoke(IPC.TAB_CREATE, url),
    close: (id: string) => ipcRenderer.invoke(IPC.TAB_CLOSE, id),
    activate: (id: string) => ipcRenderer.invoke(IPC.TAB_ACTIVATE, id),
    navigate: (id: string, url: string) => ipcRenderer.invoke(IPC.TAB_NAVIGATE, id, url),
    goBack: (id: string) => ipcRenderer.invoke(IPC.TAB_GO_BACK, id),
    goForward: (id: string) => ipcRenderer.invoke(IPC.TAB_GO_FORWARD, id),
    reload: (id: string) => ipcRenderer.invoke(IPC.TAB_RELOAD, id),
    openDevtools: (id: string) => ipcRenderer.invoke(IPC.TAB_OPEN_DEVTOOLS, id),
    list: () => ipcRenderer.invoke(IPC.TAB_LIST),
    onStateChanged: (cb: (payload: { activeId: string | null; tabs: import('@shared/types').TabState[] }) => void) => {
      const handler = (_e: unknown, payload: { activeId: string | null; tabs: import('@shared/types').TabState[] }) => cb(payload)
      ipcRenderer.on(IPC.TAB_STATE_CHANGED, handler)
      return () => ipcRenderer.removeListener(IPC.TAB_STATE_CHANGED, handler)
    }
  },

  // Layout — renderer tells main where the browser content area is.
  layout: {
    setBounds: (bounds: { x: number; y: number; width: number; height: number }) =>
      ipcRenderer.send('layout:bounds', bounds)
  },

  // History / bookmarks
  history: {
    get: () => ipcRenderer.invoke(IPC.HISTORY_GET),
    clear: () => ipcRenderer.invoke(IPC.HISTORY_CLEAR)
  },
  bookmarks: {
    getAll: () => ipcRenderer.invoke(IPC.BOOKMARK_GET_ALL),
    add: (url: string, title: string) => ipcRenderer.invoke(IPC.BOOKMARK_ADD, url, title),
    remove: (id: string) => ipcRenderer.invoke(IPC.BOOKMARK_REMOVE, id)
  },

  // AI
  ai: {
    chatStream: (messages: ChatMessage[], withPageContext: boolean) =>
      ipcRenderer.invoke(IPC.AI_CHAT_STREAM, { messages, withPageContext }),
    onChunk: (cb: (delta: string) => void) => {
      const h = (_e: unknown, delta: string) => cb(delta)
      ipcRenderer.on(IPC.AI_CHAT_CHUNK, h)
      return () => ipcRenderer.removeListener(IPC.AI_CHAT_CHUNK, h)
    },
    onDone: (cb: () => void) => {
      const h = () => cb()
      ipcRenderer.on(IPC.AI_CHAT_DONE, h)
      return () => ipcRenderer.removeListener(IPC.AI_CHAT_DONE, h)
    },
    onError: (cb: (err: string) => void) => {
      const h = (_e: unknown, err: string) => cb(err)
      ipcRenderer.on(IPC.AI_CHAT_ERROR, h)
      return () => ipcRenderer.removeListener(IPC.AI_CHAT_ERROR, h)
    },

    agentRun: (goal: string) => ipcRenderer.invoke(IPC.AI_AGENT_RUN, goal),
    agentCancel: (runId: string) => ipcRenderer.invoke(IPC.AI_AGENT_CANCEL, runId),
    onStep: (cb: (payload: { runId: string; run: AgentRun }) => void) => {
      const h = (_e: unknown, payload: { runId: string; run: AgentRun }) => cb(payload)
      ipcRenderer.on(IPC.AI_AGENT_STEP, h)
      return () => ipcRenderer.removeListener(IPC.AI_AGENT_STEP, h)
    },
    onConfirm: (cb: (payload: { runId: string; stepIndex: number; action: AgentAction }) => void) => {
      const h = (_e: unknown, payload: { runId: string; stepIndex: number; action: AgentAction }) => cb(payload)
      ipcRenderer.on(IPC.AI_AGENT_CONFIRM, h)
      return () => ipcRenderer.removeListener(IPC.AI_AGENT_CONFIRM, h)
    },
    confirmResponse: (runId: string, approved: boolean) =>
      ipcRenderer.invoke(IPC.AI_AGENT_CONFIRM_RESPONSE, runId, approved),

    extractPage: () => ipcRenderer.invoke(IPC.AI_EXTRACT_PAGE),

    // Search (AI answer for search results page)
    search: (query: string) => ipcRenderer.invoke(IPC.AI_SEARCH, query),
    onSearchChunk: (cb: (delta: string) => void) => {
      const h = (_e: unknown, delta: string) => cb(delta)
      ipcRenderer.on(IPC.AI_SEARCH_CHUNK, h)
      return () => ipcRenderer.removeListener(IPC.AI_SEARCH_CHUNK, h)
    },
    onSearchDone: (cb: () => void) => {
      const h = () => cb()
      ipcRenderer.on(IPC.AI_SEARCH_DONE, h)
      return () => ipcRenderer.removeListener(IPC.AI_SEARCH_DONE, h)
    },
    onSearchError: (cb: (err: string) => void) => {
      const h = (_e: unknown, err: string) => cb(err)
      ipcRenderer.on(IPC.AI_SEARCH_ERROR, h)
      return () => ipcRenderer.removeListener(IPC.AI_SEARCH_ERROR, h)
    }
  },

  // Web search (DuckDuckGo results)
  web: {
    search: (query: string) => ipcRenderer.invoke(IPC.WEB_SEARCH, query)
  },

  // Settings
  settings: {
    get: () => ipcRenderer.invoke(IPC.SETTINGS_GET),
    set: (patch: Record<string, unknown>) => ipcRenderer.invoke(IPC.SETTINGS_SET, patch),
    setKey: (providerId: string, key: string, value: string) =>
      ipcRenderer.invoke(IPC.SETTINGS_SET_KEY, providerId, key, value),
    getKey: (providerId: string, key: string) =>
      ipcRenderer.invoke(IPC.SETTINGS_GET_KEY, providerId, key),
    ollamaPing: () => ipcRenderer.invoke(IPC.SETTINGS_OLLAMA_PING),
    ollamaModels: () => ipcRenderer.invoke(IPC.SETTINGS_OLLAMA_MODELS)
  },

  // Window controls (frameless window)
  window: {
    minimize: () => ipcRenderer.invoke(IPC.WINDOW_MINIMIZE),
    maximize: () => ipcRenderer.invoke(IPC.WINDOW_MAXIMIZE),
    close: () => ipcRenderer.invoke(IPC.WINDOW_CLOSE),
    isMaximized: () => ipcRenderer.invoke(IPC.WINDOW_IS_MAXIMIZED),
    onMaximizeChange: (cb: (maximized: boolean) => void) => {
      const h = (_e: unknown, maximized: boolean) => cb(maximized)
      ipcRenderer.on(IPC.WINDOW_ON_MAXIMIZE_CHANGE, h)
      return () => ipcRenderer.removeListener(IPC.WINDOW_ON_MAXIMIZE_CHANGE, h)
    }
  },

  // Bonsai local model management
  bonsai: {
    status: () => ipcRenderer.invoke(IPC.BONSAI_STATUS),
    download: () => ipcRenderer.invoke(IPC.BONSAI_DOWNLOAD),
    load: () => ipcRenderer.invoke(IPC.BONSAI_LOAD),
    unload: () => ipcRenderer.invoke(IPC.BONSAI_UNLOAD),
    pickDownloadDir: () => ipcRenderer.invoke(IPC.BONSAI_SET_DOWNLOAD_DIR),
    getDownloadDir: () => ipcRenderer.invoke(IPC.BONSAI_GET_DOWNLOAD_DIR),
    onStatusChange: (cb: (status: import('@shared/types').BonsaiStatus) => void) => {
      const h = (_e: unknown, status: import('@shared/types').BonsaiStatus) => cb(status)
      ipcRenderer.on(IPC.BONSAI_ON_STATUS_CHANGE, h)
      return () => ipcRenderer.removeListener(IPC.BONSAI_ON_STATUS_CHANGE, h)
    }
  }
}

contextBridge.exposeInMainWorld('ton', api)

export type TonApi = typeof api
