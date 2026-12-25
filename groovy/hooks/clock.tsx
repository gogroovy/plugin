import type { ClientModule } from 'claude-code'

import { time } from './look'

type Props = { from: number; prefix?: string }
type State = { from: number; ticks: number; shown: number }

// A running time. Groovy's own time (`from`) always wins; between two updates this counts on by
// itself. It never runs backwards.
const Clock: ClientModule<Props, { live: State; beat: number }> = (props, surface) => {
  const { Text } = surface.elements
  let live = surface.state?.live
  if (!live) {
    const fresh: State = { from: props.from, ticks: 0, shown: props.from }
    let beat = 0
    live = fresh
    surface.setState({ live: fresh, beat })
    surface.every(250, () => { fresh.ticks += 1; beat += 1; surface.setState({ live: fresh, beat }) })
  }
  if (live.from !== props.from) { live.from = props.from; live.ticks = 0 }
  live.shown = Math.max(live.shown, live.from + live.ticks / 4)
  return <Text dimColor>{(props.prefix ?? '') + time(live.shown)}</Text>
}
export default Clock
