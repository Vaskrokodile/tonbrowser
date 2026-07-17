import type { ChatMessage, ToolCall, ProviderConfig, AgentToolName } from '@shared/types'

// Tool schema passed to the model so it can emit structured tool calls.
export interface ToolSchema {
  name: AgentToolName
  description: string
  parameters: Record<string, unknown>  // JSON schema object
}

export interface ChatOptions {
  messages: ChatMessage[]
  tools?: ToolSchema[]
  signal?: AbortSignal
  // Called with each token / delta for streaming.
  onToken?: (delta: string) => void
}

export interface ChatResult {
  content: string
  toolCalls: ToolCall[]
}

// The provider abstraction. Each backend (Ollama, OpenAI, Anthropic) implements this.
export interface AIProvider {
  chat(opts: ChatOptions): Promise<ChatResult>
  // List available models (best-effort; not all providers support this).
  listModels(): Promise<string[]>
  // Lightweight connectivity check.
  ping(): Promise<boolean>
}

export function getApiKey(config: ProviderConfig): string | null {
  // Cloud providers read their key from the encrypted store.
  // Resolved by the caller (main/secrets) — kept here as a seam for testing.
  return null
}
