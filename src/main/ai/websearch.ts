import type { WebSearchResult } from '@shared/types'

// Fetches web search results from DuckDuckGo's HTML endpoint.
// We parse the simplified HTML to extract result titles, URLs, and snippets.
export async function webSearch(query: string): Promise<WebSearchResult[]> {
  const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      },
      signal: AbortSignal.timeout(10000)
    })
    if (!res.ok) return []
    const html = await res.text()
    return parseDuckDuckGoHtml(html)
  } catch {
    return []
  }
}

function parseDuckDuckGoHtml(html: string): WebSearchResult[] {
  const results: WebSearchResult[] = []

  // DuckDuckGo HTML results have this structure:
  // <a rel="nofollow" class="result__a" href="...">Title</a>
  // <a class="result__snippet" href="...">Snippet text</a>
  // The URL is in a redirect wrapper: //duckduckgo.com/l/?uddg=<encoded_url>

  const resultBlocks = html.split(/class="result\s/)
  for (const block of resultBlocks.slice(1)) {
    // Extract title + URL
    const titleMatch = block.match(/class="result__a"[^>]*href="([^"]*)"[^>]*>(.*?)<\/a>/s)
    if (!titleMatch) continue

    const rawUrl = titleMatch[1]
    const titleHtml = titleMatch[2]
    const title = decodeHtmlEntities(titleHtml.replace(/<[^>]*>/g, ''))
    const url = decodeDdgUrl(rawUrl)
    if (!url || !title) continue

    // Extract snippet
    const snippetMatch = block.match(/class="result__snippet"[^>]*>(.*?)<\/a>/s)
    const snippet = snippetMatch
      ? decodeHtmlEntities(snippetMatch[1].replace(/<[^>]*>/g, '')).trim()
      : ''

    // Extract favicon if available
    const faviconMatch = block.match(/class="result__icon__img"[^>]*src="([^"]*)"/)
    const favicon = faviconMatch ? faviconMatch[1] : undefined

    results.push({ title, url, snippet, favicon })
  }

  return results.slice(0, 15)
}

function decodeDdgUrl(rawUrl: string): string {
  // DuckDuckGo wraps URLs in a redirect: //duckduckgo.com/l/?uddg=<encoded>&rut=...
  try {
    const u = new URL(rawUrl.startsWith('//') ? `https:${rawUrl}` : rawUrl)
    const uddg = u.searchParams.get('uddg')
    if (uddg) return decodeURIComponent(uddg)
    return rawUrl
  } catch {
    return rawUrl
  }
}

function decodeHtmlEntities(s: string): string {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .trim()
}
