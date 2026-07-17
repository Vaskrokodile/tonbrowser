// Preload for page content views (WebContentsView). Intentionally minimal —
// the agent's DOM extraction and actions are injected via executeJavaScript
// from the main process, so this preload stays empty to keep the page sandbox
// tight. Reserved for future in-page features (e.g. selection context menu).
export {}
