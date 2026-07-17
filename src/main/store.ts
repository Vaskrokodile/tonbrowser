import { app, safeStorage } from 'electron'
import { join } from 'path'
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs'
import type { HistoryEntry, Bookmark, ProviderConfig, ProviderId } from '@shared/types'

// All persistent state lives in one JSON file in the OS userData dir.
// Secrets (API keys) are stored separately, encrypted with safeStorage.

interface StoreData {
  history: HistoryEntry[]
  bookmarks: Bookmark[]
  settings: {
    activeProvider: ProviderId
    providers: Record<ProviderId, ProviderConfig>
    sidebarWidth: number
    commandPaletteLastQuery: string
    theme?: 'light' | 'dark'
  }
}

const DEFAULT_STORE: StoreData = {
  history: [],
  bookmarks: [],
  settings: {
    activeProvider: 'ollama',
    providers: {
      ollama: {
        id: 'ollama',
        baseUrl: 'http://localhost:11434',
        model: 'qwen2.5:14b',
        maxAgentSteps: 20
      },
      openai: {
        id: 'openai',
        baseUrl: 'https://api.openai.com/v1',
        model: 'gpt-4o',
        maxAgentSteps: 20
      },
      anthropic: {
        id: 'anthropic',
        baseUrl: 'https://api.anthropic.com/v1',
        model: 'claude-3-5-sonnet-20241022',
        maxAgentSteps: 20
      },
      openrouter: {
        id: 'openrouter',
        baseUrl: 'https://openrouter.ai/api/v1',
        model: 'anthropic/claude-3.5-sonnet',
        maxAgentSteps: 20
      }
    },
    sidebarWidth: 380,
    commandPaletteLastQuery: ''
  }
}

let data: StoreData = structuredClone(DEFAULT_STORE)
let storePath = ''
let secretsPath = ''

// secrets file: { [providerId]: { base64(encryptedKey) } }
let secrets: Record<string, Record<string, string>> = {}

function userDataDir(): string {
  return app.getPath('userData')
}

function loadStore(): void {
  const dir = userDataDir()
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  storePath = join(dir, 'store.json')
  secretsPath = join(dir, 'secrets.json')

  if (existsSync(storePath)) {
    try {
      const raw = readFileSync(storePath, 'utf-8')
      const parsed = JSON.parse(raw) as Partial<StoreData>
      // Merge with defaults so new fields are filled in.
      data = {
        ...structuredClone(DEFAULT_STORE),
        ...parsed,
        settings: {
          ...structuredClone(DEFAULT_STORE).settings,
          ...parsed.settings,
          providers: {
            ...structuredClone(DEFAULT_STORE).settings.providers,
            ...parsed.settings?.providers
          }
        }
      }
    } catch {
      data = structuredClone(DEFAULT_STORE)
    }
  }

  if (existsSync(secretsPath)) {
    try {
      secrets = JSON.parse(readFileSync(secretsPath, 'utf-8'))
    } catch {
      secrets = {}
    }
  }
}

function saveStore(): void {
  writeFileSync(storePath, JSON.stringify(data, null, 2), 'utf-8')
}

function saveSecrets(): void {
  writeFileSync(secretsPath, JSON.stringify(secrets, null, 2), 'utf-8')
}

export async function initStore(): Promise<void> {
  loadStore()
}

// ---- History ----

export function addHistoryEntry(url: string, title: string): void {
  if (url === 'about:blank' || url.startsWith('chrome://')) return
  // Dedupe consecutive same-URL entries; keep most recent on top.
  data.history = data.history.filter((h) => h.url !== url)
  data.history.unshift({ url, title, visitedAt: Date.now() })
  // Cap history at 2000 entries.
  if (data.history.length > 2000) data.history = data.history.slice(0, 2000)
  saveStore()
}

export function getHistory(): HistoryEntry[] {
  return data.history
}

export function clearHistory(): void {
  data.history = []
  saveStore()
}

// ---- Bookmarks ----

export function getBookmarks(): Bookmark[] {
  return data.bookmarks
}

export function addBookmark(url: string, title: string): Bookmark {
  const bm: Bookmark = {
    id: `bm-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    url,
    title,
    createdAt: Date.now()
  }
  data.bookmarks.unshift(bm)
  saveStore()
  return bm
}

export function removeBookmark(id: string): void {
  data.bookmarks = data.bookmarks.filter((b) => b.id !== id)
  saveStore()
}

// ---- Settings ----

export function getSettings(): StoreData['settings'] {
  return data.settings
}

export function setSettings(patch: Partial<StoreData['settings']>): StoreData['settings'] {
  data.settings = { ...data.settings, ...patch }
  saveStore()
  return data.settings
}

export function setProviderConfig(id: ProviderId, patch: Partial<ProviderConfig>): void {
  data.settings.providers[id] = { ...data.settings.providers[id], ...patch }
  saveStore()
}

// ---- Secrets (API keys, encrypted via safeStorage) ----

export function setSecret(providerId: string, key: string, value: string): void {
  if (!safeStorage.isEncryptionAvailable()) {
    // Fallback: refuse to store plaintext. Caller must handle.
    throw new Error('OS encryption not available; cannot store secret.')
  }
  const buf = safeStorage.encryptString(value)
  if (!secrets[providerId]) secrets[providerId] = {}
  secrets[providerId][key] = buf.toString('base64')
  saveSecrets()
}

export function getSecret(providerId: string, key: string): string | null {
  const entry = secrets[providerId]?.[key]
  if (!entry) return null
  if (!safeStorage.isEncryptionAvailable()) return null
  try {
    const buf = Buffer.from(entry, 'base64')
    return safeStorage.decryptString(buf)
  } catch {
    return null
  }
}

export function deleteSecret(providerId: string, key: string): void {
  if (secrets[providerId]?.[key]) {
    delete secrets[providerId][key]
    saveSecrets()
  }
}
