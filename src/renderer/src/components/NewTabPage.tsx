import { useEffect, useRef, useState } from 'react'
import { useBrowser } from '../store/browser'

// Cycling search queries for the animated sidebar.
const CYCLE_QUERIES = [
  'how to build a browser',
  'best AI models 2025',
  'electron frameless window',
  'pixel art tutorial',
  'ollama local LLM setup',
  'react state management',
  'css grid vs flexbox',
  'typescript generics guide',
  'webgpu vs webgl',
  'rust async runtime',
]

export function NewTabPage() {
  const navigate = useBrowser((s) => s.navigate)
  const [query, setQuery] = useState('')
  const [isTyping, setIsTyping] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  // Cycling animated search in the sidebar.
  const [cycleIndex, setCycleIndex] = useState(0)
  const [typedText, setTypedText] = useState('')
  const [fadeKey, setFadeKey] = useState(0)

  useEffect(() => {
    if (isTyping) return
    const interval = setInterval(() => {
      setCycleIndex((i) => (i + 1) % CYCLE_QUERIES.length)
      setFadeKey((k) => k + 1)
    }, 2000)
    return () => clearInterval(interval)
  }, [isTyping])

  // Typewriter effect for the current cycling query.
  useEffect(() => {
    if (isTyping) return
    const target = CYCLE_QUERIES[cycleIndex]
    setTypedText('')
    let charIdx = 0
    const typer = setInterval(() => {
      charIdx++
      setTypedText(target.substring(0, charIdx))
      if (charIdx >= target.length) clearInterval(typer)
    }, 60)
    return () => clearInterval(typer)
  }, [cycleIndex, isTyping])

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const q = query.trim()
    if (q) {
      navigate(q)
    }
  }

  return (
    <div className="flex h-full w-full bg-surface-100">
      {/* Main area: title + search bar */}
      <div className="flex-1 flex flex-col items-center justify-center px-8 relative overflow-hidden">
        {/* Ambient pixel grid background */}
        <PixelGridBackground />

        {/* TON BROWSER pixel art title */}
        <div className="relative z-10 mb-10 scanline">
          <PixelArtTitle />
        </div>

        {/* Search bar */}
        <form onSubmit={onSubmit} className="relative z-10 w-full max-w-[560px]">
          <div className={`flex items-center h-14 rounded-2xl transition-all duration-200 ${
            isTyping
              ? 'bg-surface-0 border-2 border-accent shadow-[0_0_0_4px_rgb(var(--c-accent-ring)/0.15)]'
              : 'bg-surface-0/80 border-2 border-surface-300/60 hover:border-surface-400/80 shadow-raised'
          }`}>
            {/* Search icon */}
            <div className="pl-5 pr-3 shrink-0">
              <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
                <circle cx="9.5" cy="9.5" r="7" stroke="rgb(var(--c-ink-500))" strokeWidth="2" />
                <path d="M14.5 14.5L19 19" stroke="rgb(var(--c-ink-500))" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </div>
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setIsTyping(e.target.value.length > 0)
              }}
              onFocus={() => { if (query) setIsTyping(true) }}
              placeholder="Search the web or enter an address"
              className="flex-1 bg-transparent text-base text-ink-900 placeholder:text-ink-500 focus:outline-none h-full"
              spellCheck={false}
              autoFocus
            />
            {query && (
              <button
                type="button"
                onClick={() => { setQuery(''); setIsTyping(false); inputRef.current?.focus() }}
                className="pr-3 pl-1 shrink-0 text-ink-500 hover:text-ink-800 transition-colors"
                aria-label="Clear"
              >
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                  <path d="M4 4L14 14M14 4L4 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
            )}
            <button
              type="submit"
              className="mr-2 h-10 px-5 rounded-xl bg-accent text-white text-sm font-medium hover:bg-accent-hover transition-all shadow-button shrink-0"
            >
              Search
            </button>
          </div>
        </form>

        {/* Quick links */}
        <div className="relative z-10 mt-8 flex gap-3">
          {[
            { label: 'DuckDuckGo', url: 'https://duckduckgo.com', color: 'bg-success' },
            { label: 'GitHub', url: 'https://github.com', color: 'bg-accent' },
            { label: 'YouTube', url: 'https://youtube.com', color: 'bg-danger' },
            { label: 'Wikipedia', url: 'https://wikipedia.org', color: 'bg-warn' },
          ].map((link) => (
            <button
              key={link.label}
              onClick={() => navigate(link.url)}
              className="flex flex-col items-center gap-2 group"
            >
              <div className={`h-12 w-12 rounded-xl ${link.color} flex items-center justify-center text-white font-bold text-lg shadow-raised group-hover:scale-110 transition-transform`}>
                {link.label[0]}
              </div>
              <span className="text-xs text-ink-600 group-hover:text-ink-900 transition-colors">{link.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Animated search sidebar */}
      {!isTyping && <AnimatedSearchSidebar typedText={typedText} fadeKey={fadeKey} onPick={navigate} />}
    </div>
  )
}

/* ---- TON BROWSER pixel art title ---- */
function PixelArtTitle() {
  // Each letter is rendered as a grid of pixel blocks.
  // We use a simple 5x5 pixel font for "TON" and "BROWSER".
  const line1 = 'TON'
  const line2 = 'BROWSER'

  return (
    <div className="flex flex-col items-center gap-2">
      {/* TON */}
      <div className="flex gap-3">
        {line1.split('').map((ch, i) => (
          <PixelLetter key={i} char={ch} size={6} color="accent" delay={i * 0.15} />
        ))}
      </div>
      {/* BROWSER */}
      <div className="flex gap-1.5">
        {line2.split('').map((ch, i) => (
          <PixelLetter key={i} char={ch} size={4} color="ink-700" delay={0.3 + i * 0.08} />
        ))}
      </div>
      {/* Decorative bouncing pixels */}
      <div className="flex gap-1.5 mt-2">
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="rounded-sm"
            style={{
              width: 4,
              height: 4,
              background: 'rgb(var(--c-accent))',
              animation: `pixel-bounce 1.5s ease-in-out ${i * 0.12}s infinite`,
            }}
          />
        ))}
      </div>
    </div>
  )
}

// 5x5 pixel font definitions for the letters we need.
const PIXEL_FONT: Record<string, string[]> = {
  T: ['11111', '00100', '00100', '00100', '00100'],
  O: ['01110', '10001', '10001', '10001', '01110'],
  N: ['10001', '11001', '10101', '10011', '10001'],
  B: ['11110', '10001', '11110', '10001', '11110'],
  R: ['11110', '10001', '11110', '10100', '10011'],
  W: ['10001', '10001', '10101', '11011', '10001'],
  S: ['01111', '10000', '01110', '00001', '11110'],
  E: ['11111', '10000', '11110', '10000', '11111'],
  P: ['11110', '10001', '11110', '10000', '10000'],
}

function PixelLetter({ char, size, color, delay }: { char: string; size: number; color: string; delay: number }) {
  const grid = PIXEL_FONT[char.toUpperCase()]
  if (!grid) return null
  const gap = 1
  return (
    <div className="flex flex-col" style={{ gap }}>
      {grid.map((row, y) => (
        <div key={y} className="flex" style={{ gap }}>
          {row.split('').map((cell, x) => (
            <div
              key={x}
              style={{
                width: size,
                height: size,
                background: cell === '1' ? `rgb(var(--c-${color}))` : 'transparent',
                borderRadius: 1,
                animation: cell === '1' ? `pixel-pulse 2s ease-in-out ${delay + (x + y) * 0.03}s infinite` : undefined,
              }}
            />
          ))}
        </div>
      ))}
    </div>
  )
}

/* ---- Animated search sidebar ---- */
function AnimatedSearchSidebar({
  typedText,
  fadeKey,
  onPick
}: {
  typedText: string
  fadeKey: number
  onPick: (q: string) => void
}) {
  const currentQuery = CYCLE_QUERIES[(fadeKey) % CYCLE_QUERIES.length]

  return (
    <div className="w-[300px] shrink-0 border-l border-surface-300/40 bg-surface-200/40 flex flex-col p-4 gap-3 overflow-hidden">
      <div className="flex items-center gap-2 text-xs text-ink-500 font-semibold uppercase tracking-wider">
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
          <circle cx="6" cy="6" r="4.5" stroke="currentColor" strokeWidth="1.4" />
          <path d="M9.5 9.5L12 12" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
        Live Searches
      </div>

      {/* Animated typing display */}
      <div key={fadeKey} className="slide-in-left rounded-xl bg-surface-0/80 border border-surface-300/40 px-4 py-3 shadow-raised">
        <div className="flex items-center gap-2 mb-1">
          <span className="h-2 w-2 rounded-full bg-success animate-pulse" />
          <span className="text-[10px] text-ink-500 font-medium uppercase tracking-wider">Searching</span>
        </div>
        <div className="text-sm text-ink-800 font-mono">
          {typedText}
          <span className="cursor-blink text-accent">▊</span>
        </div>
      </div>

      {/* Suggestion list — shows the current cycling query as a clickable item */}
      <div className="flex flex-col gap-1.5">
        {CYCLE_QUERIES.map((q, i) => {
          const isActive = i === (fadeKey % CYCLE_QUERIES.length)
          return (
            <button
              key={i}
              onClick={() => onPick(q)}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-sm transition-all ${
                isActive
                  ? 'bg-accent-soft text-accent border border-accent/30'
                  : 'text-ink-600 hover:bg-surface-300/40 hover:text-ink-900'
              }`}
            >
              <svg width="13" height="13" viewBox="0 0 14 14" fill="none" className="shrink-0">
                <circle cx="6" cy="6" r="4.5" stroke="currentColor" strokeWidth="1.3" />
                <path d="M9.5 9.5L12 12" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
              </svg>
              <span className="truncate">{q}</span>
              {isActive && (
                <span className="ml-auto text-[10px] text-accent font-semibold uppercase">live</span>
              )}
            </button>
          )
        })}
      </div>

      {/* Footer hint */}
      <div className="mt-auto text-center text-[11px] text-ink-400">
        Start typing to hide this panel
      </div>
    </div>
  )
}

/* ---- Pixel grid background ---- */
function PixelGridBackground() {
  return (
    <div className="absolute inset-0 opacity-[0.04] pointer-events-none"
      style={{
        backgroundImage: `
          linear-gradient(rgb(var(--c-ink-700)) 1px, transparent 1px),
          linear-gradient(90deg, rgb(var(--c-ink-700)) 1px, transparent 1px)
        `,
        backgroundSize: '24px 24px',
      }}
    />
  )
}
