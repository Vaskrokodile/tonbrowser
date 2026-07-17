import { useEffect, useRef, useState } from 'react'
import { useBrowser } from '../store/browser'

// Cycling search queries for the animated search display.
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

  // Cycling animated search.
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
      // Check if it's a URL or a search query
      if (/^https?:\/\//i.test(q) || (/^[\w-]+(\.[\w-]+)+.*$/.test(q) && !/\s/.test(q))) {
        navigate(q)
      } else {
        // It's a search query — show the search results page
        useBrowser.getState().search(q)
      }
    }
  }

  return (
    <div className="flex h-full w-full bg-surface-100 relative overflow-hidden">
      {/* Ambient pixel grid background */}
      <PixelGridBackground />

      {/* Main content */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-8">
        {/* TON BROWSER pixel art title */}
        <div className="mb-10 scanline">
          <PixelArtTitle />
        </div>

        {/* Search bar */}
        <form onSubmit={onSubmit} className="w-full max-w-[560px]">
          <div className={`flex items-center h-14 rounded-2xl transition-all duration-200 ${
            isTyping
              ? 'bg-white/10 border-2 border-accent shadow-[0_0_0_4px_rgb(var(--c-accent-ring)/0.15)]'
              : 'bg-white/8 border-2 border-white/10 hover:border-white/20 shadow-raised backdrop-blur-xl'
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
              className="mr-2 h-10 px-5 rounded-xl bg-gradient-to-br from-accent-hover to-accent text-white text-sm font-medium hover:from-accent-hover hover:to-accent transition-all shadow-button shrink-0 border border-accent/60"
            >
              Search
            </button>
          </div>
        </form>

        {/* Animated cycling search — hides when typing */}
        {!isTyping && (
          <div className="mt-6 w-full max-w-[560px]">
            <AnimatedSearchBox typedText={typedText} fadeKey={fadeKey} onPick={navigate} />
          </div>
        )}

        {/* Quick links */}
        <div className="mt-8 flex gap-3">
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
              <div className={`h-12 w-12 rounded-xl ${link.color} flex items-center justify-center text-white font-bold text-lg shadow-raised group-hover:scale-110 transition-transform border border-white/20`}>
                {link.label[0]}
              </div>
              <span className="text-xs text-ink-600 group-hover:text-ink-900 transition-colors">{link.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

/* ---- Animated cycling search box (below the search bar) ---- */
function AnimatedSearchBox({
  typedText,
  fadeKey,
  onPick
}: {
  typedText: string
  fadeKey: number
  onPick: (q: string) => void
}) {
  const activeIdx = fadeKey % CYCLE_QUERIES.length

  return (
    <div className="flex flex-col gap-2">
      {/* Live typing display */}
      <div key={fadeKey} className="slide-in-left flex items-center gap-3 rounded-xl bg-white/5 border border-white/10 px-4 py-3 shadow-raised backdrop-blur-sm">
        <span className="h-2 w-2 rounded-full bg-success animate-pulse shrink-0" />
        <span className="text-[10px] text-ink-500 font-medium uppercase tracking-wider shrink-0">Searching</span>
        <span className="text-sm text-ink-800 font-mono truncate">
          {typedText}
          <span className="cursor-blink text-accent">▊</span>
        </span>
      </div>

      {/* Suggestion chips — horizontally scrollable */}
      <div className="flex gap-2 flex-wrap">
        {CYCLE_QUERIES.map((q, i) => {
          const isActive = i === activeIdx
          return (
            <button
              key={i}
              onClick={() => onPick(q)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs transition-all ${
                isActive
                  ? 'bg-accent-soft text-accent border border-accent/30'
                  : 'text-ink-600 hover:bg-white/10 hover:text-ink-900 border border-transparent'
              }`}
            >
              <svg width="11" height="11" viewBox="0 0 14 14" fill="none" className="shrink-0">
                <circle cx="6" cy="6" r="4.5" stroke="currentColor" strokeWidth="1.3" />
                <path d="M9.5 9.5L12 12" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
              </svg>
              <span className="truncate max-w-[180px]">{q}</span>
              {isActive && <span className="text-accent font-semibold">●</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/* ---- TON BROWSER pixel art title ---- */
function PixelArtTitle() {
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
