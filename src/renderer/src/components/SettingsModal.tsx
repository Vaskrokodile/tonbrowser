import { useEffect, useState } from 'react'
import { useBrowser } from '../store/browser'
import type { ProviderId, ProviderConfig } from '@shared/types'

interface SettingsShape {
  activeProvider: ProviderId
  providers: Record<ProviderId, ProviderConfig>
  sidebarWidth: number
  commandPaletteLastQuery: string
}

export function SettingsModal() {
  const close = useBrowser((s) => s.openSettings)
  const [settings, setSettings] = useState<SettingsShape | null>(null)
  const [ollamaModels, setOllamaModels] = useState<string[]>([])
  const [ollamaStatus, setOllamaStatus] = useState<'idle' | 'checking' | 'ok' | 'fail'>('idle')
  const [apiKey, setApiKey] = useState('')
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    window.ton.settings.get().then((s) => setSettings(s as SettingsShape))
  }, [])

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/20 backdrop-blur-sm animate-fade-in"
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
          <button onClick={() => close(false)} className="btn-ghost" aria-label="Close">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M1 1L13 13M13 1L1 13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="p-5 space-y-6">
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
                      ? 'bg-accent-soft border-accent text-accent shadow-[0_0_0_3px_rgba(59,109,246,0.1)]'
                      : 'bg-white border-surface-300 text-ink-600 hover:border-surface-400 hover:text-ink-900 shadow-button'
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
          <section className="rounded-xl border border-surface-300/60 bg-surface-100/60 px-4 py-3">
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
