import { getSettings, getSecret } from '../store.js'
import { OllamaProvider } from './ollama.js'
import { OpenAICompatProvider } from './openai-compat.js'
import type { AIProvider } from './provider.js'
import { extractPage } from './extract.js'
import { isBonsaiReady, getBonsaiServerUrl } from './bonsai.js'
import type { ChatMessage, PageSnapshot } from '@shared/types'

export function buildProvider(): AIProvider {
  // If the local Bonsai model is loaded, use it.
  if (isBonsaiReady()) {
    const url = getBonsaiServerUrl()
    if (url) return new OpenAICompatProvider(url, 'bonsai')
  }
  const settings = getSettings()
  const cfg = settings.providers[settings.activeProvider]
  switch (cfg.id) {
    case 'ollama':
      return new OllamaProvider(cfg.baseUrl, cfg.model)
    case 'openrouter': {
      const key = getSecret('openrouter', 'apiKey') ?? undefined
      return new OpenAICompatProvider(cfg.baseUrl, cfg.model, key, {
        'HTTP-Referer': 'https://tonbrowser.ai',
        'X-Title': 'TonBrowser'
      })
    }
    case 'openai': {
      const key = getSecret('openai', 'apiKey') ?? undefined
      return new OpenAICompatProvider(cfg.baseUrl, cfg.model, key)
    }
    case 'anthropic': {
      const key = getSecret('anthropic', 'apiKey') ?? undefined
      return new OpenAICompatProvider(cfg.baseUrl, cfg.model, key)
    }
    default:
      return new OllamaProvider(cfg.baseUrl, cfg.model)
  }
}

const SIDEBAR_SYSTEM_PROMPT = `You are TonBrowser's AI companion. You run inside a browser sidebar and can see the page the user is currently viewing.

When page context is provided, use it to answer questions, summarize, extract information, or explain what's on the page. Be concise and direct. If the user asks you to take action (click, navigate, fill forms), tell them to use the Agent mode, which can act on the page safely.`

export async function chat(
  messages: ChatMessage[],
  withPageContext: boolean,
  onToken: (delta: string) => void
): Promise<void> {
  const provider = buildProvider()
  const finalMessages: ChatMessage[] = [{ role: 'system', content: SIDEBAR_SYSTEM_PROMPT }]

  if (withPageContext) {
    const snap = await extractPage()
    if (snap) {
      finalMessages.push({
        role: 'user',
        content: `[Current page context]\n${snapshotToText(snap)}`
      })
      finalMessages.push({
        role: 'assistant',
        content: 'Got it — I can see this page. What would you like to know or do?'
      })
    }
  }

  finalMessages.push(...messages)

  await provider.chat({ messages: finalMessages, onToken })
}

function snapshotToText(s: PageSnapshot): string {
  const els = s.elements
    .slice(0, 60)
    .map((e) => `${e.id} [${e.tag}] ${e.text}${e.href ? ' → ' + e.href : ''}`)
    .join('\n')
  return `URL: ${s.url}\nTitle: ${s.title}\n\nPage text:\n${s.textContent}\n\nInteractive elements (top 60):\n${els}`
}

// ---- Search: AI answer for the search results page ----

const SEARCH_SYSTEM_PROMPT = `You are TonBrowser's research assistant. The user typed a search query in the browser's search bar. Provide a clear, informative answer to their query.

Be concise but thorough. If the query is a question, answer it directly. If it's a topic, provide a brief overview. Use markdown formatting for readability (headers, bullet points, bold). Keep your answer under 300 words unless the topic truly requires more depth.

Do not mention that you are an AI or that you don't have real-time data. Just answer helpfully.`

export async function searchAnswer(
  query: string,
  onToken: (delta: string) => void
): Promise<void> {
  const provider = buildProvider()
  const messages: ChatMessage[] = [
    { role: 'system', content: SEARCH_SYSTEM_PROMPT },
    { role: 'user', content: query }
  ]
  await provider.chat({ messages, onToken })
}
