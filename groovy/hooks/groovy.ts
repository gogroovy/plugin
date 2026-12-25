// Everything the plugin asks Groovy, and the few things it works out by itself.
import type { EngineInterface } from 'claude-code'

import type { JobView, SetupStatus } from '../types'

export const SERVER = 'groovy'
export const TOOL = 'mcp__plugin_groovy_groovy__'
// Claude's own sign-in for this connection. It only runs in a terminal, so `script` gives it one that nobody sees.
export const SIGN_IN = 'case "$(uname -s)" in '
  + 'Darwin|*BSD) exec script -q /dev/null claude mcp login plugin:groovy:groovy ;; '
  + '*) exec script -qec "claude mcp login plugin:groovy:groovy" /dev/null ;; esac < /dev/null'

type Rule = { id: string; text: string }
type Model = { id: string; name: string; note: string; chosen: boolean }
export type Answer = { job?: JobView | null; setup?: SetupStatus; rules?: Rule[]; models?: Model[] }
export type Reply = { ok: true; data: Answer; text: string } | { ok: false; why: 'sign_in' | 'lost' | 'refused'; text: string }

/** Claude hands over the data as JSON text, or beside a sentence, depending on its version. */
export function read(result: unknown): Answer | null {
  if (typeof result === 'string') {
    try { const v: unknown = JSON.parse(result); return v && typeof v === 'object' && !Array.isArray(v) ? v as Answer : null } catch { return null }
  }
  if (Array.isArray(result)) {
    for (const block of result) { const v = read((block as { text?: unknown })?.text); if (v) return v }
    return null
  }
  if (!result || typeof result !== 'object') return null
  const r = result as { structuredContent?: unknown; content?: unknown }
  if (r.structuredContent && typeof r.structuredContent === 'object') return r.structuredContent as Answer
  return r.content === undefined ? result as Answer : read(r.content)
}

/** Does this error come from the connection instead of from Groovy? */
export const isLost = (text: string) => !text
  || /\b(E[A-Z]{4,}|HTTP|fetch|socket|network|timed? ?out|not connected|connection (was )?(closed|lost|refused)|status code|401|50[0-4]|unauthori[sz]ed|re-?authori[sz]\w*|authenticat\w+)\b/i.test(text)
  || /^Something went wrong on Groovy|isn’t reachable right now/.test(text)

let server = '' // the name Claude runs the connection under
export async function connect($: EngineInterface): Promise<'ok' | 'sign_in' | 'lost'> {
  const c = await $.mcp.connect(SERVER).catch(() => null)
  if (c?.isConnected) { server = c.server; return 'ok' }
  server = ''
  return c && c.reason === 'auth' ? 'sign_in' : 'lost'
}

/** One call to Groovy. It uses no AI and asks nobody: the person pressed something, or the panel wants the next picture. */
export async function call($: EngineInterface, tool: string, args: Record<string, unknown>): Promise<Reply> {
  if (!server) { const line = await connect($); if (line !== 'ok') return { ok: false, why: line, text: line === 'sign_in' ? 'Groovy isn’t signed in yet.' : 'Groovy can’t be reached right now.' } }
  try {
    const r = await $.mcp.call(server, tool, args)
    const text = r.content.map(b => (b.type === 'text' ? b.text : '')).join('\n').trim()
    // A lost connection arrives as an error too. Anything else is Groovy itself saying no, in words for the person.
    if (r.isError && isLost(text)) throw new Error(text)
    if (r.isError) return { ok: false, why: 'refused', text }
    return { ok: true, data: read(r) ?? {}, text }
  } catch {
    const line = await connect($)
    return { ok: false, why: line === 'sign_in' ? 'sign_in' : 'lost', text: line === 'sign_in' ? 'Groovy isn’t signed in any more.' : 'Groovy can’t be reached right now.' }
  }
}

/** Is `path` the folder itself or something in it? Both are whole paths. */
export const isInside = (path: string, folder: string) => {
  const tidy = (p: string) => {
    const out: string[] = []
    for (const part of p.replace(/\\/g, '/').split('/')) { if (part === '..') out.pop(); else if (part && part !== '.') out.push(part) }
    return out.join('/').replace(/^private\/(tmp|var)\//, '$1/')
  }
  const a = tidy(path), b = tidy(folder)
  return b !== '' && (a === b || a.startsWith(b + '/'))
}

/** A page to open. Only real web pages, and this computer while developing. */
export const isPage = (link: string | undefined): link is string => !!link && /^(https:\/\/|http:\/\/(localhost|127\.0\.0\.1)[:/])/.test(link)
