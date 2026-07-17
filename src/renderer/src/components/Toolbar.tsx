import { useEffect, useRef, useState } from 'react'
import { useBrowser } from '../store/browser'

export function Toolbar() {
  const activeId = useBrowser((s) => s.activeId)
  const tabs = useBrowser((s) => s.tabs)
  const navigate = useBrowser((s) => s.navigate)
  const goBack = useBrowser((s) => s.goBack)
  const goForward = useBrowser((s) => s.goForward)
  const reload = useBrowser((s) => s.reload)
  const toggleSidebar = useBrowser((s) => s.toggleSidebar)
  const sidebarOpen = useBrowser((s) => s.sidebarOpen)
  const openSettings = useBrowser((s) => s.openSettings)

  const activeTab = tabs.find((t) => t.id === activeId)
  const [urlValue, setUrlValue] = useState('')
  const [focused, setFocused] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (activeTab && !focused) setUrlValue(activeTab.url === 'about:blank' ? '' : activeTab.url)
  }, [activeTab?.url, focused])

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const v = urlValue.trim()
    if (v) {
      navigate(v)
      inputRef.current?.blur()
    }
  }

  const isSecure = activeTab?.url.startsWith('https://')

  return (
    <div className="flex items-center gap-1.5 h-12 px-3 glass border-b border-surface-300/40">
      <button className="btn-ghost" onClick={goBack} disabled={!activeTab?.canGoBack} aria-label="Back" title="Back">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
          <path d="M10 3L5 8L10 13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <button className="btn-ghost" onClick={goForward} disabled={!activeTab?.canGoForward} aria-label="Forward" title="Forward">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
          <path d="M6 3L11 8L6 13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <button className="btn-ghost" onClick={reload} aria-label="Reload" title="Reload">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
          <path d="M13 8A5 5 0 1 1 8 3M13 3v3h-3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      <form onSubmit={onSubmit} className="flex-1 mx-2">
        <div className={`relative flex items-center h-9 rounded-xl transition-all duration-150 ${
          focused
            ? 'bg-surface-0 border border-accent shadow-[0_0_0_3px_rgba(59,109,246,0.12)]'
            : 'bg-surface-0/70 border border-surface-300/60 hover:border-surface-400'
        }`}>
          {/* Security indicator */}
          <div className="pl-3 pr-2 flex items-center shrink-0">
            {urlValue && isSecure ? (
              <svg width="13" height="13" viewBox="0 0 14 14" fill="none">
                <path d="M7 1L11 3V7C11 9.5 9.2 11.5 7 12C4.8 11.5 3 9.5 3 7V3L7 1Z" fill="#30a46c" opacity="0.15" />
                <path d="M7 1L11 3V7C11 9.5 9.2 11.5 7 12C4.8 11.5 3 9.5 3 7V3L7 1Z" stroke="#30a46c" strokeWidth="1.2" strokeLinejoin="round" />
              </svg>
            ) : urlValue ? (
              <svg width="13" height="13" viewBox="0 0 14 14" fill="none">
                <circle cx="7" cy="7" r="5" stroke="#94a3b8" strokeWidth="1.2" />
                <path d="M7 4v3l2 1" stroke="#94a3b8" strokeWidth="1.2" strokeLinecap="round" />
              </svg>
            ) : (
              <svg width="13" height="13" viewBox="0 0 14 14" fill="none">
                <circle cx="6" cy="6" r="4.5" stroke="#94a3b8" strokeWidth="1.2" />
                <path d="M9.5 9.5L12 12" stroke="#94a3b8" strokeWidth="1.2" strokeLinecap="round" />
              </svg>
            )}
          </div>
          <input
            ref={inputRef}
            value={urlValue}
            onChange={(e) => setUrlValue(e.target.value)}
            onFocus={() => { setFocused(true); setUrlValue(activeTab?.url && activeTab.url !== 'about:blank' ? activeTab.url : ''); setTimeout(() => inputRef.current?.select(), 0) }}
            onBlur={() => setFocused(false)}
            placeholder="Search or enter address"
            className="flex-1 bg-transparent text-sm text-ink-900 placeholder:text-ink-400 focus:outline-none h-full"
            spellCheck={false}
          />
        </div>
      </form>

      <button
        className="btn-ghost"
        onClick={() => activeId && window.ton.tab.openDevtools(activeId)}
        aria-label="Developer tools"
        title="Developer tools"
      >
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
          <path d="M5 6L2 8L5 10M11 6L14 8L11 10M9 4L7 12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      <button
        className={`btn-ghost ${sidebarOpen ? 'text-accent !bg-accent-soft' : ''}`}
        onClick={toggleSidebar}
        aria-label="Toggle AI sidebar"
        title="Toggle AI sidebar (Ctrl+B)"
      >
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
          <rect x="2" y="3" width="12" height="10" rx="2" stroke="currentColor" strokeWidth="1.6" />
          <path d="M10 3V13" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      </button>

      <button className="btn-ghost" onClick={() => openSettings(true)} aria-label="Settings" title="Settings">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
          <circle cx="8" cy="8" r="2" stroke="currentColor" strokeWidth="1.6" />
          <path d="M8 1V3M8 13V15M15 8H13M3 8H1M12.95 3.05L11.54 4.46M4.46 11.54L3.05 12.95M12.95 12.95L11.54 11.54M4.46 4.46L3.05 3.05" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  )
}
