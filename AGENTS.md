# TonBrowser

AI-native Chromium browser built on Electron.

## Build & Run

```bash
npm install          # install deps
npm run dev          # dev mode (hot reload, devtools open)
npm run build        # production build to out/
npm run start        # launch production build
npm run typecheck    # typecheck only
npm run build:win    # build Windows installer (NSIS) to dist/
```

## Architecture

- **Main process** (`src/main/`): BrowserWindow, WebContentsView tab management,
  IPC handlers, persistent store (history/bookmarks/settings), AI provider layer,
  page extraction, agent loop with tool execution.
- **Preload** (`src/preload/`): contextBridge API exposed as `window.ton`.
- **Renderer** (`src/renderer/`): React UI — tab bar, toolbar, AI sidebar,
  command palette, settings, agent confirmation dialog.
- **Shared** (`src/shared/`): types and IPC channel constants.

## AI

- Default provider: **Ollama** (local, `http://localhost:11434`).
  Install Ollama, run `ollama serve`, pull a tool-capable model
  (e.g. `ollama pull qwen2.5:14b`).
- Provider layer is pluggable — OpenAI and Anthropic stubs exist in settings;
  full wiring is a follow-up.
- Two modes in the sidebar:
  - **Chat**: Q&A with optional page context (extracts DOM → text + elements).
  - **Agent**: full agentic loop — sees the page, clicks, types, navigates.
    Sensitive actions (cross-origin navigation) require explicit confirmation.
    Step cap configurable in settings (default 20).

## Keyboard Shortcuts

- `Ctrl/Cmd+K` — AI command palette
- `Ctrl/Cmd+B` — toggle AI sidebar
- `Ctrl/Cmd+T` — new tab
- `Ctrl/Cmd+W` — close tab

## Secrets

API keys for cloud providers are encrypted with Electron's `safeStorage`
(OS keychain: DPAPI on Windows, Keychain on macOS, libsecret on Linux).
Never stored in plaintext.
