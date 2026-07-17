import { useEffect, useRef, useState } from 'react'
import { useBrowser } from '../store/browser'
import type { WebSearchResult } from '@shared/types'
import { ton } from '../lib/api'

export function SearchResultsPage() {
  const query = useBrowser((s) => s.searchQuery)
  const navigate = useBrowser((s) => s.navigate)
  const clearSearch = useBrowser((s) => s.clearSearch)

  const [aiAnswer, setAiAnswer] = useState('')
  const [aiStreaming, setAiStreaming] = useState(true)
  const [aiError, setAiError] = useState<string | null>(null)
  const [aiCollapsed, setAiCollapsed] = useState(false)
  const [webResults, setWebResults] = useState<WebSearchResult[]>([])
  const [webLoading, setWebLoading] = useState(true)
  const [newQuery, setNewQuery] = useState(query ?? '')
  const scrollRef = useRef<HTMLDivElement>(null)

  // Run AI search + web search when query changes
  useEffect(() => {
    if (!query) return
    setNewQuery(query)
    setAiAnswer('')
    setAiStreaming(true)
    setAiError(null)
    setAiCollapsed(false)
    setWebResults([])
    setWebLoading(true)

    // AI answer (streaming)
    const offChunk = ton.ai.onSearchChunk((delta) => {
      setAiAnswer((prev) => prev + delta)
    })
    const offDone = ton.ai.onSearchDone(() => {
      setAiStreaming(false)
      offChunk()
      offDone()
      offError()
    })
    const offError = ton.ai.onSearchError((err) => {
      setAiError(err)
      setAiStreaming(false)
      offChunk()
      offDone()
      offError()
    })
    ton.ai.search(query)

    // Web search results
    ton.web.search(query).then((results) => {
      setWebResults(results)
      setWebLoading(false)
    })

    return () => {
      offChunk()
      offDone()
      offError()
    }
  }, [query])

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const q = newQuery.trim()
    if (q) {
      if (/^https?:\/\//i.test(q) || (/^[\w-]+(\.[\w-]+)+.*$/.test(q) && !/\s/.test(q))) {
        navigate(q)
      } else {
        useBrowser.getState().search(q)
      }
    }
  }

  if (!query) return null

  return (
    <div className="flex h-full w-full bg-surface-100 overflow-hidden">
      {/* Ambient gradient */}
      <div className="absolute inset-0 pointer-events-none" style={{ background: 'var(--ambient-gradient)' }} />

      <div ref={scrollRef} className="relative flex-1 overflow-y-auto">
        {/* Search bar at top */}
        <div className="sticky top-0 z-10 glass border-b border-white/10 px-6 py-3">
          <form onSubmit={onSubmit} className="max-w-[720px] mx-auto flex items-center gap-3">
            <div className="h-7 w-7 rounded-lg bg-gradient-to-br from-accent to-accent-hover flex items-center justify-center shrink-0 shadow-button">
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <circle cx="7" cy="7" r="5" stroke="white" strokeWidth="1.5" />
                <circle cx="7" cy="7" r="1.8" fill="white" />
              </svg>
            </div>
            <input
              value={newQuery}
              onChange={(e) => setNewQuery(e.target.value)}
              autoFocus
              className="flex-1 h-10 rounded-xl bg-white/8 border border-white/10 px-4 text-sm text-ink-900 placeholder:text-ink-400 focus:outline-none focus:border-accent focus:shadow-[0_0_0_3px_rgb(var(--c-accent-ring)/0.15)] transition-all"
              placeholder="Search or type a URL…"
            />
            <button type="submit" className="btn-primary h-10 px-5 shrink-0">
              Search
            </button>
            <button
              type="button"
              onClick={clearSearch}
              className="btn-secondary h-10 px-4 shrink-0"
              title="Back to new tab"
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path d="M3 3L13 13M13 3L3 13" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </button>
          </form>
        </div>

        <div className="max-w-[720px] mx-auto px-6 py-6 space-y-6">
          {/* AI Answer Panel */}
          <section className="rounded-2xl glass-panel overflow-hidden">
            {/* AI header */}
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <div className="h-7 w-7 rounded-lg bg-gradient-to-br from-accent to-accent-hover flex items-center justify-center shadow-button">
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                    <path d="M7 1.5L8.5 4.5L11.5 5L9.25 7.25L9.75 10.5L7 9L4.25 10.5L4.75 7.25L2.5 5L5.5 4.5L7 1.5Z" fill="white" />
                  </svg>
                </div>
                <div>
                  <div className="text-sm font-semibold text-ink-900">AI Answer</div>
                  <div className="text-[10px] text-ink-500 uppercase tracking-wider">
                    {aiStreaming ? 'Researching…' : aiError ? 'Error' : 'Complete'}
                  </div>
                </div>
              </div>
              {aiStreaming && (
                <span className="h-4 w-4 rounded-full border-2 border-accent border-t-transparent animate-spin" />
              )}
              {!aiStreaming && !aiError && aiAnswer && (
                <button
                  onClick={() => setAiCollapsed(!aiCollapsed)}
                  className="text-xs text-ink-500 hover:text-ink-900 transition-colors flex items-center gap-1"
                >
                  {aiCollapsed ? 'Expand' : 'Collapse'}
                  <svg
                    width="12" height="12" viewBox="0 0 12 12" fill="none"
                    className={`transition-transform ${aiCollapsed ? '' : 'rotate-180'}`}
                  >
                    <path d="M3 4.5L6 7.5L9 4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              )}
            </div>

            {/* AI answer content */}
            {!aiCollapsed && (
              <div className="px-5 py-4">
                {aiError ? (
                  <div className="text-sm text-danger bg-danger/10 rounded-lg px-3 py-2.5 border border-danger/20">
                    {aiError}
                    <div className="text-xs text-ink-500 mt-2">
                      Make sure you have a provider configured in Settings (OpenRouter, Ollama, etc.)
                    </div>
                  </div>
                ) : aiAnswer ? (
                  <MarkdownRenderer content={aiAnswer} />
                ) : (
                  <div className="space-y-2">
                    <div className="h-4 bg-white/5 rounded animate-pulse" style={{ width: '80%' }} />
                    <div className="h-4 bg-white/5 rounded animate-pulse" style={{ width: '65%' }} />
                    <div className="h-4 bg-white/5 rounded animate-pulse" style={{ width: '90%' }} />
                  </div>
                )}
                {aiStreaming && aiAnswer && (
                  <span className="inline-block w-1.5 h-4 bg-accent ml-0.5 align-middle animate-pulse-soft rounded-sm" />
                )}
              </div>
            )}
          </section>

          {/* Web Results */}
          <section>
            <div className="flex items-center gap-2 mb-3">
              <h2 className="text-sm font-semibold text-ink-700">Web Results</h2>
              <span className="text-xs text-ink-500">
                {webLoading ? 'Searching…' : `${webResults.length} results`}
              </span>
            </div>

            {webLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="rounded-xl border border-white/10 bg-white/5 p-4">
                    <div className="h-4 bg-white/5 rounded animate-pulse mb-2" style={{ width: '50%' }} />
                    <div className="h-3 bg-white/5 rounded animate-pulse mb-1.5" style={{ width: '30%' }} />
                    <div className="h-3 bg-white/5 rounded animate-pulse" style={{ width: '80%' }} />
                  </div>
                ))}
              </div>
            ) : webResults.length === 0 ? (
              <div className="rounded-xl border border-white/10 bg-white/5 p-6 text-center">
                <div className="text-sm text-ink-500">No web results found. Try a different query.</div>
              </div>
            ) : (
              <div className="space-y-2">
                {webResults.map((result, i) => (
                  <WebResultCard key={i} result={result} onNavigate={navigate} />
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}

function WebResultCard({ result, onNavigate }: { result: WebSearchResult; onNavigate: (url: string) => void }) {
  let domain = result.url
  try {
    domain = new URL(result.url).hostname
  } catch { /* keep raw url */ }

  return (
    <button
      onClick={() => onNavigate(result.url)}
      className="block w-full text-left rounded-xl border border-white/10 bg-white/5 hover:bg-white/8 hover:border-white/15 px-4 py-3.5 transition-all group"
    >
      <div className="flex items-center gap-2 mb-1">
        {result.favicon ? (
          <img src={result.favicon} alt="" className="h-4 w-4 rounded-sm shrink-0" />
        ) : (
          <div className="h-4 w-4 rounded-sm bg-white/10 shrink-0 flex items-center justify-center text-[8px] text-ink-500 font-bold">
            {domain[0]?.toUpperCase()}
          </div>
        )}
        <span className="text-xs text-ink-500 truncate">{domain}</span>
      </div>
      <h3 className="text-sm font-medium text-accent group-hover:text-accent-hover group-hover:underline transition-colors mb-1">
        {result.title}
      </h3>
      {result.snippet && (
        <p className="text-xs text-ink-600 leading-relaxed line-clamp-2">{result.snippet}</p>
      )}
    </button>
  )
}

// Simple markdown renderer — handles **bold**, *italic*, # headers, - bullets, and paragraphs
function MarkdownRenderer({ content }: { content: string }) {
  const lines = content.split('\n')
  const elements: React.ReactNode[] = []
  let listItems: string[] = []

  const flushList = () => {
    if (listItems.length > 0) {
      elements.push(
        <ul key={`ul-${elements.length}`} className="space-y-1 my-2 ml-4">
          {listItems.map((item, i) => (
            <li key={i} className="text-sm text-ink-700 leading-relaxed flex gap-2">
              <span className="text-accent shrink-0">•</span>
              <span>{renderInline(item)}</span>
            </li>
          ))}
        </ul>
      )
      listItems = []
    }
  }

  lines.forEach((line, i) => {
    const trimmed = line.trim()
    if (trimmed.startsWith('### ')) {
      flushList()
      elements.push(<h4 key={i} className="text-sm font-semibold text-ink-900 mt-3 mb-1">{renderInline(trimmed.slice(4))}</h4>)
    } else if (trimmed.startsWith('## ')) {
      flushList()
      elements.push(<h3 key={i} className="text-base font-semibold text-ink-900 mt-3 mb-1">{renderInline(trimmed.slice(3))}</h3>)
    } else if (trimmed.startsWith('# ')) {
      flushList()
      elements.push(<h2 key={i} className="text-lg font-bold text-ink-900 mt-3 mb-1.5">{renderInline(trimmed.slice(2))}</h2>)
    } else if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      listItems.push(trimmed.slice(2))
    } else if (trimmed === '') {
      flushList()
    } else {
      flushList()
      elements.push(<p key={i} className="text-sm text-ink-700 leading-relaxed my-1">{renderInline(trimmed)}</p>)
    }
  })
  flushList()

  return <div className="space-y-0.5">{elements}</div>
}

function renderInline(text: string): React.ReactNode {
  // Handle **bold** and *italic*
  const parts: React.ReactNode[] = []
  let remaining = text
  let key = 0

  while (remaining.length > 0) {
    const boldMatch = remaining.match(/\*\*(.+?)\*\*/)
    const italicMatch = remaining.match(/\*(.+?)\*/)

    if (boldMatch && boldMatch.index !== undefined) {
      if (boldMatch.index > 0) parts.push(remaining.slice(0, boldMatch.index))
      parts.push(<strong key={key++} className="font-semibold text-ink-900">{boldMatch[1]}</strong>)
      remaining = remaining.slice(boldMatch.index + boldMatch[0].length)
    } else if (italicMatch && italicMatch.index !== undefined) {
      if (italicMatch.index > 0) parts.push(remaining.slice(0, italicMatch.index))
      parts.push(<em key={key++} className="italic">{italicMatch[1]}</em>)
      remaining = remaining.slice(italicMatch.index + italicMatch[0].length)
    } else {
      parts.push(remaining)
      break
    }
  }

  return <>{parts}</>
}
