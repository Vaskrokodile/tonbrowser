import { useEffect, useLayoutEffect, useRef } from 'react'
import { useBrowser } from './store/browser'
import { useAI } from './store/ai'
import { TabBar } from './components/TabBar'
import { Toolbar } from './components/Toolbar'
import { AISidebar } from './components/AISidebar'
import { CommandPalette } from './components/CommandPalette'
import { SettingsModal } from './components/SettingsModal'
import { AgentConfirmDialog } from './components/AgentConfirmDialog'

export default function App() {
  const initBrowser = useBrowser((s) => s.init)
  const initAI = useAI((s) => s.init)
  const sidebarOpen = useBrowser((s) => s.sidebarOpen)
  const sidebarWidth = useBrowser((s) => s.sidebarWidth)
  const paletteOpen = useBrowser((s) => s.paletteOpen)
  const settingsOpen = useBrowser((s) => s.settingsOpen)
  const pendingConfirm = useAI((s) => s.pendingConfirm)

  const contentRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    initBrowser()
    initAI()
  }, [initBrowser, initAI])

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
      } else if (e.key === 'Escape') {
        useBrowser.getState().openPalette(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useLayoutEffect(() => {
    const report = () => {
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
  }, [sidebarOpen, sidebarWidth])

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-surface-100">
      {/* Title-bar drag region — glass, with brand mark. */}
      <div
        className="h-10 flex items-center px-4 select-none glass border-b border-surface-300/40"
        style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
      >
        <div className="flex items-center gap-2">
          <div className="h-5 w-5 rounded-md bg-gradient-to-br from-accent to-accent-hover flex items-center justify-center shadow-button">
            <svg width="11" height="11" viewBox="0 0 12 12" fill="none">
              <circle cx="6" cy="6" r="4.5" stroke="white" strokeWidth="1.5" />
              <circle cx="6" cy="6" r="1.5" fill="white" />
            </svg>
          </div>
          <span className="text-xs text-ink-600 font-semibold tracking-tight">TonBrowser</span>
        </div>
      </div>

      <TabBar />
      <Toolbar />

      <div className="flex flex-1 min-h-0">
        <div ref={contentRef} className="flex-1 min-w-0 bg-surface-100 relative">
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="text-center">
              <div className="h-12 w-12 rounded-2xl glass mx-auto mb-3 flex items-center justify-center">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                  <circle cx="12" cy="12" r="9" stroke="#94a3b8" strokeWidth="1.5" />
                  <path d="M12 7v5l3 2" stroke="#94a3b8" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
              </div>
              <div className="text-ink-500 text-sm font-medium">Type a URL or search above</div>
              <div className="text-ink-400 text-xs mt-1">Press Ctrl+K for the AI command palette</div>
            </div>
          </div>
        </div>

        {sidebarOpen && <AISidebar width={sidebarWidth} />}
      </div>

      {paletteOpen && <CommandPalette />}
      {settingsOpen && <SettingsModal />}
      {pendingConfirm && <AgentConfirmDialog />}
    </div>
  )
}
