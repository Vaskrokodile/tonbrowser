import { create } from 'zustand'
import type { TabState } from '@shared/types'
import { ton } from '../lib/api'

interface BrowserStore {
  tabs: TabState[]
  activeId: string | null
  // UI
  sidebarOpen: boolean
  sidebarWidth: number
  settingsOpen: boolean
  paletteOpen: boolean

  init: () => Promise<void>
  setTabs: (activeId: string | null, tabs: TabState[]) => void
  setActive: (id: string) => Promise<void>
  newTab: (url?: string) => Promise<void>
  closeTab: (id: string) => Promise<void>
  navigate: (url: string) => Promise<void>
  goBack: () => Promise<void>
  goForward: () => Promise<void>
  reload: () => Promise<void>
  toggleSidebar: () => void
  setSidebarWidth: (w: number) => void
  openSettings: (open: boolean) => void
  openPalette: (open: boolean) => void
}

export const useBrowser = create<BrowserStore>((set, get) => ({
  tabs: [],
  activeId: null,
  sidebarOpen: true,
  sidebarWidth: 380,
  settingsOpen: false,
  paletteOpen: false,

  init: async () => {
    // Subscribe to tab state changes from main.
    ton.tab.onStateChanged((payload) => {
      set({ tabs: payload.tabs, activeId: payload.activeId })
    })
    // Load persisted sidebar width from settings.
    const settings = await ton.settings.get()
    if (settings?.sidebarWidth) set({ sidebarWidth: settings.sidebarWidth })
    // Create the first tab if none exist.
    const tabs = await ton.tab.list()
    if (tabs.length === 0) {
      await get().newTab('about:blank')
    } else {
      set({ tabs, activeId: tabs[0]?.id ?? null })
    }
  },

  setTabs: (activeId, tabs) => set({ activeId, tabs }),

  setActive: async (id) => {
    await ton.tab.activate(id)
    set({ activeId: id })
  },

  newTab: async (url) => {
    const id = await ton.tab.create(url)
    set({ activeId: id })
  },

  closeTab: async (id) => {
    await ton.tab.close(id)
  },

  navigate: async (url) => {
    const id = get().activeId
    if (id) await ton.tab.navigate(id, url)
  },

  goBack: async () => {
    const id = get().activeId
    if (id) await ton.tab.goBack(id)
  },
  goForward: async () => {
    const id = get().activeId
    if (id) await ton.tab.goForward(id)
  },
  reload: async () => {
    const id = get().activeId
    if (id) await ton.tab.reload(id)
  },

  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  setSidebarWidth: (w) => {
    set({ sidebarWidth: w })
    ton.settings.set({ sidebarWidth: w })
  },
  openSettings: (open) => set({ settingsOpen: open }),
  openPalette: (open) => set({ paletteOpen: open })
}))
