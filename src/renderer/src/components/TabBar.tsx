import { useBrowser } from '../store/browser'

export function TabBar() {
  const tabs = useBrowser((s) => s.tabs)
  const activeId = useBrowser((s) => s.activeId)
  const setActive = useBrowser((s) => s.setActive)
  const closeTab = useBrowser((s) => s.closeTab)
  const newTab = useBrowser((s) => s.newTab)

  return (
    <div className="flex items-center h-10 px-2 gap-1 glass border-b border-surface-300/40 overflow-x-auto">
      {tabs.map((tab) => {
        const isActive = tab.id === activeId
        return (
          <div
            key={tab.id}
            onClick={() => setActive(tab.id)}
            className={`group flex items-center gap-2 h-8 pl-3 pr-2 rounded-lg cursor-pointer min-w-[150px] max-w-[230px] transition-all duration-150 ${
              isActive
                ? 'bg-surface-0 text-ink-900 shadow-raised border border-surface-300/70'
                : 'text-ink-500 hover:bg-surface-0/50 hover:text-ink-700 border border-transparent'
            }`}
          >
            {tab.isLoading ? (
              <span className="h-3.5 w-3.5 rounded-full border-2 border-accent border-t-transparent animate-spin shrink-0" />
            ) : tab.favicon ? (
              <img src={tab.favicon} alt="" className="h-4 w-4 rounded-sm shrink-0" />
            ) : (
              <span className="h-4 w-4 rounded-sm bg-surface-300 shrink-0" />
            )}
            <span className="flex-1 truncate text-xs font-medium">{tab.title || 'New Tab'}</span>
            <button
              onClick={(e) => {
                e.stopPropagation()
                closeTab(tab.id)
              }}
              className={`h-5 w-5 rounded-md flex items-center justify-center transition-all shrink-0 ${
                isActive
                  ? 'opacity-60 hover:opacity-100 hover:bg-surface-300 text-ink-500 hover:text-ink-800'
                  : 'opacity-0 group-hover:opacity-60 hover:!opacity-100 hover:bg-surface-300 text-ink-500 hover:text-ink-800'
              }`}
              aria-label="Close tab"
            >
              <svg width="9" height="9" viewBox="0 0 10 10" fill="none">
                <path d="M1 1L9 9M9 1L1 9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        )
      })}
      <button
        onClick={() => newTab('about:blank')}
        className="btn-ghost h-8 w-8 shrink-0"
        aria-label="New tab"
        title="New tab (Ctrl+T)"
      >
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
          <path d="M7 1V13M1 7H13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  )
}
