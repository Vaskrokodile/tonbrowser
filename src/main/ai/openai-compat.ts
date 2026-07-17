import type { AIProvider, ChatOptions, ChatResult, ToolSchema } from './provider.js'
import type { ChatMessage, ToolCall } from '@shared/types'

// OpenAI-compatible provider — works with any server that implements the
// /v1/chat/completions endpoint (llama.cpp server, LM Studio, vLLM, etc.).
// Used for the local Bonsai 27B model served by llama.cpp.

interface OpenAIChoice {
  message: {
    role: string
    content: string
    tool_calls?: Array<{
      id: string
      function: { name: string; arguments: string }
    }>
  }
  finish_reason: string
}

interface OpenAIChatResponse {
  choices: OpenAIChoice[]
}

interface OpenAIStreamChunk {
  choices: Array<{
    delta: {
      content?: string
      tool_calls?: Array<{
        id: string
        function: { name: string; arguments: string }
      }>
    }
    finish_reason: string | null
  }>
}

export class OpenAICompatProvider implements AIProvider {
  constructor(
    private baseUrl: string,
    private model: string,
    private apiKey?: string,
    private extraHeaders?: Record<string, string>
  ) {}

  private url(path: string): string {
    return `${this.baseUrl.replace(/\/$/, '')}${path}`
  }

  private headers(): Record<string, string> {
    const h: Record<string, string> = { 'Content-Type': 'application/json' }
    if (this.apiKey) {
      h['Authorization'] = `Bearer ${this.apiKey}`
    } else {
      h['Authorization'] = 'Bearer not-needed'
    }
    if (this.extraHeaders) {
      Object.assign(h, this.extraHeaders)
    }
    return h
  }

  async ping(): Promise<boolean> {
    try {
      const res = await fetch(this.url('/models'), { method: 'GET', headers: this.headers(), signal: AbortSignal.timeout(3000) })
      return res.ok
    } catch {
      return false
    }
  }

  async listModels(): Promise<string[]> {
    const res = await fetch(this.url('/models'), { method: 'GET', headers: this.headers() })
    if (!res.ok) throw new Error(`GET /models returned ${res.status}`)
    const json = (await res.json()) as { data: Array<{ id: string }> }
    return json.data.map((m) => m.id)
  }

  async chat(opts: ChatOptions): Promise<ChatResult> {
    const body: Record<string, unknown> = {
      model: this.model,
      messages: opts.messages.map(toOpenAIMessage),
      stream: !!opts.onToken,
      temperature: 0.5,
      top_p: 0.85,
    }

    if (opts.tools && opts.tools.length > 0) {
      body.tools = opts.tools.map(toOpenAITool)
    }

    const res = await fetch(this.url('/chat/completions'), {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify(body),
      signal: opts.signal
    })

    if (!res.ok) {
      const text = await res.text().catch(() => '')
      throw new Error(`Chat completions returned ${res.status}: ${text.slice(0, 300)}`)
    }

    if (opts.onToken && res.body) {
      // SSE streaming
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
          if (!line.trim() || !line.startsWith('data: ')) continue
          const data = line.slice(6).trim()
          if (data === '[DONE]') continue
          try {
            const chunk = JSON.parse(data) as OpenAIStreamChunk
            const delta = chunk.choices?.[0]?.delta
            if (delta?.content) {
              content += delta.content
              opts.onToken(delta.content)
            }
            if (delta?.tool_calls) {
              for (const tc of delta.tool_calls) {
                toolCalls.push({
                  id: tc.id || `call_${Date.now()}_${toolCalls.length}`,
                  name: tc.function.name,
                  arguments: safeParseArgs(tc.function.arguments)
                })
              }
            }
          } catch {
            // Ignore malformed chunks
          }
        }
      }
      return { content, toolCalls }
    }

    // Non-streaming
    const json = (await res.json()) as OpenAIChatResponse
    const choice = json.choices?.[0]
    const toolCalls: ToolCall[] = (choice?.message?.tool_calls ?? []).map((tc) => ({
      id: tc.id,
      name: tc.function.name,
      arguments: safeParseArgs(tc.function.arguments)
    }))
    return { content: choice?.message?.content ?? '', toolCalls }
  }
}

function toOpenAIMessage(m: ChatMessage): { role: string; content: string } {
  return { role: m.role, content: m.content }
}

function toOpenAITool(t: ToolSchema): { type: 'function'; function: { name: string; description: string; parameters: Record<string, unknown> } } {
  return {
    type: 'function',
    function: { name: t.name, description: t.description, parameters: t.parameters }
  }
}

function safeParseArgs(args: string): Record<string, unknown> {
  try {
    return JSON.parse(args)
  } catch {
    return {}
  }
}
