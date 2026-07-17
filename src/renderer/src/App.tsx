import { useEffect, useLayoutEffect, useRef } from 'react'
import { useBrowser } from './store/browser'
import { useAI } from './store/ai'
import { TabBar } from './components/TabBar'
import { Toolbar } from './components/Toolbar'
import { AISidebar } from './components/AISidebar'
import { CommandPalette } from './components/CommandPalette'
import { SettingsModal } from './components/SettingsModal'
import { AgentConfirmDialog } from './components/AgentConfirmDialog'
import { WindowControls } from './components/WindowControls'
import { ActionButton } from './components/ActionButton'
import { NewTabPage } from './components/NewTabPage'
import { SearchResultsPage } from './components/SearchResultsPage'

export default function App() {
  const isMac = typeof window !== 'undefined' && window.ton?.platform === 'darwin'
  const initBrowser = useBrowser((s) => s.init)
  const initAI = useAI((s) => s.init)
  const sidebarOpen = useBrowser((s) => s.sidebarOpen)
  const sidebarWidth = useBrowser((s) => s.sidebarWidth)
  const paletteOpen = useBrowser((s) => s.paletteOpen)
  const settingsOpen = useBrowser((s) => s.settingsOpen)
  const pendingConfirm = useAI((s) => s.pendingConfirm)
  const tabs = useBrowser((s) => s.tabs)
  const activeId = useBrowser((s) => s.activeId)
  const activeTab = tabs.find((t) => t.id === activeId)
  const isNewTab = !activeTab || activeTab.url === 'about:blank'
  const searchQuery = useBrowser((s) => s.searchQuery)
  const isSearchPage = !!searchQuery

  const contentRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    initBrowser()
    initAI()
  }, [initBrowser, initAI])

  // Global keyboard shortcuts.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        useBrowser.getState().openPalette(!useBrowser.getState().paletteOpen)
      } else if (mod && e.key.toLowerCase() === 'b') {
        e.preventDefault()
        useBrowser.getState().toggleSidebar()
      } else if (mod && e.key.toLowerCase() === 't') {
        e.preventDefault()
        useBrowser.getState().newTab('about:blank')
      } else if (mod && e.key.toLowerCase() === 'w') {
        e.preventDefault()
        const id = useBrowser.getState().activeId
        if (id) useBrowser.getState().closeTab(id)
      } else if (mod && e.shiftKey && e.key.toLowerCase() === 'l') {
        e.preventDefault()
        useBrowser.getState().toggleTheme()
      } else if (e.key === 'Escape') {
        const st = useBrowser.getState()
        if (st.paletteOpen) st.openPalette(false)
        else if (st.settingsOpen) st.openSettings(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Measure content area and report bounds to main (positions the WebContentsView).
  // When a modal is open OR we're on the new tab page, collapse the content
  // view to 0x0 so it doesn't cover the React UI (WebContentsView always
  // renders on top of the parent).
  const modalOpen = paletteOpen || settingsOpen || !!pendingConfirm
  const hideContentView = modalOpen || isNewTab || isSearchPage
  useLayoutEffect(() => {
    const report = () => {
      if (hideContentView) {
        window.ton.layout.setBounds({ x: 0, y: 0, width: 0, height: 0 })
        return
      }
      const el = contentRef.current
      if (!el) return
      const r = el.getBoundingClientRect()
      window.ton.layout.setBounds({
        x: Math.round(r.left),
        y: Math.round(r.top),
        width: Math.round(r.width),
        height: Math.round(r.height)
      })
    }
    report()
    const ro = new ResizeObserver(report)
    if (contentRef.current) ro.observe(contentRef.current)
    window.addEventListener('resize', report)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', report)
    }
  }, [sidebarOpen, sidebarWidth, hideContentView])

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-surface-100">
      {/* Unified top bar: drag region + tabs + actions + window controls */}
      <div
        className="flex items-center h-11 px-2 gap-1 glass border-b border-white/10 select-none shrink-0"
        style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
      >
        {/* macOS traffic lights get space; on Windows/Linux we show custom controls on the right. */}
        {isMac && <div className="w-[70px] shrink-0" />}

        {/* Brand mark */}
        <div
          className="flex items-center gap-2 px-1.5 shrink-0"
          style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
        >
          <div className="h-6 w-6 rounded-lg bg-gradient-to-br from-accent to-accent-hover flex items-center justify-center shadow-button">
            <svg width="13" height="13" viewBox="0 0 14 14" fill="none">
              <circle cx="7" cy="7" r="5" stroke="white" strokeWidth="1.5" />
              <circle cx="7" cy="7" r="1.8" fill="white" />
            </svg>
          </div>
        </div>

        {/* Tabs fill the middle */}
        <TabBar />

        {/* Right-side actions */}
        <div
          className="flex items-center gap-0.5 shrink-0"
          style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
        >
          <ThemeToggle />
          {!isMac && <WindowControls />}
        </div>
      </div>

      {/* Toolbar: nav + address bar */}
      <Toolbar />

      <div className="flex flex-1 min-h-0">
        <div ref={contentRef} className="flex-1 min-w-0 bg-surface-100 relative">
          {isSearchPage ? <SearchResultsPage /> : isNewTab ? <NewTabPage /> : null}
        </div>

        {sidebarOpen && <AISidebar width={sidebarWidth} />}
      </div>

      {paletteOpen && <CommandPalette />}
      {settingsOpen && <SettingsModal />}
      {pendingConfirm && <AgentConfirmDialog />}

      {/* Floating settings button — bottom-left corner */}
      <button
        onClick={() => useBrowser.getState().openSettings(true)}
        title="Settings"
        aria-label="Settings"
        className="fixed bottom-4 left-4 z-50 h-10 w-10 rounded-xl glass border border-white/15 flex items-center justify-center text-ink-600 hover:text-ink-900 hover:border-white/25 shadow-raised transition-all"
      >
        <svg width="18" height="18" viewBox="0 0 16 16" fill="none">
          <circle cx="8" cy="8" r="2" stroke="currentColor" strokeWidth="1.5" />
          <path d="M8 1.5V3M8 13V14.5M14.5 8H13M3 8H1.5M12.6 3.4L11.5 4.5M4.5 11.5L3.4 12.6M12.6 12.6L11.5 11.5M4.5 4.5L3.4 3.4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  )
}

function ThemeToggle() {
  const theme = useBrowser((s) => s.theme)
  const toggleTheme = useBrowser((s) => s.toggleTheme)
  return (
    <ActionButton onClick={toggleTheme} title="Toggle theme (Ctrl+Shift+L)" ariaLabel="Toggle theme">
      {theme === 'light' ? (
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
          <path d="M13 9.5A5.5 5.5 0 0 1 6.5 3A5.5 5.5 0 1 0 13 9.5z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
      ) : (
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
          <circle cx="8" cy="8" r="3.2" stroke="currentColor" strokeWidth="1.5" />
          <path d="M8 1.5V3M8 13V14.5M14.5 8H13M3 8H1.5M12.6 3.4L11.5 4.5M4.5 11.5L3.4 12.6M12.6 12.6L11.5 11.5M4.5 4.5L3.4 3.4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      )}
    </ActionButton>
  )
}
