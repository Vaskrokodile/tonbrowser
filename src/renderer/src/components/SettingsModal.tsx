import { useEffect, useState } from 'react'
import { useBrowser } from '../store/browser'
import type { ProviderId, ProviderConfig } from '@shared/types'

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

  useEffect(() => {
    window.ton.settings.get().then((s) => setSettings(s as SettingsShape))
  }, [])

  // Escape closes the modal — also handled globally in App.tsx, but this
  // ensures it works even if focus is inside the modal.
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center modal-overlay backdrop-blur-sm animate-fade-in"
      onClick={() => close(false)}
    >
      <div
        className="w-[580px] max-w-[90vw] max-h-[82vh] overflow-y-auto glass-panel rounded-2xl animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 h-16 border-b border-surface-300/40">
          <div className="flex items-center gap-2.5">
            <div className="h-7 w-7 rounded-lg bg-gradient-to-br from-accent to-accent-hover flex items-center justify-center shadow-button">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                <circle cx="8" cy="8" r="2" stroke="white" strokeWidth="1.5" />
                <path d="M8 1V3M8 13V15M15 8H13M3 8H1M12.95 3.05L11.54 4.46M4.46 11.54L3.05 12.95M12.95 12.95L11.54 11.54M4.46 4.46L3.05 3.05" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </div>
            <h2 className="text-sm font-semibold text-ink-900">Settings</h2>
          </div>
          <button
            onClick={() => close(false)}
            className="h-8 w-8 rounded-lg flex items-center justify-center text-ink-500 hover:text-ink-900 hover:bg-surface-300/50 transition-all"
            aria-label="Close settings"
            title="Close (Esc)"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M3 3L13 13M13 3L3 13" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="p-5 space-y-6">
          {/* Appearance — theme toggle */}
          <section>
            <h3 className="text-[10px] uppercase tracking-wider text-ink-400 font-semibold mb-2.5">Appearance</h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setTheme('light')}
                className={`h-11 rounded-xl text-sm font-medium transition-all border flex items-center justify-center gap-2 ${
                  theme === 'light'
                    ? 'bg-accent-soft border-accent text-accent shadow-[0_0_0_3px_var(--c-accent-ring)]'
                    : 'bg-surface-0 border-surface-300 text-ink-600 hover:border-surface-400 hover:text-ink-900 shadow-button'
                }`}
              >
                <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
                  <circle cx="8" cy="8" r="3.2" stroke="currentColor" strokeWidth="1.5" />
                  <path d="M8 1.5V3M8 13V14.5M14.5 8H13M3 8H1.5M12.6 3.4L11.5 4.5M4.5 11.5L3.4 12.6M12.6 12.6L11.5 11.5M4.5 4.5L3.4 3.4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
                Light
              </button>
              <button
                onClick={() => setTheme('dark')}
                className={`h-11 rounded-xl text-sm font-medium transition-all border flex items-center justify-center gap-2 ${
                  theme === 'dark'
                    ? 'bg-accent-soft border-accent text-accent shadow-[0_0_0_3px_var(--c-accent-ring)]'
                    : 'bg-surface-0 border-surface-300 text-ink-600 hover:border-surface-400 hover:text-ink-900 shadow-button'
                }`}
              >
                <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
                  <path d="M13 9.5A5.5 5.5 0 0 1 6.5 3A5.5 5.5 0 1 0 13 9.5z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
                </svg>
                Dark
              </button>
            </div>
          </section>

          {/* Provider selection */}
          <section>
            <h3 className="text-[10px] uppercase tracking-wider text-ink-400 font-semibold mb-2.5">AI Provider</h3>
            <div className="grid grid-cols-3 gap-2">
              {(['ollama', 'openai', 'anthropic'] as ProviderId[]).map((p) => (
                <button
                  key={p}
                  onClick={() => setSettings({ ...settings, activeProvider: p })}
                  className={`h-11 rounded-xl text-sm font-medium capitalize transition-all border ${
                    settings.activeProvider === p
                      ? 'bg-accent-soft border-accent text-accent shadow-[0_0_0_3px_var(--c-accent-ring)]'
                      : 'bg-surface-0 border-surface-300 text-ink-600 hover:border-surface-400 hover:text-ink-900 shadow-button'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </section>

          {/* Provider config */}
          <section>
            <h3 className="text-[10px] uppercase tracking-wider text-ink-400 font-semibold mb-2.5">
              {settings.activeProvider} Configuration
            </h3>
            <div className="space-y-3">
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
                    placeholder="Leave blank to keep existing key"
                  />
                </Field>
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
          <section className="rounded-xl border border-surface-300/60 bg-surface-200/40 px-4 py-3">
            <div className="flex items-start gap-2.5">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="text-ink-500 shrink-0 mt-0.5">
                <path d="M8 1L13 3V8C13 10.5 10.8 13 8 14C5.2 13 3 10.5 3 8V3L8 1Z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
                <path d="M6 8L7.5 9.5L10 7" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <div className="text-xs text-ink-600 leading-relaxed">
                {settings.activeProvider === 'ollama'
                  ? 'Ollama runs locally on your machine. No data leaves your computer. Make sure Ollama is installed and running (ollama serve).'
                  : 'API keys are encrypted with your OS credential store (DPAPI on Windows, Keychain on macOS) and never written to disk in plaintext.'}
              </div>
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-5 h-16 border-t border-surface-300/40">
          {saved && (
            <span className="text-xs text-success mr-auto flex items-center gap-1.5 animate-fade-in">
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <path d="M2 7L5.5 10.5L12 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Saved
            </span>
          )}
          <button onClick={() => close(false)} className="btn-secondary h-9">Cancel</button>
          <button onClick={save} className="btn-accent h-9">Save</button>
        </div>
      </div>
    </div>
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
