import { useEffect, useState } from 'react'

export function WindowControls() {
  const [maximized, setMaximized] = useState(false)

  useEffect(() => {
    window.ton.window.isMaximized().then(setMaximized)
    const unsub = window.ton.window.onMaximizeChange(setMaximized)
    return unsub
  }, [])

  return (
    <div className="flex items-center gap-0.5 ml-1 -mr-1">
      <button
        onClick={() => window.ton.window.minimize()}
        className="h-8 w-8 rounded-lg flex items-center justify-center text-ink-500 hover:text-ink-800 hover:bg-surface-300/50 transition-all"
        aria-label="Minimize"
        title="Minimize"
      >
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
          <path d="M3 7H11" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </button>
      <button
        onClick={() => window.ton.window.maximize()}
        className="h-8 w-8 rounded-lg flex items-center justify-center text-ink-500 hover:text-ink-800 hover:bg-surface-300/50 transition-all"
        aria-label={maximized ? 'Restore' : 'Maximize'}
        title={maximized ? 'Restore' : 'Maximize'}
      >
        {maximized ? (
          <svg width="13" height="13" viewBox="0 0 14 14" fill="none">
            <rect x="3" y="5" width="7" height="6" rx="1" stroke="currentColor" strokeWidth="1.4" />
            <path d="M5 5V3.5C5 3.2 5.2 3 5.5 3H11C11.3 3 11.5 3.2 11.5 3.5V9C11.5 9.3 11.3 9.5 11 9.5H9.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
        ) : (
          <svg width="13" height="13" viewBox="0 0 14 14" fill="none">
            <rect x="3" y="3" width="8" height="8" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
          </svg>
        )}
      </button>
      <button
        onClick={() => window.ton.window.close()}
        className="h-8 w-8 rounded-lg flex items-center justify-center text-ink-500 hover:text-white hover:bg-danger transition-all"
        aria-label="Close"
        title="Close"
      >
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
          <path d="M3 3L11 11M11 3L3 11" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  )
}
