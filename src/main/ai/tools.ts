import type { ToolSchema } from './provider.js'
import type { AgentToolName, AgentAction } from '@shared/types'

// Schemas passed to the model so it knows what tools exist and how to call them.
export const AGENT_TOOLS: ToolSchema[] = [
  {
    name: 'click',
    description: 'Click an interactive element on the page by its element id (e.g. "e12"). Use extract first to get ids.',
    parameters: {
      type: 'object',
      properties: { id: { type: 'string', description: 'Element id from the page snapshot, e.g. "e12"' } },
      required: ['id']
    }
  },
  {
    name: 'type',
    description: 'Type text into an input or textarea element identified by its element id. Clears existing value first.',
    parameters: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Element id of the input field' },
        value: { type: 'string', description: 'Text to type into the field' }
      },
      required: ['id', 'value']
    }
  },
  {
    name: 'navigate',
    description: 'Navigate the active tab to a URL. Triggers a confirmation gate for cross-origin navigations.',
    parameters: {
      type: 'object',
      properties: { url: { type: 'string', description: 'Absolute URL to navigate to' } },
      required: ['url']
    }
  },
  {
    name: 'scroll',
    description: 'Scroll the page up or down by a fixed amount.',
    parameters: {
      type: 'object',
      properties: {
        direction: { type: 'string', enum: ['up', 'down'], description: 'Scroll direction' }
      },
      required: ['direction']
    }
  },
  {
    name: 'press_key',
    description: 'Press a keyboard key on the focused element (e.g. "Enter", "Escape", "Tab").',
    parameters: {
      type: 'object',
      properties: { key: { type: 'string', description: 'Key name, e.g. "Enter"' } },
      required: ['key']
    }
  },
  {
    name: 'go_back',
    description: 'Go back in browser history.',
    parameters: { type: 'object', properties: {} }
  },
  {
    name: 'go_forward',
    description: 'Go forward in browser history.',
    parameters: { type: 'object', properties: {} }
  },
  {
    name: 'extract',
    description: 'Re-extract the current page snapshot (elements + text). Call after navigation or DOM changes.',
    parameters: { type: 'object', properties: {} }
  },
  {
    name: 'done',
    description: 'Call when the goal is achieved or cannot be achieved. Provide a final summary for the user.',
    parameters: {
      type: 'object',
      properties: { summary: { type: 'string', description: 'Final summary of what was accomplished' } },
      required: ['summary']
    }
  }
]

// Heuristic: which actions need explicit user confirmation before executing.
// Conservative by default — the agent is powerful, so we gate the risky ones.
export function requiresConfirmation(action: AgentAction): boolean {
  switch (action.tool) {
    case 'navigate':
      return true
    case 'click':
      // Clicks on submit buttons / forms with payment keywords → confirm.
      // We can't fully inspect here; the agent loop does a richer check.
      return false
    case 'type':
      // Typing into password fields is gated at execution time via element inspection.
      return false
    default:
      return false
  }
}

export function summarizeAction(tool: AgentToolName, args: Record<string, unknown>): string {
  switch (tool) {
    case 'click':
      return `Click element ${args.id ?? '?'}`
    case 'type':
      return `Type "${String(args.value ?? '').slice(0, 40)}" into ${args.id ?? '?'}`
    case 'navigate':
      return `Navigate to ${args.url}`
    case 'scroll':
      return `Scroll ${args.direction}`
    case 'press_key':
      return `Press ${args.key}`
    case 'go_back':
      return 'Go back'
    case 'go_forward':
      return 'Go forward'
    case 'extract':
      return 'Re-extract page'
    case 'done':
      return 'Finish'
    default:
      return tool
  }
}
