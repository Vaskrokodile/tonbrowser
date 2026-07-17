import { useAI } from '../store/ai'

export function AgentConfirmDialog() {
  const pending = useAI((s) => s.pendingConfirm)
  const respond = useAI((s) => s.respondConfirm)

  if (!pending) return null
  const { action } = pending

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center modal-overlay-strong backdrop-blur-sm animate-fade-in">
      <div className="w-[460px] max-w-[90vw] glass-panel rounded-2xl overflow-hidden animate-slide-up">
        <div className="px-5 pt-5 pb-3">
          <div className="flex items-center gap-3 mb-3">
            <div className="h-10 w-10 rounded-xl bg-warn/10 flex items-center justify-center shrink-0">
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none" className="text-warn">
                <path d="M10 2L18 17H2L10 2Z" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M10 8V12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                <circle cx="10" cy="14.5" r="0.8" fill="currentColor" />
              </svg>
            </div>
            <div>
              <h2 className="text-sm font-semibold text-ink-900">Agent wants to act</h2>
              <p className="text-xs text-ink-500 mt-0.5">Review before approving</p>
            </div>
          </div>
          <div className="rounded-xl border border-surface-300/60 bg-surface-0/70 px-3.5 py-3">
            <div className="text-[10px] uppercase tracking-wider text-ink-400 font-semibold mb-1">Action</div>
            <div className="text-sm text-ink-900 font-mono">{action.summary}</div>
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 px-5 h-16 border-t border-surface-300/40">
          <button onClick={() => respond(false)} className="btn-secondary h-9">Reject</button>
          <button onClick={() => respond(true)} className="btn-accent h-9">Approve</button>
        </div>
      </div>
    </div>
  )
}
