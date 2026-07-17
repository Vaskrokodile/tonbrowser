import { useEffect, useState } from 'react'
import { useBrowser } from '../store/browser'
import type { ProviderId, ProviderConfig, BonsaiStatus } from '@shared/types'

interface SettingsShape {
  activeProvider: ProviderId
  providers: Record<ProviderId, ProviderConfig>
  sidebarWidth: number
  commandPaletteLastQuery: string
  theme?: 'light' | 'dark'
}

export function SettingsModal() {
  const close = useBrowser((s) => s.openSettings)
  const theme = useBrowser((s) => s.theme)
  const setTheme = useBrowser((s) => s.setTheme)
  const [settings, setSettings] = useState<SettingsShape | null>(null)
  const [ollamaModels, setOllamaModels] = useState<string[]>([])
  const [ollamaStatus, setOllamaStatus] = useState<'idle' | 'checking' | 'ok' | 'fail'>('idle')
  const [apiKey, setApiKey] = useState('')
  const [saved, setSaved] = useState(false)
  const [bonsai, setBonsai] = useState<BonsaiStatus>({ state: 'not-downloaded', progress: 0, error: null, serverPort: null })
  const [downloadDir, setDownloadDir] = useState('')

  useEffect(() => {
    window.ton.settings.get().then((s) => setSettings(s as SettingsShape))
    window.ton.bonsai.status().then(setBonsai)
    window.ton.bonsai.getDownloadDir().then(setDownloadDir)
    const unsub = window.ton.bonsai.onStatusChange(setBonsai)
    return unsub
  }, [])

  // Escape closes the modal.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        close(false)
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [close])

  const refreshOllama = async () => {
    setOllamaStatus('checking')
    const ok = await window.ton.settings.ollamaPing()
    setOllamaStatus(ok ? 'ok' : 'fail')
    if (ok) {
      const models = await window.ton.settings.ollamaModels()
      setOllamaModels(models)
    } else {
      setOllamaModels([])
    }
  }

  useEffect(() => {
    refreshOllama()
  }, [])

  if (!settings) return null

  const active = settings.providers[settings.activeProvider]

  const updateProvider = (patch: Partial<ProviderConfig>) => {
    setSettings({
      ...settings,
      providers: { ...settings.providers, [settings.activeProvider]: { ...active, ...patch } }
    })
  }

  const save = async () => {
    await window.ton.settings.set({
      activeProvider: settings.activeProvider,
      providers: settings.providers
    })
    if (apiKey) {
      await window.ton.settings.setKey(settings.activeProvider, 'apiKey', apiKey)
      setApiKey('')
    }
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  const closeBtn = () => close(false)

  const pickDir = async () => {
    const dir = await window.ton.bonsai.pickDownloadDir()
    if (dir) setDownloadDir(dir)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center modal-overlay backdrop-blur-md animate-fade-in"
      onClick={closeBtn}
    >
      <div
        className="w-[620px] max-w-[92vw] max-h-[84vh] overflow-y-auto glass-panel rounded-2xl animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 h-16 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-accent to-accent-hover flex items-center justify-center shadow-button">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <circle cx="8" cy="8" r="2" stroke="white" strokeWidth="1.5" />
                <path d="M8 1V3M8 13V15M15 8H13M3 8H1M12.95 3.05L11.54 4.46M4.46 11.54L3.05 12.95M12.95 12.95L11.54 11.54M4.46 4.46L3.05 3.05" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </div>
            <h2 className="text-base font-semibold text-ink-900">Settings</h2>
          </div>
          <button
            onClick={closeBtn}
            className="h-9 w-9 rounded-xl flex items-center justify-center text-ink-500 hover:text-ink-900 transition-all border border-white/10 hover:border-white/20 bg-white/5 hover:bg-white/10"
            aria-label="Close settings"
            title="Close (Esc)"
          >
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
              <path d="M4 4L14 14M14 4L4 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="p-6 space-y-7">
          {/* Appearance — theme toggle */}
          <section>
            <SectionLabel>Appearance</SectionLabel>
            <div className="grid grid-cols-2 gap-2.5">
              <ThemeOption
                active={theme === 'light'}
                onClick={() => setTheme('light')}
                label="Light"
                icon={
                  <svg width="18" height="18" viewBox="0 0 16 16" fill="none">
                    <circle cx="8" cy="8" r="3.2" stroke="currentColor" strokeWidth="1.5" />
                    <path d="M8 1.5V3M8 13V14.5M14.5 8H13M3 8H1.5M12.6 3.4L11.5 4.5M4.5 11.5L3.4 12.6M12.6 12.6L11.5 11.5M4.5 4.5L3.4 3.4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                  </svg>
                }
              />
              <ThemeOption
                active={theme === 'dark'}
                onClick={() => setTheme('dark')}
                label="Dark"
                icon={
                  <svg width="18" height="18" viewBox="0 0 16 16" fill="none">
                    <path d="M13 9.5A5.5 5.5 0 0 1 6.5 3A5.5 5.5 0 1 0 13 9.5z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
                  </svg>
                }
              />
            </div>
          </section>

          {/* Bonsai local model */}
          <section>
            <SectionLabel>Local Model — Bonsai 27B (1-bit)</SectionLabel>
            <BonsaiModelSection
              status={bonsai}
              downloadDir={downloadDir}
              onPickDir={pickDir}
            />
          </section>

          {/* Provider selection */}
          <section>
            <SectionLabel>AI Provider</SectionLabel>
            <div className="grid grid-cols-4 gap-2.5">
              {(['ollama', 'openai', 'anthropic', 'openrouter'] as ProviderId[]).map((p) => (
                <SelectCard
                  key={p}
                  active={settings.activeProvider === p}
                  onClick={() => setSettings({ ...settings, activeProvider: p })}
                >
                  {p === 'openrouter' ? 'OpenRouter' : p === 'ollama' ? 'Ollama' : p === 'openai' ? 'OpenAI' : 'Anthropic'}
                </SelectCard>
              ))}
            </div>
          </section>

          {/* Provider config */}
          <section>
            <SectionLabel>{settings.activeProvider} Configuration</SectionLabel>
            <div className="space-y-3.5">
              <Field label="Base URL">
                <input
                  className="input-base w-full"
                  value={active.baseUrl}
                  onChange={(e) => updateProvider({ baseUrl: e.target.value })}
                />
              </Field>

              <Field label="Model">
                {settings.activeProvider === 'ollama' && ollamaModels.length > 0 ? (
                  <select
                    className="input-base w-full"
                    value={active.model}
                    onChange={(e) => updateProvider({ model: e.target.value })}
                  >
                    {ollamaModels.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                    {!ollamaModels.includes(active.model) && (
                      <option value={active.model}>{active.model} (not found)</option>
                    )}
                  </select>
                ) : (
                  <input
                    className="input-base w-full"
                    value={active.model}
                    onChange={(e) => updateProvider({ model: e.target.value })}
                  />
                )}
              </Field>

              {settings.activeProvider === 'ollama' && (
                <div className="flex items-center gap-3">
                  <button onClick={refreshOllama} className="btn-secondary h-8 px-3 text-xs">
                    Test connection
                  </button>
                  <span className={`text-xs flex items-center gap-1.5 ${
                    ollamaStatus === 'ok' ? 'text-success' : ollamaStatus === 'fail' ? 'text-danger' : 'text-ink-500'
                  }`}>
                    <span className={`h-2 w-2 rounded-full ${
                      ollamaStatus === 'ok' ? 'bg-success' : ollamaStatus === 'fail' ? 'bg-danger' : 'bg-ink-400 animate-pulse'
                    }`} />
                    {ollamaStatus === 'checking' && 'Checking…'}
                    {ollamaStatus === 'ok' && `Connected — ${ollamaModels.length} models`}
                    {ollamaStatus === 'fail' && 'Cannot reach Ollama. Is it running? (ollama serve)'}
                    {ollamaStatus === 'idle' && ''}
                  </span>
                </div>
              )}

              {settings.activeProvider !== 'ollama' && (
                <Field label="API Key (encrypted in OS keychain)">
                  <input
                    type="password"
                    className="input-base w-full"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder={
                      settings.activeProvider === 'openrouter'
                        ? 'sk-or-v1-… (get one at openrouter.ai/keys)'
                        : 'Leave blank to keep existing key'
                    }
                  />
                </Field>
              )}

              {settings.activeProvider === 'openrouter' && (
                <div className="rounded-xl border border-accent/20 bg-accent-soft px-3.5 py-3">
                  <div className="text-xs text-accent font-medium mb-1">OpenRouter</div>
                  <div className="text-xs text-ink-600 leading-relaxed">
                    Access 100+ models (Claude, GPT-4, Llama, etc.) with one API key.
                    Set the model ID above (e.g. <span className="font-mono text-ink-800">anthropic/claude-3.5-sonnet</span>,
                    <span className="font-mono text-ink-800"> openai/gpt-4o</span>,
                    <span className="font-mono text-ink-800"> google/gemini-flash-1.5</span>).
                    Get your key at <span className="font-mono text-accent">openrouter.ai/keys</span>.
                  </div>
                </div>
              )}

              <Field label="Max agent steps">
                <input
                  type="number"
                  min={5}
                  max={100}
                  className="input-base w-32"
                  value={active.maxAgentSteps}
                  onChange={(e) => updateProvider({ maxAgentSteps: Number(e.target.value) })}
                />
              </Field>
            </div>
          </section>

          {/* Privacy note */}
          <section className="rounded-xl border border-white/10 bg-white/5 px-4 py-3.5">
            <div className="flex items-start gap-2.5">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="text-ink-500 shrink-0 mt-0.5">
                <path d="M8 1L13 3V8C13 10.5 10.8 13 8 14C5.2 13 3 10.5 3 8V3L8 1Z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
                <path d="M6 8L7.5 9.5L10 7" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <div className="text-xs text-ink-600 leading-relaxed">
                {settings.activeProvider === 'ollama'
                  ? 'Ollama runs locally on your machine. No data leaves your computer. Make sure Ollama is installed and running (ollama serve).'
                  : settings.activeProvider === 'openrouter'
                  ? 'OpenRouter routes your requests to the model provider you specify. API keys are encrypted with your OS credential store (DPAPI on Windows, Keychain on macOS) and never written to disk in plaintext.'
                  : 'API keys are encrypted with your OS credential store (DPAPI on Windows, Keychain on macOS) and never written to disk in plaintext.'}
              </div>
            </div>
          </section>
        </div>

        {/* Footer with liquid glass buttons */}
        <div className="flex items-center justify-end gap-3 px-6 h-16 border-t border-white/10">
          {saved && (
            <span className="text-xs text-success mr-auto flex items-center gap-1.5 animate-fade-in">
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <path d="M2 7L5.5 10.5L12 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Saved
            </span>
          )}
          <button onClick={closeBtn} className="btn-secondary h-9 px-5">
            Close
          </button>
          <button onClick={save} className="btn-primary h-9 px-5">
            Save
          </button>
        </div>
      </div>
    </div>
  )
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="text-[10px] uppercase tracking-wider text-ink-400 font-semibold mb-3">{children}</h3>
  )
}

function ThemeOption({ active, onClick, label, icon }: { active: boolean; onClick: () => void; label: string; icon: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`h-12 rounded-xl text-sm font-medium transition-all border flex items-center justify-center gap-2.5 ${
        active
          ? 'bg-accent-soft border-accent text-accent shadow-[0_0_0_3px_rgb(var(--c-accent-ring)/0.15)]'
          : 'bg-white/5 border-white/10 text-ink-600 hover:bg-white/10 hover:text-ink-900 hover:border-white/20'
      }`}
    >
      {icon}
      {label}
    </button>
  )
}

function SelectCard({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`h-11 rounded-xl text-sm font-medium capitalize transition-all border ${
        active
          ? 'bg-accent-soft border-accent text-accent shadow-[0_0_0_3px_rgb(var(--c-accent-ring)/0.15)]'
          : 'bg-white/5 border-white/10 text-ink-600 hover:bg-white/10 hover:text-ink-900 hover:border-white/20'
      }`}
    >
      {children}
    </button>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-xs text-ink-500 mb-1.5 font-medium">{label}</span>
      {children}
    </label>
  )
}

function BonsaiModelSection({
  status,
  downloadDir,
  onPickDir
}: {
  status: BonsaiStatus
  downloadDir: string
  onPickDir: () => void
}) {
  const { state, progress, error } = status
  const pct = Math.round(progress * 100)

  return (
    <div className="rounded-xl border border-white/10 bg-white/5 overflow-hidden">
      {/* Model info header */}
      <div className="flex items-center gap-3 px-4 py-3.5">
        <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-accent to-accent-hover flex items-center justify-center shrink-0 shadow-button">
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
            <path d="M10 2L12 7L17 7.5L13 11L14 16L10 13.5L6 16L7 11L3 7.5L8 7L10 2Z" fill="white" />
          </svg>
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-semibold text-ink-900">Bonsai 27B — 1-bit</div>
          <div className="text-xs text-ink-500 mt-0.5">3.9 GB · Qwen3.6-27B · runs locally on your GPU</div>
        </div>
        <StateBadge state={state} />
      </div>

      {/* Download location picker */}
      <div className="px-4 pb-3 flex items-center gap-2">
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" className="text-ink-500 shrink-0">
          <path d="M2 5C2 4.4 2.4 4 3 4H6L7.5 5.5H13C13.6 5.5 14 5.9 14 6.5V12C14 12.6 13.6 13 13 13H3C2.4 13 2 12.6 2 12V5Z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
        </svg>
        <span className="text-xs text-ink-500 truncate flex-1">{downloadDir || 'Default location'}</span>
        <button
          onClick={onPickDir}
          className="btn-secondary h-7 px-3 text-xs"
        >
          Choose…
        </button>
      </div>

      {/* Progress bar (downloading) */}
      {state === 'downloading' && (
        <div className="px-4 pb-3.5">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs text-ink-500">Downloading… {pct}%</span>
            <span className="text-xs text-ink-400">~4.1 GB total</span>
          </div>
          <div className="h-2 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-accent to-accent-hover rounded-full transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      )}

      {/* Error */}
      {state === 'error' && error && (
        <div className="px-4 pb-3.5">
          <div className="text-xs text-danger bg-danger/10 rounded-lg px-3 py-2 border border-danger/20">{error}</div>
        </div>
      )}

      {/* Action buttons */}
      <div className="px-4 pb-3.5 flex items-center gap-2.5">
        {(state === 'not-downloaded' || state === 'error') && (
          <button onClick={() => window.ton.bonsai.download()} className="btn-primary h-9 px-4">
            Download Model
          </button>
        )}
        {state === 'downloading' && (
          <span className="text-xs text-ink-500">Please wait… downloading llama.cpp + model files</span>
        )}
        {state === 'downloaded' && (
          <>
            <button onClick={() => window.ton.bonsai.load()} className="btn-primary h-9 px-4">
              Load & Start
            </button>
            <span className="text-xs text-ink-500">Model downloaded — click to load into VRAM</span>
          </>
        )}
        {state === 'loading' && (
          <span className="text-xs text-ink-500 flex items-center gap-2">
            <span className="h-3 w-3 rounded-full border-2 border-accent border-t-transparent animate-spin" />
            Loading model into GPU…
          </span>
        )}
        {state === 'ready' && (
          <>
            <span className="text-xs text-success flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-success" />
              Running on localhost:8080
            </span>
            <div className="flex-1" />
            <button onClick={() => window.ton.bonsai.unload()} className="btn-secondary h-9 px-4">
              Unload
            </button>
          </>
        )}
      </div>

      {/* Description */}
      {state === 'not-downloaded' && (
        <div className="px-4 pb-3.5 text-xs text-ink-500 leading-relaxed">
          Bonsai 27B is a 1-bit quantized model that runs entirely on your GPU.
          It powers the AI sidebar (chat + agent mode) with no internet connection.
          Download includes llama.cpp binary (~250 MB) + CUDA DLLs (~370 MB) + model weights (~3.5 GB).
          Use "Choose" to pick a drive with enough free space.
        </div>
      )}
    </div>
  )
}

function StateBadge({ state }: { state: string }) {
  const map: Record<string, { label: string; color: string }> = {
    'not-downloaded': { label: 'Not installed', color: 'text-ink-500 bg-white/10' },
    'downloading': { label: 'Downloading', color: 'text-accent bg-accent-soft' },
    'downloaded': { label: 'Ready to load', color: 'text-warn bg-warn/10' },
    'loading': { label: 'Loading', color: 'text-accent bg-accent-soft' },
    'ready': { label: 'Active', color: 'text-success bg-success/10' },
    'error': { label: 'Error', color: 'text-danger bg-danger/10' },
  }
  const info = map[state] ?? map['not-downloaded']
  return (
    <span className={`text-[10px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full ${info.color}`}>
      {info.label}
    </span>
  )
}
