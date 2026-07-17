import { BrowserWindow } from 'electron'
import { getMainWindow } from '../window.js'
import { getActiveTabId, navigateTab, goBack, goForward } from '../tabs.js'
import { getSettings, getSecret } from '../store.js'
import { OllamaProvider } from './ollama.js'
import { OpenAICompatProvider } from './openai-compat.js'
import type { AIProvider } from './provider.js'
import { isBonsaiReady, getBonsaiServerUrl } from './bonsai.js'
import { AGENT_TOOLS, summarizeAction, requiresConfirmation } from './tools.js'
import {
  extractPage,
  clickElement,
  typeIntoElement,
  scrollPage,
  pressKey
} from './extract.js'
import type {
  ChatMessage,
  AgentRun,
  AgentStep,
  AgentAction,
  AgentToolName,
  ToolResult,
  PageSnapshot,
  ProviderId
} from '@shared/types'

// Builds the provider instance from current settings.
function buildProvider(): AIProvider {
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

const SYSTEM_PROMPT = `You are TonBrowser's built-in agent. You operate a real web browser on the user's behalf.

You can see the current page via the "extract" tool, which returns:
- url, title, textContent (truncated body text)
- elements: a list of interactive elements, each with an id like "e12", a tag, text, href, and rect.

To act on an element, pass its id to the click or type tool. Always extract first if you don't have a current snapshot.

Rules:
1. Be conservative. Do not submit forms that look like payments, logins to banking, or irreversible actions without the user's goal clearly requiring it.
2. After each action, re-extract to see the result before deciding the next step.
3. If a page requires interaction you're unsure about, stop and explain.
4. Call "done" with a summary when the goal is achieved or cannot be achieved.
5. Never invent element ids. Only use ids from the most recent extract result.`

interface RunHandle {
  run: AgentRun
  abort: AbortController
  // Resolves a pending confirmation prompt with true (approve) or false (reject).
  resolveConfirmation?: (approved: boolean) => void
}

const activeRuns = new Map<string, RunHandle>()

export async function runAgent(goal: string): Promise<string> {
  const runId = `run-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
  const settings = getSettings()
  const maxSteps = settings.providers[settings.activeProvider].maxAgentSteps

  const run: AgentRun = {
    id: runId,
    goal,
    steps: [],
    status: 'running',
    startedAt: Date.now()
  }

  const abort = new AbortController()
  activeRuns.set(runId, { run, abort })

  emit(runId, run)

  const provider = buildProvider()
  const messages: ChatMessage[] = [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: goal }
  ]

  try {
    // Initial page snapshot so the agent has eyes immediately.
    const snap = await extractPage()
    if (snap) {
      messages.push({
        role: 'user',
        content: `Current page snapshot:\n${snapshotToText(snap)}`
      })
    }

    for (let i = 0; i < maxSteps; i++) {
      if (abort.signal.aborted) {
        run.status = 'cancelled'
        break
      }

      const stepIndex = i
      // Ask the model for the next action.
      let result
      try {
        result = await provider.chat({ messages, tools: AGENT_TOOLS, signal: abort.signal })
      } catch (err) {
        run.status = 'error'
        run.steps.push({
          index: stepIndex,
          thought: '',
          action: { tool: 'done', args: {}, summary: 'Model error', requiresConfirmation: false },
          status: 'error',
          at: Date.now()
        })
        emit(runId, run)
        break
      }

      // If the model produced text reasoning, surface it as the "thought".
      const thought = result.content || ''
      if (thought) {
        messages.push({ role: 'assistant', content: thought, toolCalls: result.toolCalls })
      } else if (result.toolCalls.length > 0) {
        // Some providers omit content when emitting tool calls; add a stub.
        messages.push({ role: 'assistant', content: '(acting)', toolCalls: result.toolCalls })
      }

      if (result.toolCalls.length === 0) {
        // No tool call and no done → treat as the model giving up / answering.
        run.steps.push({
          index: stepIndex,
          thought,
          action: { tool: 'done', args: { summary: thought }, summary: 'Model replied without action', requiresConfirmation: false },
          status: 'done',
          at: Date.now()
        })
        run.status = 'done'
        emit(runId, run)
        break
      }

      // Execute each tool call (typically one per step).
      for (const tc of result.toolCalls) {
        const action: AgentAction = {
          tool: tc.name as AgentToolName,
          args: tc.arguments,
          summary: summarizeAction(tc.name as AgentToolName, tc.arguments),
          requiresConfirmation: requiresConfirmation({
            tool: tc.name as AgentToolName,
            args: tc.arguments,
            summary: '',
            requiresConfirmation: false
          })
        }

        const step: AgentStep = {
          index: stepIndex,
          thought,
          action,
          status: action.requiresConfirmation ? 'confirming' : 'running',
          at: Date.now()
        }
        run.steps.push(step)
        emit(runId, run)

        // Confirmation gate.
        if (action.requiresConfirmation) {
          const approved = await askConfirmation(runId, step, action)
          if (!approved) {
            step.status = 'cancelled'
            const tr: ToolResult = {
              toolCallId: tc.id,
              name: tc.name,
              ok: false,
              content: 'User rejected this action.'
            }
            step.result = tr
            messages.push({ role: 'tool', toolCallId: tc.id, content: tr.content })
            emit(runId, run)
            continue
          }
          step.status = 'running'
          emit(runId, run)
        }

        // Check cancellation after confirmation wait.
        if (abort.signal.aborted) {
          step.status = 'cancelled'
          run.status = 'cancelled'
          emit(runId, run)
          break
        }

        // Execute.
        const tr = await executeTool(runId, tc.name as AgentToolName, tc.arguments)
        step.result = tr
        step.status = tr.ok ? 'done' : 'error'
        messages.push({ role: 'tool', toolCallId: tc.id, content: tr.content })
        emit(runId, run)

        if (tc.name === 'done') {
          run.status = 'done'
          break
        }
      }

      if (run.status === 'done' || run.status === 'cancelled' || run.status === 'error') break
    }

    if (run.status === 'running') {
      // Hit step cap without explicit done.
      run.status = 'done'
      run.steps.push({
        index: maxSteps,
        thought: 'Reached max agent steps.',
        action: { tool: 'done', args: { summary: 'Stopped after reaching the step limit.' }, summary: 'Step limit reached', requiresConfirmation: false },
        status: 'done',
        at: Date.now()
      })
    }
  } finally {
    run.endedAt = Date.now()
    emit(runId, run)
    activeRuns.delete(runId)
  }

  return runId
}

export function cancelAgent(runId: string): void {
  const handle = activeRuns.get(runId)
  if (handle) handle.abort.abort()
}

// Resolve a pending confirmation prompt.
export function resolveConfirmation(runId: string, approved: boolean): void {
  const handle = activeRuns.get(runId)
  if (handle?.resolveConfirmation) handle.resolveConfirmation(approved)
}

async function executeTool(runId: string, name: AgentToolName, args: Record<string, unknown>): Promise<ToolResult> {
  switch (name) {
    case 'click': {
      const id = String(args.id ?? '')
      const r = await clickElement(id)
      await wait(400) // let any navigation / DOM update settle
      return { toolCallId: '', name, ok: r.ok, content: r.ok ? `Clicked ${id}` : `Failed: ${r.error}` }
    }
    case 'type': {
      const id = String(args.id ?? '')
      const value = String(args.value ?? '')
      const r = await typeIntoElement(id, value)
      return { toolCallId: '', name, ok: r.ok, content: r.ok ? `Typed into ${id}` : `Failed: ${r.error}` }
    }
    case 'navigate': {
      const url = String(args.url ?? '')
      const tabId = getActiveTabId()
      if (!tabId) return { toolCallId: '', name, ok: false, content: 'No active tab' }
      navigateTab(tabId, url)
      await wait(800)
      return { toolCallId: '', name, ok: true, content: `Navigated to ${url}` }
    }
    case 'scroll': {
      const dir = (args.direction === 'up' ? 'up' : 'down') as 'up' | 'down'
      await scrollPage(dir)
      await wait(300)
      return { toolCallId: '', name, ok: true, content: `Scrolled ${dir}` }
    }
    case 'press_key': {
      const key = String(args.key ?? 'Enter')
      await pressKey(key)
      await wait(300)
      return { toolCallId: '', name, ok: true, content: `Pressed ${key}` }
    }
    case 'go_back': {
      const tabId = getActiveTabId()
      if (tabId) goBack(tabId)
      await wait(600)
      return { toolCallId: '', name, ok: true, content: 'Went back' }
    }
    case 'go_forward': {
      const tabId = getActiveTabId()
      if (tabId) goForward(tabId)
      await wait(600)
      return { toolCallId: '', name, ok: true, content: 'Went forward' }
    }
    case 'extract': {
      const snap = await extractPage()
      if (!snap) return { toolCallId: '', name, ok: false, content: 'Could not extract page' }
      return { toolCallId: '', name, ok: true, content: snapshotToText(snap) }
    }
    case 'done': {
      return { toolCallId: '', name, ok: true, content: String(args.summary ?? 'Done') }
    }
    default:
      return { toolCallId: '', name, ok: false, content: `Unknown tool: ${name}` }
  }
}

function snapshotToText(s: PageSnapshot): string {
  const els = s.elements
    .map((e) => `${e.id} [${e.tag}${e.role ? '/' + e.role : ''}] ${e.text}${e.href ? ' → ' + e.href : ''}${e.placeholder ? ' (placeholder: ' + e.placeholder + ')' : ''}`)
    .join('\n')
  return `URL: ${s.url}\nTitle: ${s.title}\n\nPage text:\n${s.textContent}\n\nInteractive elements:\n${els}`
}

function wait(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms))
}

function emit(runId: string, run: AgentRun): void {
  const win = getMainWindow()
  if (win) win.webContents.send('ai:agentStep', { runId, run: structuredCloneSafe(run) })
}

// structuredClone can't carry functions; our run has none, but be safe.
function structuredCloneSafe<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj)) as T
}

// Sends a confirmation request to the renderer and awaits the user's response.
function askConfirmation(runId: string, step: AgentStep, action: AgentAction): Promise<boolean> {
  return new Promise((resolve) => {
    const handle = activeRuns.get(runId)
    if (!handle) return resolve(false)
    handle.resolveConfirmation = resolve
    const win = getMainWindow()
    if (win) {
      win.webContents.send('ai:agentConfirm', { runId, stepIndex: step.index, action })
    } else {
      resolve(false)
    }
  })
}
