import { useEffect, useRef, useState } from 'react'
import { useBrowser } from '../store/browser'
import { ActionButton } from './ActionButton'

export function Toolbar() {
  const activeId = useBrowser((s) => s.activeId)
  const tabs = useBrowser((s) => s.tabs)
  const navigate = useBrowser((s) => s.navigate)
  const goBack = useBrowser((s) => s.goBack)
  const goForward = useBrowser((s) => s.goForward)
  const reload = useBrowser((s) => s.reload)
  const toggleSidebar = useBrowser((s) => s.toggleSidebar)
  const sidebarOpen = useBrowser((s) => s.sidebarOpen)

  const activeTab = tabs.find((t) => t.id === activeId)
  const searchQuery = useBrowser((s) => s.searchQuery)
  const [urlValue, setUrlValue] = useState('')
  const [focused, setFocused] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (focused) return
    if (searchQuery) {
      setUrlValue(searchQuery)
    } else if (activeTab) {
      setUrlValue(activeTab.url === 'about:blank' ? '' : activeTab.url)
    }
  }, [activeTab?.url, focused, searchQuery])

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const v = urlValue.trim()
    if (v) {
      // Check if it's a URL or a search query
      if (/^https?:\/\//i.test(v) || (/^[\w-]+(\.[\w-]+)+.*$/.test(v) && !/\s/.test(v))) {
        navigate(v)
      } else {
        // Search query — show search results page
        useBrowser.getState().search(v)
      }
      inputRef.current?.blur()
    }
  }

  const isSecure = activeTab?.url.startsWith('https://')

  return (
    <div className="flex items-center gap-1 h-11 px-3 glass border-b border-white/10 shrink-0">
      <NavButton onClick={goBack} disabled={!activeTab?.canGoBack} label="Back">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
          <path d="M10 3L5 8L10 13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </NavButton>
      <NavButton onClick={goForward} disabled={!activeTab?.canGoForward} label="Forward">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
          <path d="M6 3L11 8L6 13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </NavButton>
      <NavButton onClick={reload} label="Reload">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
          <path d="M13 8A5 5 0 1 1 8 3M13 3v3h-3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </NavButton>

      <form onSubmit={onSubmit} className="flex-1 mx-2">
        <div className={`relative flex items-center h-9 rounded-xl transition-all duration-150 ${
          focused
            ? 'bg-white/10 border border-accent shadow-[0_0_0_3px_rgb(var(--c-accent-ring)/0.18)]'
            : 'bg-white/5 border border-white/10 hover:border-white/20'
        }`}>
          {/* Security indicator */}
          <div className="pl-3 pr-2 flex items-center shrink-0">
            {urlValue && isSecure ? (
              <svg width="13" height="13" viewBox="0 0 14 14" fill="none">
                <path d="M7 1L11 3V7C11 9.5 9.2 11.5 7 12C4.8 11.5 3 9.5 3 7V3L7 1Z" fill="rgb(var(--c-success) / 0.15)" />
                <path d="M7 1L11 3V7C11 9.5 9.2 11.5 7 12C4.8 11.5 3 9.5 3 7V3L7 1Z" stroke="rgb(var(--c-success))" strokeWidth="1.2" strokeLinejoin="round" />
              </svg>
            ) : urlValue ? (
              <svg width="13" height="13" viewBox="0 0 14 14" fill="none">
                <circle cx="7" cy="7" r="5" stroke="rgb(var(--c-ink-400))" strokeWidth="1.2" />
                <path d="M7 4v3l2 1" stroke="rgb(var(--c-ink-400))" strokeWidth="1.2" strokeLinecap="round" />
              </svg>
            ) : (
              <svg width="13" height="13" viewBox="0 0 14 14" fill="none">
                <circle cx="6" cy="6" r="4.5" stroke="rgb(var(--c-ink-400))" strokeWidth="1.2" />
                <path d="M9.5 9.5L12 12" stroke="rgb(var(--c-ink-400))" strokeWidth="1.2" strokeLinecap="round" />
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

      <ActionButton
        onClick={() => activeId && window.ton.tab.openDevtools(activeId)}
        title="Developer tools"
        ariaLabel="Developer tools"
      >
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
          <path d="M5 6L2 8L5 10M11 6L14 8L11 10M9 4L7 12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </ActionButton>

      <ActionButton
        onClick={toggleSidebar}
        title="Toggle AI sidebar (Ctrl+B)"
        ariaLabel="Toggle AI sidebar"
        active={sidebarOpen}
      >
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
          <rect x="2" y="3" width="12" height="10" rx="2" stroke="currentColor" strokeWidth="1.6" />
          <path d="M10 3V13" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      </ActionButton>
    </div>
  )
}

function NavButton({ onClick, disabled, label, children }: { onClick: () => void; disabled?: boolean; label: string; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="h-8 w-8 rounded-lg flex items-center justify-center text-ink-600 hover:text-ink-900 hover:bg-white/10 transition-all disabled:text-ink-400 disabled:hover:bg-transparent disabled:cursor-default"
      aria-label={label}
      title={label}
    >
      {children}
    </button>
  )
}
