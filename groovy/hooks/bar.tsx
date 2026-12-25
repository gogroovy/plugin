import type { ClientModule } from 'claude-code'

import { isStill } from './look'

export type Part = { color: string; state: 'done' | 'now' | 'next' | 'wait' }
type Props = { parts: Part[]; width: number; isFinished: boolean }

const mix = (a: string, b: string, t: number) => {
  const n = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16)
  return '#' + [0, 1, 2].map(i => Math.round(n(a, i) + (n(b, i) - n(a, i)) * t).toString(16).padStart(2, '0')).join('')
}
const OFF = '#3a3745'

// One stretch per step in its worker's color. The one in progress has a light running along it;
// when the job is done, the light runs once over the whole bar.
const Bar: ClientModule<Props, number> = (props, surface) => {
  // How far the closing light has run since this drawing learned the job was done.

  const { Box, Text } = surface.elements
  if (surface.state === undefined) {
    let n = 0
    surface.setState(0)
    surface.every(60, () => { n += 1; if (!isStill(surface)) surface.setState(n) })
  }
  const tick = surface.state ?? 0
  const count = Math.max(1, props.parts.length)
  const each = Math.floor((props.width - (count - 1)) / count)
  return (
    <Box>
      {props.parts.map((p, i) => {
        const wide = i === count - 1 ? props.width - (each + 1) * (count - 1) : each
        const cells = Array.from({ length: wide }, (_, x) => {
          if (p.state === 'next') return OFF
          if ((p.state === 'done' || p.state === 'wait') && !props.isFinished) return p.color
          const at = props.isFinished ? i * (each + 1) + x : x
          const span = props.isFinished ? props.width + 24 : wide + 10
          const head = props.isFinished ? tick * 1.4 - 6 : (tick * 0.5) % span
          const near = Math.max(0, 1 - Math.abs(at - head) / 6)
          return props.isFinished ? mix(p.color, '#ffffff', near * 0.75) : mix(mix(p.color, OFF, 0.55), '#ffffff', near * 0.7)
        })
        const runs: { color: string; n: number }[] = []
        for (const color of cells) {
          const last = runs[runs.length - 1]
          if (last && last.color === color) last.n += 1
          else runs.push({ color, n: 1 })
        }
        return <Text>{runs.map(r => <Text color={r.color}>{'━'.repeat(r.n)}</Text>)}{i < count - 1 ? ' ' : ''}</Text>
      })}
    </Box>
  )
}
export default Bar
