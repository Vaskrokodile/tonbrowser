import type { AIProvider, ChatOptions, ChatResult, ToolSchema } from './provider.js'
import type { ChatMessage, ToolCall } from '@shared/types'

// Ollama provider — local HTTP API at /api/chat.
// Supports tool calling for compatible models (qwen2.5, llama3.1, mistral-nemo, ...).

interface OllamaChatRequest {
  model: string
  messages: Array<{
    role: string
    content: string
    tool_calls?: unknown
  }>
  tools?: Array<{
    type: 'function'
    function: { name: string; description: string; parameters: Record<string, unknown> }
  }>
  stream: boolean
}

interface OllamaChatResponse {
  message: {
    role: string
    content: string
    tool_calls?: Array<{
      function: { name: string; arguments: Record<string, unknown> }
    }>
  }
  done: boolean
}

interface OllamaModelsResponse {
  models: Array<{ name: string }>
}

export class OllamaProvider implements AIProvider {
  constructor(private baseUrl: string, private model: string) {}

  private url(path: string): string {
    return `${this.baseUrl.replace(/\/$/, '')}${path}`
  }

  async ping(): Promise<boolean> {
    try {
      const res = await fetch(this.url('/api/tags'), { method: 'GET' })
      return res.ok
    } catch {
      return false
    }
  }

  async listModels(): Promise<string[]> {
    const res = await fetch(this.url('/api/tags'), { method: 'GET' })
    if (!res.ok) throw new Error(`Ollama /api/tags returned ${res.status}`)
    const json = (await res.json()) as OllamaModelsResponse
    return json.models.map((m) => m.name)
  }

  async chat(opts: ChatOptions): Promise<ChatResult> {
    const body: OllamaChatRequest = {
      model: this.model,
      messages: opts.messages.map(toOllamaMessage),
      stream: !!opts.onToken
    }

    if (opts.tools && opts.tools.length > 0) {
      body.tools = opts.tools.map(toOllamaTool)
    }

    const res = await fetch(this.url('/api/chat'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: opts.signal
    })

    if (!res.ok) {
      const text = await res.text().catch(() => '')
      throw new Error(`Ollama /api/chat returned ${res.status}: ${text.slice(0, 200)}`)
    }

    if (opts.onToken && res.body) {
      // Stream NDJSON chunks.
      let content = ''
      let toolCalls: ToolCall[] = []
      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() ?? ''
        for (const line of lines) {
          if (!line.trim()) continue
          const chunk = JSON.parse(line) as OllamaChatResponse
          if (chunk.message?.content) {
            content += chunk.message.content
            opts.onToken(chunk.message.content)
          }
          if (chunk.message?.tool_calls) {
            toolCalls = toolCalls.concat(
              chunk.message.tool_calls.map((tc, i) => ({
                id: `call_${Date.now()}_${i}`,
                name: tc.function.name,
                arguments: tc.function.arguments
              }))
            )
          }
        }
      }
      return { content, toolCalls }
    }

    // Non-streaming single response.
    const json = (await res.json()) as OllamaChatResponse
    const toolCalls: ToolCall[] = (json.message?.tool_calls ?? []).map((tc, i) => ({
      id: `call_${Date.now()}_${i}`,
      name: tc.function.name,
      arguments: tc.function.arguments
    }))
    return { content: json.message?.content ?? '', toolCalls }
  }
}

function toOllamaMessage(m: ChatMessage): { role: string; content: string } {
  // Tool results are sent as role "tool" with the tool call id embedded in content prefix.
  if (m.role === 'tool') {
    return {
      role: 'tool',
      content: m.content
    }
  }
  return { role: m.role, content: m.content }
}

function toOllamaTool(t: ToolSchema): {
  type: 'function'
  function: { name: string; description: string; parameters: Record<string, unknown> }
} {
  return {
    type: 'function',
    function: {
      name: t.name,
      description: t.description,
      parameters: t.parameters
    }
  }
}
