import { WebContentsView, ipcMain, session } from 'electron'
import { SESSION_PARTITION } from './index.js'
import { getMainWindow } from './window.js'
import { addHistoryEntry } from './store.js'
import type { TabState } from '@shared/types'

interface Tab {
  id: string
  view: WebContentsView
  state: TabState
}

const tabs = new Map<string, Tab>()
let activeTabId: string | null = null

// Content area bounds, sent from the renderer chrome.
let contentBounds = { x: 0, y: 56, width: 1080, height: 844 }

export function initTabManagement(): void {
  // Renderer tells main where the browser content area is (below toolbar,
  // left of sidebar). Main positions the active WebContentsView there.
  ipcMain.on('layout:bounds', (_e, bounds: { x: number; y: number; width: number; height: number }) => {
    contentBounds = bounds
    positionActiveView()
  })
}

function emitState(): void {
  const win = getMainWindow()
  if (!win) return
  win.webContents.send('tab:stateChanged', {
    activeId: activeTabId,
    tabs: Array.from(tabs.values()).map((t) => ({ ...t.state, id: t.id }))
  })
}

function positionActiveView(): void {
  const win = getMainWindow()
  if (!win || !activeTabId) return
  const tab = tabs.get(activeTabId)
  if (!tab) return
  tab.view.setBounds(contentBounds)
}

function attachView(tab: Tab): void {
  const win = getMainWindow()
  if (!win) return
  // Detach all other views, attach only the active one.
  for (const t of tabs.values()) {
    if (win.contentView.children.includes(t.view)) {
      win.contentView.removeChildView(t.view)
    }
  }
  win.contentView.addChildView(tab.view)
  positionActiveView()
  tab.view.webContents.focus()
}

function wireWebContents(tab: Tab): void {
  const wc = tab.view.webContents

  wc.on('did-start-loading', () => {
    tab.state.isLoading = true
    emitState()
  })

  wc.on('did-stop-loading', () => {
    tab.state.isLoading = false
    emitState()
  })

  wc.on('did-navigate', (_e, url) => {
    tab.state.url = url
    tab.state.canGoBack = wc.navigationHistory.canGoBack()
    tab.state.canGoForward = wc.navigationHistory.canGoForward()
    addHistoryEntry(url, tab.state.title)
    emitState()
  })

  wc.on('did-navigate-in-page', (_e, url) => {
    tab.state.url = url
    tab.state.canGoBack = wc.navigationHistory.canGoBack()
    tab.state.canGoForward = wc.navigationHistory.canGoForward()
    emitState()
  })

  wc.on('page-title-updated', (_e, title) => {
    tab.state.title = title
    emitState()
  })

  wc.on('page-favicon-updated', (_e, favicons) => {
    tab.state.favicon = favicons[0]
    emitState()
  })

  // New-window / link targets open in a new tab, not a popup window.
  wc.setWindowOpenHandler(({ url }) => {
    createTab(url)
    return { action: 'deny' }
  })
}

let tabCounter = 0
function newTabId(): string {
  tabCounter += 1
  return `tab-${tabCounter}`
}

export function createTab(url = 'about:blank'): string {
  const win = getMainWindow()
  if (!win) throw new Error('No main window')

  const id = newTabId()
  const view = new WebContentsView({
    webPreferences: {
      session: session.fromPartition(SESSION_PARTITION),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })
  // Set a visible background so about:blank doesn't show the dark chrome behind it.
  view.setBackgroundColor('#ffffff')

  const state: TabState = {
    id,
    url,
    title: 'New Tab',
    isLoading: false,
    canGoBack: false,
    canGoForward: false,
    isPinned: false
  }

  const tab: Tab = { id, view, state }
  tabs.set(id, tab)
  wireWebContents(tab)

  activeTabId = id
  attachView(tab)

  if (url && url !== 'about:blank') {
    view.webContents.loadURL(url)
  }

  emitState()
  return id
}

export function closeTab(id: string): void {
  const win = getMainWindow()
  const tab = tabs.get(id)
  if (!tab) return

  if (win) win.contentView.removeChildView(tab.view)
  // WebContentsView cleanup: the webContents is destroyed when the view is
  // GC'd. Force-close to release resources promptly.
  try { tab.view.webContents.close() } catch { /* already destroyed */ }
  tabs.delete(id)

  if (activeTabId === id) {
    const remaining = Array.from(tabs.keys())
    if (remaining.length === 0) {
      // Always keep at least one tab.
      createTab('about:blank')
    } else {
      activeTabId = remaining[remaining.length - 1]
      attachView(tabs.get(activeTabId)!)
    }
  }
  emitState()
}

export function activateTab(id: string): void {
  const tab = tabs.get(id)
  if (!tab) return
  activeTabId = id
  attachView(tab)
  emitState()
}

export function navigateTab(id: string, url: string): void {
  const tab = tabs.get(id)
  if (!tab) return
  const normalized = normalizeUrl(url)
  tab.view.webContents.loadURL(normalized)
}

export function goBack(id: string): void {
  const tab = tabs.get(id)
  if (!tab) return
  tab.view.webContents.navigationHistory.goBack()
}

export function goForward(id: string): void {
  const tab = tabs.get(id)
  if (!tab) return
  tab.view.webContents.navigationHistory.goForward()
}

export function reloadTab(id: string): void {
  const tab = tabs.get(id)
  if (!tab) return
  tab.view.webContents.reload()
}

export function openDevtools(id: string): void {
  const tab = tabs.get(id)
  if (!tab) return
  tab.view.webContents.openDevTools({ mode: 'detach' })
}

export function getActiveTabId(): string | null {
  return activeTabId
}

export function getActiveWebContents(): Electron.WebContents | null {
  if (!activeTabId) return null
  const tab = tabs.get(activeTabId)
  return tab ? tab.view.webContents : null
}

export function listTabs(): TabState[] {
  return Array.from(tabs.values()).map((t) => ({ ...t.state, id: t.id }))
}

// Allow URL-like input: "google.com" → "https://google.com".
// Search query → default search engine.
function normalizeUrl(input: string): string {
  const trimmed = input.trim()
  if (!trimmed) return 'about:blank'
  if (trimmed === 'about:blank') return trimmed

  // Looks like a URL (has a scheme, or no spaces + has a dot).
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  if (/^[\w-]+(\.[\w-]+)+.*$/.test(trimmed) && !/\s/.test(trimmed)) {
    return `https://${trimmed}`
  }
  // Otherwise treat as a search query.
  const q = encodeURIComponent(trimmed)
  return `https://duckduckgo.com/?q=${q}`
}
