import type { Who } from '../types'

// One color per worker, readable on dark and light.
export const COLOR: Record<Who | 'good' | 'bad' | 'you' | 'quiet', string> = {
  groovy: '#b07be0', claude: '#d97757', codex: '#3fb3ba', grok: '#8fa3bf',
  good: '#4eba65', bad: '#e0616b', you: '#e5a93d', quiet: '#6f6b7d',
}
export const NAME: Record<Who, string> = { claude: 'Claude', codex: 'Codex', grok: 'Grok', groovy: 'Groovy' }

// People can turn movement off. Older versions of Claude don't say, and then it moves.
export const isStill = (surface: object) => (surface as { isMotionReduced?: boolean }).isMotionReduced === true

// Always rounded down, so a clock never shows a second that hasn't passed.
export const time = (n: number) => {
  const s = Math.max(0, Math.floor(n)), m = Math.floor(s / 60), h = Math.floor(m / 60)
  const two = (x: number) => String(x).padStart(2, '0')
  return h ? `${h}h ${two(m % 60)}m` : m ? `${m}m ${two(s % 60)}s` : `${s}s`
}

/** As much of a text as fits in some rows, and whether that is all of it. */
export function fit(text: string, columns: number, rows: number): { text: string; isCut: boolean } {
  const kept: string[] = []
  let left = rows
  const all = text.trim().split('\n')
  for (const line of all) {
    const takes = Math.max(1, Math.ceil([...line].length / columns))
    if (takes > left) { if (left > 0) kept.push([...line].slice(0, left * columns - 1).join('')); return { text: kept.join('\n').trimEnd(), isCut: true } }
    kept.push(line)
    left -= takes
  }
  return { text: kept.join('\n'), isCut: false }
}
