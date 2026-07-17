import { useEffect, useRef, useState } from 'react'
import { useAI } from '../store/ai'
import { useBrowser } from '../store/browser'

interface Props {
  width: number
}

export function AISidebar({ width }: Props) {
  const mode = useAI((s) => s.mode)
  const setMode = useAI((s) => s.setMode)
  const chat = useAI((s) => s.chat)
  const chatInput = useAI((s) => s.chatInput)
  const setChatInput = useAI((s) => s.setChatInput)
  const isStreaming = useAI((s) => s.isStreaming)
  const withPageContext = useAI((s) => s.withPageContext)
  const setWithPageContext = useAI((s) => s.setWithPageContext)
  const sendChat = useAI((s) => s.sendChat)
  const clearChat = useAI((s) => s.clearChat)

  const agentGoal = useAI((s) => s.agentGoal)
  const setAgentGoal = useAI((s) => s.setAgentGoal)
  const runAgent = useAI((s) => s.runAgent)
  const cancelAgent = useAI((s) => s.cancelAgent)
  const activeRun = useAI((s) => s.activeRun)

  const scrollRef = useRef<HTMLDivElement>(null)
  const [resizing, setResizing] = useState(false)

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }, [chat, activeRun?.steps.length])

  useEffect(() => {
    if (!resizing) return
    const onMove = (e: MouseEvent) => {
      const newWidth = window.innerWidth - e.clientX
      const clamped = Math.max(320, Math.min(560, newWidth))
      useBrowser.getState().setSidebarWidth(clamped)
    }
    const onUp = () => setResizing(false)
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
  }, [resizing])

  const agentRunning = activeRun?.status === 'running' || activeRun?.status === 'paused'

  return (
    <div
      className="relative flex flex-col shrink-0 glass-panel border-l border-surface-300/30"
      style={{ width }}
    >
      {/* Resize handle */}
      <div
        onMouseDown={() => setResizing(true)}
        className="absolute left-[-3px] top-0 bottom-0 w-[6px] cursor-ew-resize hover:bg-accent/20 transition-colors z-10"
      />

      {/* Header with mode switcher + close button */}
      <div className="flex items-center gap-1 px-3 h-12 border-b border-surface-300/30 shrink-0">
        <div className="flex items-center gap-1.5 mr-2">
          <div className="h-6 w-6 rounded-lg bg-gradient-to-br from-accent to-accent-hover flex items-center justify-center shadow-button">
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
              <path d="M6 1.5L7.5 4.5L10.5 5L8.25 7.25L8.75 10.5L6 9L3.25 10.5L3.75 7.25L1.5 5L4.5 4.5L6 1.5Z" fill="white" />
            </svg>
          </div>
        </div>
        <ModeButton active={mode === 'chat'} onClick={() => setMode('chat')}>Chat</ModeButton>
        <ModeButton active={mode === 'agent'} onClick={() => setMode('agent')}>Agent</ModeButton>
        <div className="flex-1" />
        {mode === 'chat' && (
          <label className="flex items-center gap-1.5 text-[11px] text-ink-500 cursor-pointer select-none mr-1">
            <input
              type="checkbox"
              checked={withPageContext}
              onChange={(e) => setWithPageContext(e.target.checked)}
              className="accent-accent h-3.5 w-3.5 rounded"
            />
            <span>Page</span>
          </label>
        )}
        <button
          onClick={() => useBrowser.getState().toggleSidebar()}
          className="h-8 w-8 rounded-lg flex items-center justify-center text-ink-500 hover:text-ink-900 hover:bg-surface-300/50 transition-all shrink-0"
          aria-label="Close sidebar"
          title="Close sidebar (Ctrl+B)"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M3 3L13 13M13 3L3 13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      {mode === 'chat' ? (
        <>
          <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
            {chat.length === 0 && <EmptyState mode="chat" withPageContext={withPageContext} />}
            {chat.map((turn, i) => (
              <Message key={i} role={turn.role} content={turn.content} streaming={turn.streaming} />
            ))}
          </div>

          <div className="px-3 py-3 border-t border-surface-300/40 shrink-0 space-y-2">
            <div className="flex items-center justify-between">
              <button
                onClick={clearChat}
                className="text-[11px] text-ink-400 hover:text-ink-700 transition-colors px-1.5 py-0.5 rounded hover:bg-surface-300/40"
              >
                Clear
              </button>
            </div>
            <ChatInput
              value={chatInput}
              onChange={setChatInput}
              onSend={sendChat}
              disabled={isStreaming}
              placeholder={isStreaming ? 'Generating…' : 'Ask about this page…'}
            />
          </div>
        </>
      ) : (
        <>
          <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
            {!activeRun && <EmptyState mode="agent" />}
            {activeRun && (
              <>
                <div className="rounded-xl border border-surface-300/70 bg-surface-0/80 px-3.5 py-3 shadow-raised">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[10px] uppercase tracking-wider text-ink-400 font-semibold">Goal</span>
                    <StatusBadge status={activeRun.status} />
                  </div>
                  <div className="text-sm text-ink-900 leading-snug">{activeRun.goal}</div>
                </div>

                {activeRun.steps.map((step, i) => (
                  <StepCard key={i} step={step} />
                ))}
              </>
            )}
          </div>

          <div className="px-3 py-3 border-t border-surface-300/40 shrink-0">
            {agentRunning ? (
              <button
                onClick={cancelAgent}
                className="w-full h-10 rounded-xl bg-surface-0 border border-surface-300 hover:border-danger/40 hover:text-danger text-sm text-ink-700 font-medium transition-all shadow-button"
              >
                Stop agent
              </button>
            ) : (
              <ChatInput
                value={agentGoal}
                onChange={setAgentGoal}
                onSend={runAgent}
                disabled={false}
                placeholder="e.g. Find the pricing page and tell me the cheapest plan"
                multiline
                accentSend
              />
            )}
          </div>
        </>
      )}
    </div>
  )
}

function ModeButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`px-3 h-7 rounded-lg text-xs font-medium transition-all duration-150 ${
        active
          ? 'bg-surface-0 text-ink-900 shadow-button border border-surface-300/60'
          : 'text-ink-500 hover:text-ink-800 hover:bg-surface-300/40'
      }`}
    >
      {children}
    </button>
  )
}

function EmptyState({ mode, withPageContext }: { mode: 'chat' | 'agent'; withPageContext?: boolean }) {
  return (
    <div className="text-center py-10 px-3">
      <div className="h-12 w-12 rounded-2xl glass mx-auto mb-3 flex items-center justify-center">
        {mode === 'chat' ? (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <path d="M4 5h16v11H8l-4 4V5z" stroke="currentColor" className="text-ink-400" strokeWidth="1.5" strokeLinejoin="round" />
            <path d="M8 9h8M8 12h5" stroke="currentColor" className="text-ink-400" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        ) : (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="3" stroke="currentColor" className="text-ink-400" strokeWidth="1.5" />
            <path d="M12 2v3M12 19v3M22 12h-3M5 12H2M19.07 4.93l-2.12 2.12M7.05 16.95l-2.12 2.12M19.07 19.07l-2.12-2.12M7.05 7.05L4.93 4.93" stroke="currentColor" className="text-ink-400" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        )}
      </div>
      <div className="text-ink-700 text-sm font-semibold mb-1">
        {mode === 'chat' ? 'AI Companion' : 'Agent Mode'}
      </div>
      <div className="text-ink-500 text-xs leading-relaxed">
        {mode === 'chat'
          ? `Ask anything about the current page or in general.${withPageContext ? ' Page content is included automatically.' : ' Page context is off.'}`
          : 'Describe a goal. The agent will see the page, click, type, and navigate to accomplish it. Sensitive actions ask for your confirmation first.'}
      </div>
    </div>
  )
}

function Message({ role, content, streaming }: { role: 'user' | 'assistant'; content: string; streaming?: boolean }) {
  const isUser = role === 'user'
  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} animate-fade-in`}>
      <div
        className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words ${
          isUser
            ? 'bg-accent text-white rounded-br-md shadow-button'
            : 'bg-surface-0/80 text-ink-800 border border-surface-300/40 rounded-bl-md shadow-raised'
        }`}
      >
        {content || (streaming ? <span className="text-ink-400">…</span> : '')}
        {streaming && content && <span className="inline-block w-1.5 h-4 bg-accent ml-0.5 align-middle animate-pulse-soft rounded-sm" />}
      </div>
    </div>
  )
}

function StepCard({ step }: { step: import('@shared/types').AgentStep }) {
  const statusMeta: Record<string, { dot: string; label: string; text: string }> = {
    pending: { dot: 'bg-ink-300', label: 'Pending', text: 'text-ink-500' },
    confirming: { dot: 'bg-warn', label: 'Confirming', text: 'text-warn' },
    running: { dot: 'bg-accent animate-pulse', label: 'Running', text: 'text-accent' },
    done: { dot: 'bg-success', label: 'Done', text: 'text-success' },
    error: { dot: 'bg-danger', label: 'Error', text: 'text-danger' },
    cancelled: { dot: 'bg-ink-300', label: 'Cancelled', text: 'text-ink-400' }
  }
  const meta = statusMeta[step.status] ?? statusMeta.pending

  return (
    <div className="rounded-xl border border-surface-300/60 bg-surface-0/70 px-3.5 py-2.5 shadow-raised animate-slide-in-right">
      {step.thought && (
        <div className="text-xs text-ink-600 mb-2 leading-relaxed italic">{step.thought}</div>
      )}
      <div className="flex items-center gap-2">
        <span className={`h-2 w-2 rounded-full shrink-0 ${meta.dot}`} />
        <span className="text-xs font-mono text-ink-700 font-medium">{step.action.tool}</span>
        <span className="text-xs text-ink-500 flex-1 truncate">{step.action.summary}</span>
      </div>
      {step.result && (
        <div className={`mt-2 text-xs leading-relaxed pl-4 border-l-2 ${
          step.result.ok ? 'text-ink-500 border-success/30' : 'text-danger/80 border-danger/30'
        }`}>
          {step.result.content.slice(0, 280)}
          {step.result.content.length > 280 ? '…' : ''}
        </div>
      )}
    </div>
  )
}

function StatusBadge({ status }: { status: import('@shared/types').AgentRun['status'] }) {
  const map: Record<string, { label: string; cls: string }> = {
    idle: { label: 'Idle', cls: 'bg-surface-200 text-ink-500' },
    running: { label: 'Running', cls: 'bg-accent-soft text-accent' },
    paused: { label: 'Paused', cls: 'bg-warn/10 text-warn' },
    done: { label: 'Done', cls: 'bg-success/10 text-success' },
    error: { label: 'Error', cls: 'bg-danger/10 text-danger' },
    cancelled: { label: 'Cancelled', cls: 'bg-surface-200 text-ink-500' }
  }
  const s = map[status] ?? map.idle
  return <span className={`chip ${s.cls}`}>{s.label}</span>
}

function ChatInput({
  value,
  onChange,
  onSend,
  disabled,
  placeholder,
  multiline,
  accentSend
}: {
  value: string
  onChange: (v: string) => void
  onSend: () => void
  disabled: boolean
  placeholder: string
  multiline?: boolean
  accentSend?: boolean
}) {
  const ref = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (multiline && ref.current) {
      ref.current.style.height = 'auto'
      ref.current.style.height = Math.min(ref.current.scrollHeight, 140) + 'px'
    }
  }, [value, multiline])

  return (
    <div className={`flex items-end gap-2 rounded-xl p-2 transition-all duration-150 ${
      disabled ? 'bg-surface-200/50' : 'bg-surface-0/80 border border-surface-300 shadow-inner'
    } focus-within:border-accent focus-within:shadow-[0_0_0_3px_rgb(var(--c-accent-ring)/0.18)]`}>
      <textarea
        ref={ref}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            onSend()
          }
        }}
        disabled={disabled}
        placeholder={placeholder}
        rows={1}
        className="flex-1 bg-transparent px-1.5 py-1.5 text-sm text-ink-900 placeholder:text-ink-400 focus:outline-none resize-none disabled:opacity-50"
        style={{ minHeight: 32, maxHeight: 140 }}
      />
      <button
        onClick={onSend}
        disabled={disabled || !value.trim()}
        className={`h-8 w-8 rounded-lg flex items-center justify-center transition-all shrink-0 ${
          accentSend
            ? 'bg-accent text-white hover:bg-accent-hover shadow-button disabled:bg-surface-400 disabled:text-ink-400'
            : 'bg-accent text-white hover:bg-accent-hover shadow-button disabled:bg-surface-400 disabled:text-ink-400'
        } disabled:shadow-none`}
        aria-label="Send"
      >
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
          <path d="M2 8L14 2L8 14L7 9L2 8Z" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
  )
}
