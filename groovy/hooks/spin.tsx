import type { ClientModule } from 'claude-code'

import { isStill } from './look'

// The mark beside whoever is working. Moves without asking the engine to redraw.
const FRAMES = ['·', '✢', '✳', '✶', '✻', '✽', '✻', '✶', '✳', '✢']

const Spin: ClientModule<{ color: string }, number> = (props, surface) => {
  const { Text } = surface.elements
  if (surface.state === undefined) {
    let n = 0
    surface.setState(0)
    surface.every(110, () => { n += 1; if (!isStill(surface)) surface.setState(n) })
  }
  return <Text color={props.color}>{isStill(surface) ? '✻' : FRAMES[(surface.state ?? 0) % FRAMES.length]}</Text>
}
export default Spin
