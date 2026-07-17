import { useEffect, useMemo, useRef, useState } from 'react'
import { useBrowser } from '../store/browser'
import { useAI } from '../store/ai'

interface Command {
  id: string
  label: string
  hint?: string
  run: () => void
  group: string
}

export function CommandPalette() {
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const browser = useBrowser()
  const ai = useAI()

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const commands = useMemo<Command[]>(() => {
    const close = () => browser.openPalette(false)
    const base: Command[] = [
      { id: 'new-tab', label: 'New tab', hint: 'Ctrl+T', group: 'Tabs', run: () => { browser.newTab('about:blank'); close() } },
      { id: 'close-tab', label: 'Close current tab', hint: 'Ctrl+W', group: 'Tabs', run: () => { if (browser.activeId) browser.closeTab(browser.activeId); close() } },
      { id: 'reload', label: 'Reload page', group: 'Tabs', run: () => { browser.reload(); close() } },
      { id: 'toggle-sidebar', label: 'Toggle AI sidebar', hint: 'Ctrl+B', group: 'View', run: () => { browser.toggleSidebar(); close() } },
      { id: 'settings', label: 'Open settings', group: 'View', run: () => { browser.openSettings(true); close() } },
      { id: 'devtools', label: 'Open developer tools', group: 'View', run: () => { if (browser.activeId) window.ton.tab.openDevtools(browser.activeId); close() } },
      { id: 'ai-summarize', label: 'Summarize this page', group: 'AI', run: () => { ai.setMode('agent'); ai.setAgentGoal('Summarize the current page in 5 bullet points.'); ai.runAgent(); close() } },
      { id: 'ai-extract-text', label: 'Extract main text content', group: 'AI', run: () => { ai.setMode('agent'); ai.setAgentGoal('Extract and return the main readable text content of this page.'); ai.runAgent(); close() } },
      { id: 'ai-find-pricing', label: 'Find the pricing page', group: 'AI', run: () => { ai.setMode('agent'); ai.setAgentGoal('Find the pricing page on this site and report the plans and prices.'); ai.runAgent(); close() } },
      { id: 'ai-translate', label: 'Translate page to English', group: 'AI', run: () => { ai.setMode('agent'); ai.setAgentGoal('If the page is not in English, identify the language and translate the main content to English.'); ai.runAgent(); close() } }
    ]
    if (!query) return base
    const q = query.toLowerCase()
    const filtered = base.filter((c) => c.label.toLowerCase().includes(q) || c.group.toLowerCase().includes(q))
    // Add a web search command at the top
    filtered.unshift({
      id: 'web-search',
      label: `Search the web for "${query}"`,
      hint: '↵',
      group: 'Search',
      run: () => { browser.search(query); close() }
    })
    return filtered
  }, [query, browser, ai])

  useEffect(() => {
    setSelected(0)
  }, [query])

  const grouped = useMemo(() => {
    const map = new Map<string, Command[]>()
    for (const c of commands) {
      if (!map.has(c.group)) map.set(c.group, [])
      map.get(c.group)!.push(c)
    }
    return Array.from(map.entries())
  }, [commands])

  let flatIndex = -1

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh] modal-overlay backdrop-blur-sm animate-fade-in"
      onClick={() => browser.openPalette(false)}
    >
      <div
        className="w-[580px] max-w-[90vw] glass-panel rounded-2xl overflow-hidden animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search input */}
        <div className="flex items-center px-4 h-14 border-b border-white/10">
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" className="text-ink-400 shrink-0">
            <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.6" />
            <path d="M12 12L15.5 15.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setSelected((s) => Math.min(s + 1, commands.length - 1)) }
              else if (e.key === 'ArrowUp') { e.preventDefault(); setSelected((s) => Math.max(s - 1, 0)) }
              else if (e.key === 'Enter') { e.preventDefault(); commands[selected]?.run() }
              else if (e.key === 'Escape') { browser.openPalette(false) }
            }}
            placeholder="Type a command or ask the AI…"
            className="flex-1 bg-transparent px-3 text-sm text-ink-900 placeholder:text-ink-400 focus:outline-none"
          />
          <kbd className="text-[10px] text-ink-400 bg-white/10 border border-white/15 rounded px-1.5 py-0.5 font-mono">ESC</kbd>
        </div>

        {/* Results */}
        <div className="max-h-[50vh] overflow-y-auto py-2">
          {grouped.map(([group, cmds]) => (
            <div key={group}>
              <div className="px-4 py-1.5 text-[10px] uppercase tracking-wider text-ink-400 font-semibold">{group}</div>
              {cmds.map((cmd) => {
                flatIndex += 1
                const idx = flatIndex
                const isSel = idx === selected
                return (
                  <button
                    key={cmd.id}
                    onMouseEnter={() => setSelected(idx)}
                    onClick={() => cmd.run()}
                    className={`w-full flex items-center justify-between px-4 h-10 text-sm transition-all ${
                      isSel ? 'bg-accent-soft text-accent' : 'text-ink-700 hover:bg-white/5'
                    }`}
                  >
                    <span className="font-medium">{cmd.label}</span>
                    {cmd.hint && <span className="text-[11px] text-ink-400 font-mono">{cmd.hint}</span>}
                  </button>
                )
              })}
            </div>
          ))}
          {commands.length === 0 && (
            <div className="px-4 py-8 text-center text-sm text-ink-400">No commands found</div>
          )}
        </div>
      </div>
    </div>
  )
}
