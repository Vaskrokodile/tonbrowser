import { create } from 'zustand'
import type { ChatMessage, AgentRun, AgentAction } from '@shared/types'
import { ton } from '../lib/api'

interface ChatTurn {
  role: 'user' | 'assistant'
  content: string
  streaming?: boolean
}

interface AIStore {
  mode: 'chat' | 'agent'
  chat: ChatTurn[]
  chatInput: string
  isStreaming: boolean
  withPageContext: boolean

  // Agent
  activeRun: AgentRun | null
  activeRunId: string | null
  agentGoal: string
  pendingConfirm: { runId: string; stepIndex: number; action: AgentAction } | null

  setMode: (m: 'chat' | 'agent') => void
  setChatInput: (s: string) => void
  setWithPageContext: (b: boolean) => void
  sendChat: () => Promise<void>
  clearChat: () => void

  setAgentGoal: (s: string) => void
  runAgent: () => Promise<void>
  cancelAgent: () => Promise<void>
  respondConfirm: (approved: boolean) => Promise<void>

  init: () => void
}

export const useAI = create<AIStore>((set, get) => ({
  mode: 'chat',
  chat: [],
  chatInput: '',
  isStreaming: false,
  withPageContext: true,
  activeRun: null,
  activeRunId: null,
  agentGoal: '',
  pendingConfirm: null,

  setMode: (m) => set({ mode: m }),
  setChatInput: (s) => set({ chatInput: s }),
  setWithPageContext: (b) => set({ withPageContext: b }),

  sendChat: async () => {
    const input = get().chatInput.trim()
    if (!input || get().isStreaming) return

    const userTurn: ChatTurn = { role: 'user', content: input }
    const assistantTurn: ChatTurn = { role: 'assistant', content: '', streaming: true }
    set((s) => ({
      chat: [...s.chat, userTurn, assistantTurn],
      chatInput: '',
      isStreaming: true
    }))

    const messages: ChatMessage[] = [...get().chat.slice(0, -1).map((t) => ({ role: t.role, content: t.content })), { role: 'user', content: input }]

    const offChunk = ton.ai.onChunk((delta) => {
      set((s) => {
        const chat = [...s.chat]
        const last = chat[chat.length - 1]
        if (last && last.role === 'assistant') {
          chat[chat.length - 1] = { ...last, content: last.content + delta }
        }
        return { chat }
      })
    })
    const offDone = ton.ai.onDone(() => {
      set((s) => {
        const chat = [...s.chat]
        const last = chat[chat.length - 1]
        if (last && last.role === 'assistant') {
          chat[chat.length - 1] = { ...last, streaming: false }
        }
        return { chat, isStreaming: false }
      })
      offChunk()
      offDone()
      offError()
    })
    const offError = ton.ai.onError((err) => {
      set((s) => {
        const chat = [...s.chat]
        const last = chat[chat.length - 1]
        if (last && last.role === 'assistant') {
          chat[chat.length - 1] = { ...last, content: `Error: ${err}`, streaming: false }
        }
        return { chat, isStreaming: false }
      })
      offChunk()
      offDone()
      offError()
    })

    await ton.ai.chatStream(messages, get().withPageContext)
  },

  clearChat: () => set({ chat: [] }),

  setAgentGoal: (s) => set({ agentGoal: s }),

  runAgent: async () => {
    const goal = get().agentGoal.trim()
    if (!goal || get().activeRunId) return
    set({ agentGoal: '', activeRun: null, activeRunId: null })
    // runAgent returns the run id; steps come via onStep subscription.
    const runId = await ton.ai.agentRun(goal)
    set({ activeRunId: runId })
  },

  cancelAgent: async () => {
    const id = get().activeRunId
    if (id) await ton.ai.agentCancel(id)
  },

  respondConfirm: async (approved) => {
    const pc = get().pendingConfirm
    if (!pc) return
    set({ pendingConfirm: null })
    await ton.ai.confirmResponse(pc.runId, approved)
  },

  init: () => {
    ton.ai.onStep(({ runId, run }) => {
      set({ activeRun: run, activeRunId: runId })
    })
    ton.ai.onConfirm((payload) => {
      set({ pendingConfirm: payload })
    })
  }
}))
