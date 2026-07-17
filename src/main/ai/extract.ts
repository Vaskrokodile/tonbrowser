import { getActiveWebContents } from '../tabs.js'
import type { PageSnapshot, ActionableElement } from '@shared/types'

// Injected into the page. Runs in the page's isolated world, returns serializable data.
// Labels interactive elements with short ids (e1, e2, ...) so the agent can reference them.
const EXTRACT_SCRIPT = `
(function() {
  const INTERACTIVE = new Set(['A','BUTTON','INPUT','SELECT','TEXTAREA','SUMMARY','LABEL']);
  const MAX_ELEMENTS = 200;
  const MAX_TEXT = 120;
  const MAX_BODY = 8000;

  function isVisible(el) {
    if (!el || !el.getClientRects) return false;
    const rects = el.getClientRects();
    if (!rects.length) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    if (parseFloat(style.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return false;
    return true;
  }

  function textOf(el) {
    let t = (el.innerText || el.textContent || '').trim().replace(/\\s+/g, ' ');
    if (!t) {
      t = (el.getAttribute('aria-label') || el.getAttribute('title') || el.getAttribute('alt') || '').trim();
    }
    if (t.length > MAX_TEXT) t = t.slice(0, MAX_TEXT) + '…';
    return t;
  }

  // Remove script/style/nav noise for body text.
  function bodyText() {
    const clone = document.body.cloneNode(true);
    clone.querySelectorAll('script,style,noscript,svg,template').forEach(n => n.remove());
    let t = (clone.innerText || clone.textContent || '').trim().replace(/\\s+/g, ' ');
    if (t.length > MAX_BODY) t = t.slice(0, MAX_BODY) + '…';
    return t;
  }

  // Tag every interactive element with a data-tb-id so we can resolve it later.
  let counter = 0;
  const elements = [];
  const candidates = document.querySelectorAll(
    'a, button, input, select, textarea, summary, [role="button"], [role="link"], [role="menuitem"], [role="tab"], [onclick], [contenteditable]'
  );

  for (const el of candidates) {
    if (counter >= MAX_ELEMENTS) break;
    if (!isVisible(el)) continue;
    const id = 'e' + (++counter);
    el.setAttribute('data-tb-id', id);
    const rect = el.getBoundingClientRect();
    elements.push({
      id: id,
      tag: el.tagName.toLowerCase(),
      role: el.getAttribute('role') || undefined,
      text: textOf(el),
      href: el.getAttribute('href') || undefined,
      type: el.getAttribute('type') || undefined,
      name: el.getAttribute('name') || undefined,
      placeholder: el.getAttribute('placeholder') || undefined,
      rect: { x: Math.round(rect.x), y: Math.round(rect.y), w: Math.round(rect.width), h: Math.round(rect.height) }
    });
  }

  return {
    url: location.href,
    title: document.title,
    textContent: bodyText(),
    elements: elements,
    extractedAt: Date.now()
  };
})()
`

export async function extractPage(): Promise<PageSnapshot | null> {
  const wc = getActiveWebContents()
  if (!wc) return null

  try {
    const result = await wc.executeJavaScript(`(() => ${EXTRACT_SCRIPT})()`, true)
    return result as PageSnapshot
  } catch (err) {
    // executeJavaScript can fail on about:blank or cross-origin frames.
    return null
  }
}

// Resolve a data-tb-id back to an element and perform an action on it.
// Returns true if the element was found and the action applied.
const ACTION_SCRIPT = (id: string, action: 'click' | 'focus' | 'scrollIntoView', text?: string) => `
(function() {
  const el = document.querySelector('[data-tb-id="${id}"]');
  if (!el) return { ok: false, error: 'element not found: ${id}' };
  ${action === 'click' ? 'el.click();' : ''}
  ${action === 'focus' ? 'el.focus();' : ''}
  ${action === 'scrollIntoView' ? 'el.scrollIntoView({ block: "center", behavior: "smooth" });' : ''}
  return { ok: true };
})()
`

const TYPE_SCRIPT = (id: string, value: string) => `
(function() {
  const el = document.querySelector('[data-tb-id="${id}"]');
  if (!el) return { ok: false, error: 'element not found: ${id}' };
  el.focus();
  if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
    const setter = Object.getOwnPropertyDescriptor(
      Object.getPrototypeOf(el), 'value'
    )?.set;
    setter ? setter.call(el, ${JSON.stringify(value)}) : (el.value = ${JSON.stringify(value)});
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  } else if (el.isContentEditable) {
    el.textContent = ${JSON.stringify(value)};
    el.dispatchEvent(new InputEvent('input', { bubbles: true }));
  } else {
    return { ok: false, error: 'element not typeable' };
  }
  return { ok: true };
})()
`

const SCROLL_SCRIPT = (direction: 'up' | 'down', amount: number) => `
(function() {
  const dy = ${direction === 'down' ? amount : -amount};
  window.scrollBy({ top: dy, behavior: 'smooth' });
  return { ok: true, scrolled: dy };
})()
`

const PRESS_KEY_SCRIPT = (key: string) => `
(function() {
  const key = ${JSON.stringify(key)};
  const target = document.activeElement || document.body;
  const opts = { bubbles: true, cancelable: true, key: key, code: key };
  target.dispatchEvent(new KeyboardEvent('keydown', opts));
  target.dispatchEvent(new KeyboardEvent('keyup', opts));
  if (key === 'Enter') {
    target.dispatchEvent(new KeyboardEvent('keypress', { bubbles: true, cancelable: true, key: 'Enter', code: 'Enter' }));
  }
  return { ok: true };
})()
`

export async function clickElement(id: string): Promise<{ ok: boolean; error?: string }> {
  const wc = getActiveWebContents()
  if (!wc) return { ok: false, error: 'no active web contents' }
  try {
    return await wc.executeJavaScript(ACTION_SCRIPT(id, 'click'), true)
  } catch (e) {
    return { ok: false, error: String(e) }
  }
}

export async function focusElement(id: string): Promise<{ ok: boolean; error?: string }> {
  const wc = getActiveWebContents()
  if (!wc) return { ok: false, error: 'no active web contents' }
  try {
    return await wc.executeJavaScript(ACTION_SCRIPT(id, 'focus'), true)
  } catch (e) {
    return { ok: false, error: String(e) }
  }
}

export async function scrollIntoView(id: string): Promise<{ ok: boolean; error?: string }> {
  const wc = getActiveWebContents()
  if (!wc) return { ok: false, error: 'no active web contents' }
  try {
    return await wc.executeJavaScript(ACTION_SCRIPT(id, 'scrollIntoView'), true)
  } catch (e) {
    return { ok: false, error: String(e) }
  }
}

export async function typeIntoElement(id: string, value: string): Promise<{ ok: boolean; error?: string }> {
  const wc = getActiveWebContents()
  if (!wc) return { ok: false, error: 'no active web contents' }
  try {
    return await wc.executeJavaScript(TYPE_SCRIPT(id, value), true)
  } catch (e) {
    return { ok: false, error: String(e) }
  }
}

export async function scrollPage(direction: 'up' | 'down', amount = 600): Promise<{ ok: boolean; scrolled?: number }> {
  const wc = getActiveWebContents()
  if (!wc) return { ok: false }
  try {
    return await wc.executeJavaScript(SCROLL_SCRIPT(direction, amount), true)
  } catch {
    return { ok: false }
  }
}

export async function pressKey(key: string): Promise<{ ok: boolean }> {
  const wc = getActiveWebContents()
  if (!wc) return { ok: false }
  try {
    return await wc.executeJavaScript(PRESS_KEY_SCRIPT(key), true)
  } catch {
    return { ok: false }
  }
}
