// Type bridge — exposes the preload API shape to the renderer with full typing.
export interface TonApi {
  platform: string
  tab: {
    create: (url?: string) => Promise<string>
    close: (id: string) => Promise<void>
    activate: (id: string) => Promise<void>
    navigate: (id: string, url: string) => Promise<void>
    goBack: (id: string) => Promise<void>
    goForward: (id: string) => Promise<void>
    reload: (id: string) => Promise<void>
    openDevtools: (id: string) => Promise<void>
    list: () => Promise<import('@shared/types').TabState[]>
    onStateChanged: (cb: (payload: { activeId: string | null; tabs: import('@shared/types').TabState[] }) => void) => () => void
  }
  layout: {
    setBounds: (bounds: { x: number; y: number; width: number; height: number }) => void
  }
  history: {
    get: () => Promise<import('@shared/types').HistoryEntry[]>
    clear: () => Promise<void>
  }
  bookmarks: {
    getAll: () => Promise<import('@shared/types').Bookmark[]>
    add: (url: string, title: string) => Promise<import('@shared/types').Bookmark>
    remove: (id: string) => Promise<void>
  }
  ai: {
    chatStream: (messages: import('@shared/types').ChatMessage[], withPageContext: boolean) => Promise<void>
    onChunk: (cb: (delta: string) => void) => () => void
    onDone: (cb: () => void) => () => void
    onError: (cb: (err: string) => void) => () => void
    agentRun: (goal: string) => Promise<string>
    agentCancel: (runId: string) => Promise<void>
    onStep: (cb: (payload: { runId: string; run: import('@shared/types').AgentRun }) => void) => () => void
    onConfirm: (cb: (payload: { runId: string; stepIndex: number; action: import('@shared/types').AgentAction }) => void) => () => void
    confirmResponse: (runId: string, approved: boolean) => Promise<void>
    extractPage: () => Promise<import('@shared/types').PageSnapshot | null>

    // Search (AI answer for search results page)
    search: (query: string) => Promise<void>
    onSearchChunk: (cb: (delta: string) => void) => () => void
    onSearchDone: (cb: () => void) => () => void
    onSearchError: (cb: (err: string) => void) => () => void
  }

  // Web search (DuckDuckGo results)
  web: {
    search: (query: string) => Promise<import('@shared/types').WebSearchResult[]>
  },
  settings: {
    get: () => Promise<ReturnType<typeof Object> & {
      activeProvider: import('@shared/types').ProviderId
      providers: Record<import('@shared/types').ProviderId, import('@shared/types').ProviderConfig>
      sidebarWidth: number
      commandPaletteLastQuery: string
    }>
    set: (patch: Record<string, unknown>) => Promise<unknown>
    setKey: (providerId: string, key: string, value: string) => Promise<boolean>
    getKey: (providerId: string, key: string) => Promise<string | null>
    ollamaPing: () => Promise<boolean>
    ollamaModels: () => Promise<string[]>
  }
  window: {
    minimize: () => Promise<void>
    maximize: () => Promise<void>
    close: () => Promise<void>
    isMaximized: () => Promise<boolean>
    onMaximizeChange: (cb: (maximized: boolean) => void) => () => void
  }
  bonsai: {
    status: () => Promise<import('@shared/types').BonsaiStatus>
    download: () => Promise<import('@shared/types').BonsaiStatus>
    load: () => Promise<import('@shared/types').BonsaiStatus>
    unload: () => Promise<import('@shared/types').BonsaiStatus>
    pickDownloadDir: () => Promise<string | null>
    getDownloadDir: () => Promise<string>
    onStatusChange: (cb: (status: import('@shared/types').BonsaiStatus) => void) => () => void
  }
}

declare global {
  interface Window {
    ton: TonApi
  }
}

export const ton: TonApi = window.ton
