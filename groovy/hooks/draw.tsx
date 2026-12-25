// The panel beside the chat, the row above the prompt, and what stays in the conversation.
import type { ElementConstructor, On } from 'claude-code'

import type { Part } from './bar'
import { areYouSure, go, hasEvenBoxes, hide, goesOnByItself, isOver, openNext, page, PANE, picture, reply, show, signIn, startTest, stop } from './live'
import { COLOR, fit, NAME, time } from './look'
import { MARK_PNG } from './mark'
import { isPage } from './groovy'
import type { JobStep, JobView, Seen } from '../types'

const isActive = (s: JobStep) => s.state === 'working' || s.state === 'problem'
// Not every terminal can click a link, and Claude Code takes the mouse in its full-screen layout. A button works in all of them.
const canPress = (e: { surface: string; viewport?: { isFullscreen?: boolean } }) => e.surface === 'terminal' && e.viewport?.isFullscreen === true
const isRunning = (job: JobView) => job.state === 'starting' || job.state === 'working'
// Groovy's time, and the moments since it was sent. After a sleep or a lost connection nobody knows, so it waits.
const since = (now: Seen, isLive: boolean) => {
  const passed = (Date.now() - now.at) / 1000
  return isLive && isRunning(now.job) && passed > 0 && passed < 25 ? passed : 0
}

export const draw = (on: On) => {
  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { seen: now, line, isStopping: isSure } = await picture($)
    const isLive = line === 'ok'
    const { Box, Text, Button, Link } = $.ui.resolve(e)
    const isTerminal = e.surface === 'terminal'
    // The apps need telling to use the terminal's even letters.
    const cells = isTerminal ? {} : { mono: true }
    const canBar = isTerminal || (await hasEvenBoxes($))
    const digits = isTerminal ? {} : { tabular: true }
    const wide = Math.max(30, e.props.bodyColumns - 2)
    if (!now) return <Box padding={1}><Text dimColor>No job yet. Say what you want and add “use Groovy”.</Text></Box>
    const job = now.job
    const more = since(now, isLive)

    const spin = (key: string, color: string) => {
      if (e.surface === 'terminal' || e.surface === 'desktop') {
        const { Client } = $.ui.resolve(e)
        return <Client key={`spin-${key}`} module="./spin.tsx" props={{ color }} width={1} height={1} />
      }
      return <Text color={color}>✻</Text>
    }
    const clock = (key: string, from: number, prefix = '') => {
      if (isLive && (e.surface === 'terminal' || e.surface === 'desktop')) {
        const { Client } = $.ui.resolve(e)
        return <Client key={`clock-${job.id}-${key}`} module="./clock.tsx" props={{ from: from + more, prefix }} height={1} />
      }
      return <Text dimColor>{isLive ? prefix + time(from) : ''}</Text>
    }
    const mark = () => {
      if (e.surface === 'terminal') {
        const { Client } = $.ui.resolve(e)
        const mood = job.state === 'done' ? 'happy' : isRunning(job) && isLive ? 'busy' : 'still'
        return <Client key="mark" module="./sloth.tsx" props={{ mood }} width={16} height={6} />
      }
      const { Image } = $.ui.resolve(e) as { Image?: ElementConstructor<{ source: { png: string }; columns: number; rows: number; alt: string }> }
      if (!Image) return <Text color={COLOR.groovy}>◆</Text> // an older app has no pictures
      return <Image source={{ png: MARK_PNG }} columns={9} rows={3} alt="Groovy" />
    }

    const isWaiting = job.state === 'asking' || job.state === 'paused'
    const total = job.steps.length
    const done = job.steps.filter(s => s.state === 'done').length
    const status = job.state === 'done' ? 'Finished' : job.state === 'failed' ? 'Didn’t finish' : job.state === 'stopped' ? 'Stopped'
      : !isLive ? 'Reconnecting'
      : job.state === 'asking' || goesOnByItself(job) ? 'Waiting for you' : job.state === 'paused' ? 'Paused'
      : total === 0 ? 'Choosing who does what' : `Step ${Math.min(done + 1, total)} of ${total}`
    const tone = job.state === 'done' ? COLOR.good : job.state === 'failed' ? COLOR.bad : isWaiting || !isLive ? COLOR.you : COLOR.groovy

    const openPage = (key: string, label: string, link: string) => canPress(e)
      ? <Button key={key} onPress={async () => { await page($, link) }}>{`${label} ↗`}</Button> : <Link href={link} label={`${label} ↗`} />
    const isSmall = isTerminal && e.props.placement === 'inline'
    const isRoomy = !isSmall && (e.props.scroll.bodyRows >= 30 || !isTerminal)
    const active = isOver(job) ? 0 : job.steps.filter(isActive).length
    const hasFacts = !!job.facts && job.facts.length > 0
    // Above the prompt there are only a few rows. The title and the buttons always keep theirs; the steps share the rest.
    // In a low window the question right below needs those rows too.
    const isBare = isSmall && isWaiting && (e.viewport?.rows ?? 24) < 34
    const hasBar = !isBare && (!isSmall || e.props.scroll.bodyRows >= 6)
    const free = e.props.scroll.bodyRows - 2 - (hasBar ? 1 : 0) - (isOver(job) ? (hasFacts ? 2 : 1) : 0)
    const folded = Math.min(2, total - active)
    const perBusy = !isSmall || active * 4 + folded <= free ? 4 : active * 2 + folded <= free ? 2 : 1
    // How many of a worker's latest lines fit once everything else has its place.
    const room = isSmall ? 1 : Math.max(2, Math.min(8, Math.floor((e.props.scroll.bodyRows - 14 - total * (isRoomy ? 2 : 1) - active * 2) / Math.max(1, active))))
    const nameWide = Math.min(14, Math.max(7, ...job.steps.map(s => s.worker.length + 1)))

    const told = (s: JobStep, to: NonNullable<JobStep['note']>) => {
      if (e.surface === 'terminal' || e.surface === 'desktop') {
        const { Client } = $.ui.resolve(e)
        return <Client key={`told-${s.id}`} module="./told.tsx" props={{ name: NAME[to.to], color: COLOR[to.to], text: to.text }} width={wide - nameWide - 3} height={1} />
      }
      return <Text><Text dimColor>told </Text><Text color={COLOR[to.to]}>{NAME[to.to]}</Text><Text dimColor>: {to.text}</Text></Text>
    }
    const gap = (s: JobStep, i: number) => {
      const next = job.steps[i + 1]
      return isRoomy && next && s.state === 'done' && isTerminal ? <Text color={COLOR.quiet}>│</Text> : isRoomy && next ? <Text> </Text> : null
    }
    const quiet = (s: JobStep, i: number) => {
      const isDone = s.state === 'done', isBad = s.state === 'problem'
      const words = isDone || isBad ? s.result ?? s.title : s.title
      const right = isDone ? time(s.seconds) : isBad ? 'didn’t finish' : s.state === 'stopped' ? 'stopped' : s.state === 'queued' ? s.result ? 'needs your yes' : 'up next' : s.added ? 'added' : ''
      return (
        <Box key={s.id} flexDirection="column">
          <Box justifyContent="space-between" width={wide}>
            <Box gap={1} width={wide - right.length - 1}>
              <Text color={isBad ? COLOR.bad : isDone ? (s.issue ? COLOR.you : COLOR.good) : COLOR.quiet}>{isBad ? '!' : isDone ? (s.issue ? '!' : '✓') : s.state === 'stopped' ? '×' : '○'}</Text>
              <Box width={nameWide} flexShrink={0}><Text color={isDone ? COLOR[s.who] : undefined} dimColor={!isDone} bold={isDone} wrap="truncate-end">{s.worker}</Text></Box>
              <Text dimColor={!isDone} wrap="truncate-end">{words}</Text>
            </Box>
            <Text dimColor {...digits}>{right}</Text>
          </Box>
          {s.note && !isSmall && (
            <Box>
              <Box width={nameWide + 3}><Text color={COLOR.quiet}>│</Text></Box>
              {told(s, s.note)}
            </Box>
          )}
          {gap(s, i)}
        </Box>
      )
    }

    const busy = (s: JobStep, i: number) => {
      const isAsked = job.ask?.step === s.id
      const isStuck = s.state === 'problem' || isAsked || job.state === 'paused'
      const color = isStuck ? COLOR.you : COLOR[s.who]
      const inside = wide - 4
      return (
        <Box key={s.id} flexDirection="column"><Box flexDirection="column" borderStyle="round" borderColor={color} paddingX={1} width={wide}>
          <Box justifyContent="space-between" width={inside}>
            <Box gap={1}>
              {isStuck ? <Text color={color}>{isAsked ? '?' : s.state === 'problem' ? '!' : '○'}</Text> : spin(s.id, color)}
              <Text bold color="#14121a" backgroundColor={COLOR[s.who]}>{` ${s.worker} `}</Text>
              <Text bold wrap="truncate-end">{s.title}</Text>
            </Box>
            {isStuck ? <Text color={color}>{isAsked ? 'your turn' : s.state === 'problem' ? 'needs you' : 'paused'}</Text> : clock(s.id, s.seconds)}
          </Box>
          {s.lines.slice(-room).map((l, i, shown) => {
            const isLast = i === shown.length - 1 && !isStuck
            return (
              <Box justifyContent="space-between" width={inside} key={`${s.id}-${s.lines.length - shown.length + i}`}>
                <Box gap={1} paddingLeft={2}>
                  <Text color={isLast ? color : COLOR.good}>{isLast ? '›' : '✓'}</Text>
                  <Text dimColor={!isLast} wrap="truncate-middle">{l.text}</Text>
                </Box>
                {l.add !== undefined && <Text {...cells}><Text color={COLOR.good}>+{l.add}</Text>{l.del ? <Text color={COLOR.bad}> −{l.del}</Text> : ''}</Text>}
              </Box>
            )
          })}
          {isAsked && !isSmall && (
            <Box gap={1} paddingLeft={2}><Text color={COLOR.you}>›</Text><Text color={COLOR.you} wrap="wrap">{job.ask!.question}</Text></Box>
          )}
        </Box>{gap(s, i)}</Box>
      )
    }

    // The same without a frame, for when there is no room for one.
    const flat = (s: JobStep) => {
      const isStuck = s.state === 'problem' || job.ask?.step === s.id || job.state === 'paused'
      const color = isStuck ? COLOR.you : COLOR[s.who], last = s.lines[s.lines.length - 1]
      return (
        <Box key={s.id} flexDirection="column">
          <Box justifyContent="space-between" width={wide}>
            <Box gap={1} width={wide - 10}>
              {isStuck ? <Text color={color}>!</Text> : spin(s.id, color)}
              <Box width={nameWide} flexShrink={0}><Text bold color={COLOR[s.who]} wrap="truncate-end">{s.worker}</Text></Box>
              <Text bold wrap="truncate-end">{s.title}</Text>
            </Box>
            {isStuck ? <Text color={color}>needs you</Text> : clock(s.id, s.seconds)}
          </Box>
          {perBusy === 2 && <Box gap={1} paddingLeft={nameWide + 3}><Text color={color}>›</Text><Text dimColor wrap="truncate-middle">{last?.text ?? 'Starting'}</Text></Box>}
        </Box>
      )
    }

    const bar = () => {
      if (job.steps.length === 0) return <Text color={COLOR.quiet}>{isTerminal ? '━'.repeat(wide) : ''}</Text>
      if (!canBar || (e.surface !== 'terminal' && e.surface !== 'desktop')) return <Text> </Text>
      const { Client } = $.ui.resolve(e)
      const parts: Part[] = job.steps.map(s => s.state === 'done' ? { color: COLOR[s.who], state: 'done' }
        : !isActive(s) ? { color: COLOR.quiet, state: 'next' }
        : s.state === 'working' && isRunning(job) && isLive ? { color: COLOR[s.who], state: 'now' } : { color: COLOR.you, state: 'wait' })
      return <Box {...cells}><Client key={job.state === 'done' ? `bar-done-${job.id}` : `bar-${job.id}`} module="./bar.tsx" props={{ parts, width: wide, isFinished: job.state === 'done' }} width={wide} height={1} /></Box>
    }

    // A small window folds what is behind and ahead, so whoever works now always fits.
    const steps = () => {
      const seen = job.steps.map((s, i) => ({ s, i, isBusy: isActive(s) && !isOver(job) }))
      const line = (x: (typeof seen)[number]) => (!x.isBusy ? quiet(x.s, x.i) : perBusy === 4 ? busy(x.s, x.i) : flat(x.s))
      if (!isSmall) return seen.map(line)
      const rest = free - active * perBusy // what is left for everyone who isn't working
      if (seen.length - active <= rest) return seen.map(line)
      const past = seen.filter(x => !x.isBusy && x.s.state === 'done'), ahead = seen.filter(x => !x.isBusy && x.s.state !== 'done')
      if (rest < 2) return [
        ...seen.filter(x => x.isBusy).slice(0, Math.max(0, free)).map(line),
        rest === 1 && <Text key="rest"><Text color={COLOR.good}>✓ </Text><Text dimColor>{past.length} done{ahead.length > 0 ? `, ${ahead.length} to go` : ''}</Text></Text>,
      ]
      const keep = Math.max(0, rest - 1 - (ahead.length > 0 ? 1 : 0)) // the latest results that still fit
      const old = past.slice(0, past.length - keep)
      return [
        old.length > 0 && <Text key="past"><Text color={COLOR.good}>✓ </Text><Text dimColor>{old.length === 1 ? '1 step done' : `${old.length} steps done`}</Text></Text>,
        ...past.slice(past.length - keep).map(line), ...seen.filter(x => x.isBusy).map(line),
        ahead.length === 1 ? line(ahead[0]!) : ahead.length > 1 && <Text key="ahead" dimColor>○ {ahead.length} more to go</Text>,
      ]
    }

    const over = job.state === 'done' ? '✓ All done' : job.state === 'failed' ? '! Groovy couldn’t finish this' : job.state === 'stopped' ? '× You stopped this job' : ''
    return (
      <Box flexDirection="column" paddingX={1} gap={isSmall ? 0 : 1}>
        {isSmall ? (
          <Box justifyContent="space-between" width={wide}>
            <Box gap={1}><Text bold color={COLOR.groovy}>Groovy</Text><Text bold wrap="truncate-end">{job.title}</Text></Box>
            <Box gap={1}><Text color={tone}>{status}</Text>{isRunning(job) ? clock(`job-${done}-${total}`, job.seconds, '· ') : <Text dimColor>· {time(job.seconds)}</Text>}</Box>
          </Box>
        ) : <Box gap={2} alignItems="center">
          {mark()}
          <Box flexDirection="column" width={isTerminal ? wide - 18 : wide - 11}>
            <Text bold color={COLOR.groovy}>Groovy</Text>
            <Text bold wrap="wrap">{job.title}</Text>
            <Box gap={1}>
              <Text color={tone}>{status}</Text>
              {isRunning(job) && total > 0 ? clock(`job-${done}-${total}`, job.seconds, '· ') : job.state === 'starting' ? null : <Text dimColor>· {time(job.seconds)}</Text>}
            </Box>
          </Box>
        </Box>}
        {hasBar && bar()}
        {/* In a small window a question needs the room; the steps are in the chat just above. */}
        {isSmall && isWaiting ? null : total === 0
          ? isOver(job) ? null : isWaiting ? <Text dimColor>○ Starts as soon as you’re back</Text>
            : <Box gap={1}>{spin('plan', COLOR.groovy)}<Text dimColor>Reading your request and your rules</Text></Box>
          : <Box flexDirection="column">{steps()}</Box>}
        {over && (
          <Box flexDirection="column">
            <Text bold color={tone}>{over}</Text>
            {hasFacts && <Text dimColor {...(isSmall ? { wrap: 'truncate-end' as const } : {})}>{job.facts!.join('  ·  ')}</Text>}
          </Box>
        )}
        {!isBare && <Box gap={2}>
          {!isOver(job) && !isSure && <Button key="stop" dimColor onPress={async () => { await areYouSure($, true) }}>Stop</Button>}
          {!isOver(job) && isSure && <Text>Stop this job?</Text>}
          {!isOver(job) && isSure && <Button key="stop-yes" onPress={async () => { await stop($, job) }}>Yes, stop it</Button>}
          {!isOver(job) && isSure && <Button key="stop-no" dimColor onPress={async () => { await areYouSure($, false) }}>Keep going</Button>}
          {!isSure && job.pull && isPage(job.pull.link) && openPage('pull', job.pull.text, job.pull.link)}
          {!isSure && isPage(job.link) && openPage('groovy', 'Open in Groovy', job.link)}
        </Box>}
      </Box>
    )
  })

  // ── The row above the prompt: a question, something that is needed, or a short status with the panel closed ─
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const { seen: now, hint: tip, isOpen: isShown, line: state, sending: busy } = await picture($)
    if (e.props.hasSurvey) return next(e)
    const { Box, Text, Button, Link } = $.ui.resolve(e)
    const job = now && !isOver(now.job) ? now.job : null
    const isTerminal = e.surface === 'terminal'
    // Whatever is below these rows can't be seen or pressed. A frame takes two of them, so it goes first.
    const most = (e.props as { maxRows?: number }).maxRows ?? 99, across = Math.max(20, (e.props.bodyColumns ?? 80) - 4)
    const frame = (color: string, rows = 7) => (most >= rows ? { borderStyle: 'round' as const, borderColor: color, paddingX: 1 } : { paddingX: 1 })
    const tall = (text: string, columns = across) => text.split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length / columns)), 0)
    const open = (key: string, label: string, link: string, press: () => Promise<void>) => isTerminal
      ? <Button key={key} hotkey="1" variant="primary" onPress={press}>{label}</Button> : <Link href={link} label={`${label} ↗`} />

    // Without a sign-in no answer arrives, so that comes first.
    const isSignedOut = tip?.kind === 'sign_in' || tip?.kind === 'signing_in' || (!!job && state === 'sign_in')
    // What Groovy wants to send, publish or delete, exactly as it will happen. The yes is given right here.
    if (job?.ask?.approve && !isSignedOut) {
      const { id, choices, approve } = job.ask
      const others = 2 + tall(approve.what) // who is asking, what, and the buttons
      const some = fit(approve.details, across - 4, Math.max(1, Math.min(12, most - others - (most >= others + 4 ? 2 : 0))))
      const hasMore = (some.isCut || !!approve.cut) && isPage(approve.link)
      return (
        <Box flexDirection="column" {...frame(COLOR.you, others + 4)}>
          <Text><Text bold color={COLOR.groovy}>Groovy</Text><Text dimColor> needs your yes{approve.more > 0 ? `, and ${approve.more} more after this` : ''}</Text></Text>
          <Text bold wrap="wrap">{approve.what}</Text>
          {some.text !== '' && <Box paddingLeft={2}><Text wrap="wrap">{some.text}{hasMore ? '…' : ''}</Text></Box>}
          {busy === id ? <Text dimColor>Passing your answer on…</Text> : (
            <Box gap={2}>
              {choices.map((c, i) => <Button key={`choice-${i}`} hotkey={String(i + 1)} {...(i === 0 ? { variant: 'primary' as const } : {})} onPress={async () => { await reply($, job, c) }}>{c}</Button>)}
              {hasMore && (isTerminal ? <Button key="all" hotkey={String(choices.length + 1)} onPress={async () => { await page($, approve.link) }}>See all of it</Button> : <Link href={approve.link} label="See all of it ↗" />)}
              {isTerminal && <Text dimColor wrap="truncate-end">or type what to change</Text>}
            </Box>
          )}
        </Box>
      )
    }
    if (job?.ask && !isSignedOut) {
      const step = job.steps.find(s => s.id === job.ask!.step)
      const { choices, free, question, id } = job.ask
      const isLong = choices.reduce((n, c) => n + c.length + 8, 0) > Math.max(20, (e.props.bodyColumns ?? 80) - 24)
      const keys = choices.slice(0, 9).map((_, i) => i + 1)
      const press = keys.length > 1 ? `press ${keys.slice(0, -1).join(', ')} or ${keys[keys.length - 1]}` : 'press 1'
      return (
        <Box flexDirection="column" {...frame(COLOR.you, 3 + tall(question) + (isLong ? choices.length + 1 : 1))}>
          <Text><Text bold color={step ? COLOR[step.who] : COLOR.groovy}>{step ? step.worker : 'Groovy'}</Text><Text dimColor> is asking</Text></Text>
          <Text bold wrap="wrap">{question}</Text>
          {busy === id ? <Text dimColor>Passing your answer on…</Text> : (
            <Box flexDirection={isLong ? 'column' : 'row'} gap={isLong ? 0 : 2}>
              {choices.map((c, i) => <Button key={`choice-${i}`} {...(i < 9 ? { hotkey: String(i + 1) } : {})} {...(i === 0 ? { variant: 'primary' as const } : {})} onPress={async () => { await reply($, job, c) }}>{c}</Button>)}
              {(isTerminal || free) && <Text dimColor>{choices.length === 0 ? 'type your answer below' : [...(isTerminal ? [press] : []), ...(free ? ['or type your own'] : [])].join(', ')}</Text>}
            </Box>
          )}
        </Box>
      )
    }
    if (tip?.kind === 'signing_in') return <Text><Text bold color={COLOR.groovy}>Groovy </Text><Text dimColor>Finish signing in in your browser</Text></Text>
    if (tip?.kind === 'sign_in' || (job && state === 'sign_in')) return (
      <Box flexDirection="column" {...frame(COLOR.groovy, 6)}>
        <Text><Text bold color={COLOR.groovy}>Groovy </Text><Text>{tip?.text ?? (job ? 'needs you to sign in again. Your job is still going.' : 'is installed. Sign in to start using it.')}</Text></Text>
        <Box gap={2}>
          <Button key="sign-in" hotkey="1" variant="primary" onPress={async () => { await signIn($) }}>Sign in</Button>
          {!job && <Button key="hide" hotkey="2" onPress={async () => { await hide($, 'sign_in') }}>Not now</Button>}
        </Box>
      </Box>
    )
    if (job?.pause) {
      const { text, link, reason } = job.pause
      // The yes itself is only on Groovy's page. The job goes on by itself after it, so there is nothing to continue here.
      if (reason === 'approve_cloud') return (
        <Box flexDirection="column" {...frame(COLOR.you)}>
          <Text><Text bold color={COLOR.groovy}>Groovy Cloud</Text><Text dimColor> needs your yes</Text></Text>
          <Text bold wrap="wrap">{text}</Text>
          <Box gap={2}>
            {isPage(link) && open('open', 'See the price', link, async () => { await page($, link) })}
            <Button key="no" hotkey={isTerminal && isPage(link) ? '2' : '1'} onPress={async () => { await stop($, job) }}>Don’t run it</Button>
            {isTerminal && <Text dimColor>{isPage(link) ? 'press 1 or 2' : 'press 1'}</Text>}
          </Box>
        </Box>
      )
      if (goesOnByItself(job)) return (
        <Box flexDirection="column" {...frame(COLOR.you)}>
          <Text><Text bold color={COLOR.groovy}>Groovy</Text><Text dimColor> needs an account</Text></Text>
          <Text bold wrap="wrap">{text}</Text>
          {isPage(link) && <Box gap={2}>
            {open('open', 'Connect it', link, async () => { await page($, link) })}
            {isTerminal && <Text dimColor>press 1</Text>}
          </Box>}
        </Box>
      )
      return (
        <Box flexDirection="column" {...frame(COLOR.you)}>
          <Text><Text bold color={COLOR.groovy}>Groovy</Text><Text dimColor> is paused</Text></Text>
          <Text bold wrap="wrap">{text}</Text>
          {busy === 'continue' ? <Text dimColor>Checking…</Text> : <Box gap={2}>
            {isPage(link) && open('open', 'Open', link, async () => { await page($, link) })}
            <Button key="continue" hotkey={isTerminal && isPage(link) ? '2' : '1'} {...(isPage(link) ? {} : { variant: 'primary' as const })} onPress={async () => { await go($, job) }}>Continue</Button>
            {isTerminal && <Text dimColor>{isPage(link) ? 'press 1 or 2' : 'press 1'}</Text>}
          </Box>}
        </Box>
      )
    }
    if (job) {
      if (isShown) return next(e)
      const s = job.steps.find(isActive)
      return (
        <Box gap={2}>
          <Text wrap="truncate-end"><Text bold color={COLOR.groovy}>Groovy </Text>{state !== 'ok' ? <Text dimColor>is reconnecting. Your job goes on.</Text>
            : s && job.now.startsWith(`${s.worker}: `) ? <Text><Text color={COLOR[s.who]}>{s.worker}</Text><Text dimColor>  {job.now.slice(s.worker.length + 2)}</Text></Text> : <Text dimColor>{job.now}</Text>}</Text>
          <Button key="show" onPress={async () => { await show($) }}>Show</Button>
        </Box>
      )
    }
    if (tip?.kind === 'next') return (
      <Box flexDirection="column" {...frame(COLOR.groovy, 6)}>
        <Text wrap="wrap"><Text bold color={COLOR.groovy}>Groovy </Text><Text dimColor>one more thing: </Text><Text bold>{tip.text}</Text></Text>
        <Box gap={2}>
          {tip.link && open('open', 'Open', tip.link, async () => { await openNext($, tip.link!) })}
          <Button key="hide" hotkey={isTerminal && tip.link ? '2' : '1'} onPress={async () => { await hide($, 'next') }}>Not now</Button>
        </Box>
      </Box>
    )
    if (tip?.kind === 'test') return (
      <Box flexDirection="column" {...frame(COLOR.groovy, 6)}>
        <Text wrap="wrap"><Text bold color={COLOR.groovy}>Groovy </Text><Text bold>is ready. Try a one-minute test?</Text><Text dimColor> One worker writes a secret word, the others read it back.</Text></Text>
        <Box gap={2}>
          <Button key="test" hotkey="1" variant="primary" onPress={async () => { await startTest($) }}>Run the test</Button>
          <Button key="hide" hotkey="2" onPress={async () => { await hide($, 'test') }}>Not now</Button>
        </Box>
      </Box>
    )
    return next(e)
  })

  // ── What stays in the conversation ───────────────────────────────────────
  on('ui.render', { component: 'Placed' }, async ($, e, next) => {
    if (e.props.plugin !== 'groovy') return next(e)
    const { Box, Text, Markdown, Button, Link } = $.ui.resolve(e)
    const isAnswer = e.props.id.startsWith('answer-')
    const job = (await picture($)).rows[e.props.id.replace(/^(answer|job)-/, '')]
    if (!job) return <Text dimColor>● An earlier Groovy job</Text>
    if (isAnswer) return job.answer ? <Box gap={1} marginTop={1} paddingRight={3}><Text>●</Text><Markdown text={job.answer} /></Box> : <Text> </Text>
    const nameWide = Math.min(14, Math.max(7, ...job.steps.map(s => s.worker.length + 1)))
    const say = job.state === 'done' ? `finished in ${time(job.seconds)}` : job.state === 'failed' ? 'didn’t finish' : job.state === 'stopped' ? 'stopped'
      : job.steps.length === 0 ? 'is choosing who does what' : job.who ?? 'is on it'
    return (
      <Box flexDirection="column" marginTop={1}>
        <Box gap={2}>
          <Text wrap="truncate-end">
            <Text color={job.state === 'done' ? COLOR.good : job.state === 'failed' ? COLOR.bad : COLOR.groovy}>● </Text><Text bold color={COLOR.groovy}>Groovy</Text>
            <Text dimColor>  {say}</Text>
          </Text>
          {isPage(job.link) && (canPress(e) ? <Button key="groovy" dimColor onPress={async () => { await page($, job.link) }}>Open in Groovy ↗</Button> : e.surface === 'terminal' ? null : <Link href={job.link} label="Open in Groovy ↗" />)}
        </Box>
        {job.steps.map((s, i) => {
          const isLast = i === job.steps.length - 1
          const isQuiet = !isActive(s) && s.state !== 'done'
          const isBad = s.state === 'problem' && isOver(job), isStuck = !isBad && (s.state === 'problem' || job.ask?.step === s.id)
          const words = s.state === 'done' || isBad ? s.result ?? s.title : isQuiet ? s.title : isStuck ? 'Waiting for you' : s.lines[s.lines.length - 1]?.text ?? s.title
          return (
            <Box key={s.id} gap={1} paddingLeft={2}>
              <Text dimColor>{isLast ? '└─' : '├─'}</Text>
              <Box width={nameWide} flexShrink={0}><Text bold={!isQuiet} color={isQuiet ? undefined : COLOR[s.who]} dimColor={isQuiet} wrap="truncate-end">{s.worker}</Text></Box>
              <Text dimColor={isQuiet} color={isStuck && !isOver(job) ? COLOR.you : undefined} wrap="truncate-end">{words}</Text>
              {(s.state === 'done' || isBad) && <Text color={isBad ? COLOR.bad : s.issue ? COLOR.you : COLOR.good}>{isBad || s.issue ? '!' : '✓'}</Text>}
            </Box>
          )
        })}
      </Box>
    )
  })
}
