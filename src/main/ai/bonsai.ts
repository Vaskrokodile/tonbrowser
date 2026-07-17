import { app, BrowserWindow, dialog } from 'electron'
import { spawn, ChildProcess } from 'child_process'
import { join } from 'path'
import { mkdirSync, existsSync, createWriteStream, unlinkSync, writeFileSync, readFileSync } from 'fs'
import { pipeline } from 'stream/promises'
import { Readable } from 'stream'
import { IPC } from '@shared/types'
import type { BonsaiStatus, BonsaiState } from '@shared/types'
import { getMainWindow } from '../window.js'

// ---- Constants ----
// Pre-built llama.cpp binary (PrismML fork with Q1_0 support) for Windows CUDA 12.4
const LLAMA_BIN_URL = 'https://github.com/PrismML-Eng/llama.cpp/releases/download/prism-b9570-0ad1dab/llama-prism-b1-0ad1dab-bin-win-cuda-12.4-x64.zip'
const LLAMA_DLL_URL = 'https://github.com/PrismML-Eng/llama.cpp/releases/download/prism-b9570-0ad1dab/cudart-llama-bin-win-cuda-12.4-x64.zip'
// 1-bit Bonsai 27B GGUF model (~3.53 GiB)
const MODEL_URL = 'https://huggingface.co/prism-ml/Bonsai-27B-gguf/resolve/main/Bonsai-27B-Q1_0.gguf'
const MODEL_FILE = 'Bonsai-27B-Q1_0.gguf'
const SERVER_PORT = 8080

// ---- State ----
let status: BonsaiStatus = {
  state: 'not-downloaded',
  progress: 0,
  error: null,
  serverPort: null
}
let serverProcess: ChildProcess | null = null
let downloadAbort: AbortController | null = null

// ---- Paths ----
// Download directory can be customized by the user (default: userData/bonsai)
let customDownloadDir: string | null = null

function getDownloadDir(): string {
  return customDownloadDir ?? join(app.getPath('userData'), 'bonsai')
}

function getConfigPath(): string {
  return join(app.getPath('userData'), 'bonsai-config.json')
}

// Load saved download dir on startup
try {
  const cfg = readFileSync(getConfigPath(), 'utf-8')
  const parsed = JSON.parse(cfg)
  if (parsed.downloadDir && existsSync(parsed.downloadDir)) {
    customDownloadDir = parsed.downloadDir
  }
} catch { /* no config yet */ }

function getModelDir(): string {
  return getDownloadDir()
}
function getModelPath(): string {
  return join(getModelDir(), MODEL_FILE)
}
function getLlamaDir(): string {
  return join(getModelDir(), 'llama-bin')
}
function getLlamaServerPath(): string {
  return join(getLlamaDir(), 'llama-server.exe')
}

export function getBonsaiDownloadDir(): string {
  return getDownloadDir()
}

export async function pickBonsaiDownloadDir(): Promise<string | null> {
  // Need a parent window for the dialog to show on Windows
  const parent = getMainWindow()
  const opts: Electron.OpenDialogOptions = {
    title: 'Choose where to download Bonsai model files',
    message: 'Select a drive/folder with at least 5 GB of free space for the Bonsai 27B model',
    properties: ['openDirectory'],
    buttonLabel: 'Select Folder'
  }
  const result = parent
    ? await dialog.showOpenDialog(parent, opts)
    : await dialog.showOpenDialog(opts)
  if (result.canceled || result.filePaths.length === 0) return null
  const dir = result.filePaths[0]
  customDownloadDir = dir
  // Save to config
  writeFileSync(getConfigPath(), JSON.stringify({ downloadDir: dir }))
  // Re-check status at new location
  checkBonsaiStatus()
  return dir
}

// ---- Status management ----
function setStatus(patch: Partial<BonsaiStatus>) {
  status = { ...status, ...patch }
  // Notify all renderer windows
  for (const win of BrowserWindow.getAllWindows()) {
    win.webContents.send(IPC.BONSAI_ON_STATUS_CHANGE, status)
  }
}

export function getBonsaiStatus(): BonsaiStatus {
  return status
}

// ---- Check if files exist on disk ----
export function checkBonsaiStatus(): BonsaiStatus {
  const modelExists = existsSync(getModelPath())
  const llamaExists = existsSync(getLlamaServerPath())
  if (modelExists && llamaExists) {
    if (status.state === 'not-downloaded' || status.state === 'downloading') {
      setStatus({ state: 'downloaded', progress: 1, error: null })
    }
  } else if (status.state === 'ready' || status.state === 'loading') {
    // Files were removed while server was running
    stopServer()
    setStatus({ state: 'not-downloaded', progress: 0, error: null })
  }
  return status
}

// ---- Download ----
export async function downloadBonsai(): Promise<void> {
  if (status.state === 'downloading') return
  downloadAbort = new AbortController()
  setStatus({ state: 'downloading', progress: 0, error: null })

  try {
    mkdirSync(getModelDir(), { recursive: true })
    mkdirSync(getLlamaDir(), { recursive: true })

    // Phase 1: Download llama.cpp binary (zip)
    if (!existsSync(getLlamaServerPath())) {
      await downloadAndExtractZip(LLAMA_BIN_URL, getLlamaDir(), 0, 0.15)
    }

    // Phase 2: Download CUDA DLLs (zip)
    const dllDir = getLlamaDir()
    if (!existsSync(join(dllDir, 'cudart64_12.dll'))) {
      await downloadAndExtractZip(LLAMA_DLL_URL, dllDir, 0.15, 0.30)
    }

    // Phase 3: Download model file (GGUF, ~3.5 GB — the big one)
    if (!existsSync(getModelPath())) {
      await downloadFile(MODEL_URL, getModelPath(), 0.30, 1.0)
    }

    setStatus({ state: 'downloaded', progress: 1, error: null })
  } catch (err) {
    if ((err as Error).name === 'AbortError') {
      setStatus({ state: 'not-downloaded', progress: 0, error: 'Download cancelled' })
    } else {
      setStatus({ state: 'error', progress: 0, error: (err as Error).message })
    }
  } finally {
    downloadAbort = null
  }
}

export function cancelDownload(): void {
  if (downloadAbort) downloadAbort.abort()
}

async function downloadAndExtractZip(url: string, destDir: string, startProgress: number, endProgress: number): Promise<void> {
  const tmpPath = join(destDir, 'tmp-download.zip')
  await downloadFile(url, tmpPath, startProgress, (startProgress + endProgress) / 2)
  // Extract using PowerShell's Expand-Archive (available on all Windows)
  const { execSync } = await import('child_process')
  execSync(`powershell -Command "Expand-Archive -Path '${tmpPath}' -DestinationPath '${destDir}' -Force"`, { timeout: 60000 })
  unlinkSync(tmpPath)
}

async function downloadFile(url: string, destPath: string, startProgress: number, endProgress: number): Promise<void> {
  const res = await fetch(url, { signal: downloadAbort?.signal })
  if (!res.ok) throw new Error(`Download failed: ${res.status} ${res.statusText}`)
  const total = Number(res.headers.get('content-length') || 0)
  let received = 0
  const writer = createWriteStream(destPath)
  const reader = Readable.fromWeb(res.body as unknown as import('stream/web').ReadableStream)
  let lastReport = 0
  reader.on('data', (chunk: Buffer) => {
    received += chunk.length
    const now = Date.now()
    if (now - lastReport > 200) {
      lastReport = now
      const frac = total > 0 ? received / total : 0
      const overall = startProgress + frac * (endProgress - startProgress)
      setStatus({ state: 'downloading', progress: overall })
    }
  })
  await pipeline(reader, writer)
  setStatus({ state: 'downloading', progress: endProgress })
}

// ---- Server lifecycle ----
export async function loadBonsai(): Promise<void> {
  if (status.state === 'ready' || status.state === 'loading') return
  if (!existsSync(getModelPath()) || !existsSync(getLlamaServerPath())) {
    setStatus({ state: 'error', error: 'Model or llama.cpp binary not found. Download first.' })
    return
  }
  setStatus({ state: 'loading', error: null })

  try {
    const modelPath = getModelPath()
    const llamaServer = getLlamaServerPath()
    const llamaDir = getLlamaDir()

    // Start llama-server with Bonsai-recommended settings
    const args = [
      '-m', modelPath,
      '--port', String(SERVER_PORT),
      '--host', '127.0.0.1',
      '-c', '8192',           // 8K context (fits in 12GB VRAM with room for KV cache)
      '-ngl', '999',          // Offload all layers to GPU
      '--temp', '0.5',
      '--top-p', '0.85',
      '--top-k', '20',
      '--min-p', '0',
      '--reasoning-budget', '0',  // Disable thinking mode for faster responses
      '--no-webui',           // Don't serve the built-in web chat
    ]

    serverProcess = spawn(llamaServer, args, {
      cwd: llamaDir,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    })

    let stderrBuffer = ''
    serverProcess.stderr?.on('data', (data: Buffer) => {
      stderrBuffer += data.toString()
      // Check for server ready signal
      if (stderrBuffer.includes('server listening') || stderrBuffer.includes('HTTP server listening')) {
        setStatus({ state: 'ready', serverPort: SERVER_PORT, error: null })
      }
    })

    serverProcess.on('exit', (code) => {
      serverProcess = null
      if (status.state === 'ready') {
        // Server crashed or was stopped
        setStatus({ state: 'downloaded', serverPort: null, error: code ? `Server exited with code ${code}` : null })
      }
    })

    // Wait up to 60 seconds for the server to be ready
    await waitForServer(60000)
  } catch (err) {
    setStatus({ state: 'error', error: (err as Error).message })
  }
}

async function waitForServer(timeoutMs: number): Promise<void> {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    if (status.state === 'ready') return
    // Also try a health check
    try {
      const res = await fetch(`http://127.0.0.1:${SERVER_PORT}/v1/models`, { signal: AbortSignal.timeout(2000) })
      if (res.ok) {
        setStatus({ state: 'ready', serverPort: SERVER_PORT, error: null })
        return
      }
    } catch {
      // Server not ready yet
    }
    await new Promise((r) => setTimeout(r, 1000))
  }
  throw new Error('Server failed to start within 60 seconds')
}

export function stopServer(): void {
  if (serverProcess) {
    try { serverProcess.kill() } catch { /* already dead */ }
    serverProcess = null
  }
  if (status.state === 'ready' || status.state === 'loading') {
    setStatus({ state: 'downloaded', serverPort: null })
  }
}

export function isBonsaiReady(): boolean {
  return status.state === 'ready'
}

export function getBonsaiServerUrl(): string | null {
  return status.state === 'ready' && status.serverPort
    ? `http://127.0.0.1:${status.serverPort}/v1`
    : null
}
