import type { ClientModule } from 'claude-code'

import { isStill } from './look'

// A note passed from one worker to the next. It writes itself out once, then rests.
const Told: ClientModule<{ name: string; color: string; text: string }, number> = (props, surface) => {
  const { Text } = surface.elements
  const end = props.text.length + 8
  if (surface.state === undefined) {
    let n = 0
    surface.setState(0)
    const stop = surface.every(35, () => { n += 1; surface.setState(n); if (n >= end) stop() })
  }
  const n = isStill(surface) ? end : surface.state ?? 0
  const isNew = n < end
  return (
    <Text>
      <Text dimColor>told </Text><Text color={props.color} bold={isNew}>{props.name}</Text><Text dimColor>: </Text>
      <Text dimColor={!isNew}>{props.text.slice(0, n)}</Text>{n < props.text.length ? <Text color={props.color}>▌</Text> : ''}
    </Text>
  )
}
export default Told
