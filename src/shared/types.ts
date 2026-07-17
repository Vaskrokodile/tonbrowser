// Shared types between main, preload, and renderer processes.

export interface TabState {
  id: string
  url: string
  title: string
  favicon?: string
  isLoading: boolean
  canGoBack: boolean
  canGoForward: boolean
  isPinned: boolean
}

export interface HistoryEntry {
  url: string
  title: string
  visitedAt: number
}

export interface Bookmark {
  id: string
  url: string
  title: string
  createdAt: number
}

export interface WebSearchResult {
  title: string
  url: string
  snippet: string
  favicon?: string
}

// ---- AI ----

export type ProviderId = 'ollama' | 'openai' | 'anthropic' | 'openrouter'

export interface ProviderConfig {
  id: ProviderId
  // For Ollama: base URL (e.g. http://localhost:11434). For cloud: base URL.
  baseUrl: string
  // For cloud providers: API key (stored in keychain, not here).
  // For Ollama: unused.
  model: string
  // Max agent steps before forced stop.
  maxAgentSteps: number
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool'
  content: string
  toolCalls?: ToolCall[]
  toolCallId?: string
}

export interface ToolCall {
  id: string
  name: string
  arguments: Record<string, unknown>
}

export interface ToolResult {
  toolCallId: string
  name: string
  ok: boolean
  content: string
}

// ---- Page extraction (agent eyes) ----

export interface ActionableElement {
  id: string          // short ref id, e.g. "e12"
  tag: string
  role?: string
  text: string        // truncated label
  href?: string
  type?: string
  name?: string
  placeholder?: string
  rect: { x: number; y: number; w: number; h: number }
}

export interface PageSnapshot {
  url: string
  title: string
  textContent: string      // truncated markdown-ish body text
  elements: ActionableElement[]
  extractedAt: number
}

// ---- Agent tools ----

export type AgentToolName =
  | 'click'
  | 'type'
  | 'navigate'
  | 'extract'
  | 'scroll'
  | 'press_key'
  | 'go_back'
  | 'go_forward'
  | 'done'

export interface AgentAction {
  tool: AgentToolName
  args: Record<string, unknown>
  // Human-readable summary shown in the action log / confirmation prompt.
  summary: string
  // If true, requires explicit user confirmation before executing.
  requiresConfirmation: boolean
}

export interface AgentStep {
  index: number
  thought: string
  action: AgentAction
  result?: ToolResult
  status: 'pending' | 'confirming' | 'running' | 'done' | 'error' | 'cancelled'
  at: number
}

export interface AgentRun {
  id: string
  goal: string
  steps: AgentStep[]
  status: 'idle' | 'running' | 'paused' | 'done' | 'error' | 'cancelled'
  startedAt: number
  endedAt?: number
}

// ---- IPC channels ----

export const IPC = {
  // Tabs / navigation
  TAB_CREATE: 'tab:create',
  TAB_CLOSE: 'tab:close',
  TAB_ACTIVATE: 'tab:activate',
  TAB_NAVIGATE: 'tab:navigate',
  TAB_GO_BACK: 'tab:goBack',
  TAB_GO_FORWARD: 'tab:goForward',
  TAB_RELOAD: 'tab:reload',
  TAB_OPEN_DEVTOOLS: 'tab:openDevtools',
  TAB_STATE_CHANGED: 'tab:stateChanged',
  TAB_LIST: 'tab:list',

  // History / bookmarks
  HISTORY_GET: 'history:get',
  HISTORY_CLEAR: 'history:clear',
  BOOKMARK_GET_ALL: 'bookmark:getAll',
  BOOKMARK_ADD: 'bookmark:add',
  BOOKMARK_REMOVE: 'bookmark:remove',

  // AI
  AI_CHAT: 'ai:chat',
  AI_CHAT_STREAM: 'ai:chatStream',
  AI_CHAT_CHUNK: 'ai:chatChunk',
  AI_CHAT_DONE: 'ai:chatDone',
  AI_CHAT_ERROR: 'ai:chatError',

  AI_AGENT_RUN: 'ai:agentRun',
  AI_AGENT_CANCEL: 'ai:agentCancel',
  AI_AGENT_STEP: 'ai:agentStep',
  AI_AGENT_CONFIRM: 'ai:agentConfirm',
  AI_AGENT_CONFIRM_RESPONSE: 'ai:agentConfirmResponse',
  AI_AGENT_DONE: 'ai:agentDone',

  AI_EXTRACT_PAGE: 'ai:extractPage',

  // AI: search (research query → AI answer + web results)
  AI_SEARCH: 'ai:search',
  AI_SEARCH_CHUNK: 'ai:searchChunk',
  AI_SEARCH_DONE: 'ai:searchDone',
  AI_SEARCH_ERROR: 'ai:searchError',

  // Web search results
  WEB_SEARCH: 'web:search',

  // Settings
  SETTINGS_GET: 'settings:get',
  SETTINGS_SET: 'settings:set',
  SETTINGS_SET_KEY: 'settings:setKey',
  SETTINGS_GET_KEY: 'settings:getKey',
  SETTINGS_OLLAMA_MODELS: 'settings:ollamaModels',
  SETTINGS_OLLAMA_PING: 'settings:ollamaPing',

  // Window controls
  WINDOW_MINIMIZE: 'window:minimize',
  WINDOW_MAXIMIZE: 'window:maximize',
  WINDOW_CLOSE: 'window:close',
  WINDOW_IS_MAXIMIZED: 'window:isMaximized',
  WINDOW_ON_MAXIMIZE_CHANGE: 'window:onMaximizeChange',

  // Bonsai local model management
  BONSAI_STATUS: 'bonsai:status',
  BONSAI_DOWNLOAD: 'bonsai:download',
  BONSAI_DOWNLOAD_PROGRESS: 'bonsai:downloadProgress',
  BONSAI_LOAD: 'bonsai:load',
  BONSAI_UNLOAD: 'bonsai:unload',
  BONSAI_ON_STATUS_CHANGE: 'bonsai:onStatusChange',
  BONSAI_SET_DOWNLOAD_DIR: 'bonsai:setDownloadDir',
  BONSAI_GET_DOWNLOAD_DIR: 'bonsai:getDownloadDir'
} as const

export type BonsaiState = 'not-downloaded' | 'downloading' | 'downloaded' | 'loading' | 'ready' | 'error'

export interface BonsaiStatus {
  state: BonsaiState
  progress: number        // 0-1 for download progress
  error: string | null
  serverPort: number | null
}
