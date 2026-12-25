import type { ClientModule } from 'claude-code'

import { isStill } from './look'

// Groovy's sloth, drawn in half blocks: 16 by 12 dots in 16 by 6 cells.
// It blinks while it works and closes its eyes, happy, when the job is done.
const BASE = [
  '....TTTTTTTT....',
  '..TTTTTTTTTTTT..',
  '.TTTTTTTTTTTTTT.',
  '.PPLLLLLLLLLLPP.',
  'PPLLLLLLLLLLLLPP',
  'PPLLLDDLLDDLLLPP',
  'PPLDDWDLLDWDDLPP',
  'QDDDDDLNNLDDDDDQ',
  'QDDLLLLNNLLLLDDQ',
  '.QLLLSLLLLSLLLQ.',
  '.QQLLLSSSSLLLQQ.',
  '..QQQLLLLLLQQQ..',
]
const SHUT: Record<number, string> = { 6: 'PPLDDDDLLDDDDLPP' }
const INK: Record<string, string> = {
  T: '#a87be6', P: '#8f5fd0', Q: '#6d42ad', L: '#efe2fa', D: '#4b2a78', W: '#ffffff', N: '#2a1446', S: '#7a4aa8',
}

const Sloth: ClientModule<{ mood: 'busy' | 'happy' | 'still' }, number> = (props, surface) => {
  const { Box, Text } = surface.elements
  if (surface.state === undefined) {
    let n = 0
    surface.setState(0)
    surface.every(180, () => { n += 1; surface.setState(n) })
  }
  const n = surface.state ?? 0
  const isShut = props.mood === 'happy' || (props.mood === 'busy' && !isStill(surface) && (n % 22 === 0 || n % 22 === 3))
  const rows = BASE.map((r, i) => (isShut && SHUT[i] ? SHUT[i]! : r))
  return (
    <Box flexDirection="column">
      {Array.from({ length: 6 }, (_, y) => (
        <Text>
          {Array.from({ length: 16 }, (_, x) => {
            const up = INK[rows[y * 2]![x]!]
            const down = INK[rows[y * 2 + 1]![x]!]
            if (up && down) return <Text color={up} backgroundColor={down}>▀</Text>
            if (up) return <Text color={up}>▀</Text>
            if (down) return <Text color={down}>▄</Text>
            return ' '
          })}
        </Text>
      ))}
    </Box>
  )
}
export default Sloth
