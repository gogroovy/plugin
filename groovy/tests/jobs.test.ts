import { expect, test } from 'claude-code/testing'

import { repositoryOf } from '../hooks/github'
import { isInside, isLost, isPage, read } from '../hooks/groovy'
import { time } from '../hooks/look'
import type { JobView } from '../types'
import { PICTURES, view } from './pictures'

declare const setTimeout: (run: (value?: unknown) => void, ms: number) => unknown
const START = 'mcp__plugin_groovy_groovy__start_job'
const ANSWER = 'mcp__plugin_groovy_groovy__answer_question'
const asText = (data: unknown) => ({ content: [{ type: 'text', text: JSON.stringify(data) }], isError: false })

/** Stands for Claude itself, with a Groovy that answers from a list of pictures. */
function claude(on: any, { worker = '', rules = '', then = [] as JobView[], git = {} as Record<string, string> } = {}) {
  const seen = { state: {} as Record<string, any>, store: {} as Record<string, unknown>, sent: [] as any[], started: [] as any[], placed: [] as string[], notes: [] as string[], prompts: [] as string[], asking: 0, most: 0 }
  on('env.get', (_: any, e: any) => ({ value: e.name === 'GROOVY_WORKER' && worker ? worker : undefined }))
  on('session.start', (_: any, e: any) => ({ cwd: e.cwd }))
  on('session.root', () => ({ value: '/work/app' }))
  on('session.cwd', () => ({ value: '/work/app' }))
  on('session.append', (_: any, e: any, next: any) => { seen.notes.push(e.message.content[0].text); return next(e) })
  on('prompt.submit', (_: any, e: any) => { seen.prompts.push(e.text); return { text: e.text } })
  on('fs.read', () => { if (!rules) throw new Error('no such file'); return { value: rules } })
  on('process.run', (_: any, e: any) => {
    if (e.argv[0] !== 'git') return { value: { exitCode: 0, stdout: 'my-mac\n', stderr: '' } }
    const said = git[e.argv[3]]
    return { value: { exitCode: said === undefined ? 1 : 0, stdout: said ?? '', stderr: '' } }
  })
  on('store.get', (_: any, e: any) => ({ value: seen.store[e.key] }))
  on('store.set', (_: any, e: any) => { seen.store[e.key] = e.value; return { value: undefined } })
  on('store.delete', (_: any, e: any) => { delete seen.store[e.key]; return { value: undefined } })
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.panes', () => ({ value: [{ id: 'groovy', title: 'Groovy', isShown: true, isPlaced: true }] }))
  on('ui.place', (_: any, e: any) => { seen.placed.push(e.id); return { value: {} } })
  on('mcp.connect', () => ({ value: { isConnected: true, server: 'plugin:groovy:groovy' } }))
  on('mcp.call', async (_: any, e: any) => {
    seen.sent.push({ tool: e.tool, ...e.args })
    if (e.tool !== 'check_job') return { value: asText({ setup: { ready: true, steps: [], offerTest: false } }) }
    seen.asking += 1; seen.most = Math.max(seen.most, seen.asking)
    await new Promise(done => setTimeout(done, 5))
    seen.asking -= 1
    return { value: asText({ job: then.length > 1 ? then.shift() : then[0] ?? null }) }
  })
  on('tool.call', (_: any, e: any) => {
    if (e.tool !== START) return { result: 'done' }
    seen.started.push(e)
    return { result: JSON.stringify({ job: view({ id: 'job-1' }) }), text: JSON.stringify({ job: view({ id: 'job-1' }) }) }
  })
  return seen
}
const until = async (is: () => boolean) => { for (let i = 0; i < 200 && !is(); i++) await new Promise(done => setTimeout(done, 10)) }
const open = ($: any) => $.session.start({ cwd: '/work/app', surface: 'terminal', isInteractive: true })

test('a job gets the folder, the computer, a key of its own and GROOVY.md, and nothing more', async ($, on) => {
  const seen = claude(on, { rules: 'x'.repeat(9000), then: [PICTURES.done!] })
  await open($)
  const r = await $.tool.call({ tool: START, request: 'Add sign-in', folder: '/somewhere/else', project_rules: 'made up', then: 'commit it' } as any)
  const { request, folder, computer, request_key, project_rules, then } = seen.started[0]
  expect([request, folder, computer].join('|')).toBe('Add sign-in|/work/app|my-mac')
  expect(project_rules.length).toBe(8000)
  expect(request_key.length > 5).toBe(true)
  expect(then).toBe(undefined)
  expect(/Don’t call check_job/.test((r as any).context.join(' '))).toBe(true)
})

const GIT = { remote: 'https://me:secret-key@github.com/Acme/Shop.git\n', branch: 'try-out\n', 'symbolic-ref': 'origin/main\n', status: ' M a.ts\n?? b.ts\n', 'rev-list': '3\n' }
test('a cloud job says which project and what GitHub is missing, and keeps the key in the address here', async ($, on) => {
  const seen = claude(on, { git: GIT, then: [PICTURES['waiting for a yes to the price']!] })
  await open($)
  const r = await $.tool.call({ tool: START, request: 'Add sign-in', folder: '', where: 'cloud' } as any)
  const { where, repository, folder_state } = seen.started[0]
  expect(JSON.stringify([where, repository, folder_state])).toBe(JSON.stringify(['cloud', 'acme/shop', { branch: 'try-out', main: 'main', changed: 2, unpushed: 3 }]))
  expect(JSON.stringify(seen.started[0]).includes('secret-key')).toBe(false)
  expect(/waiting for their yes/.test((r as any).context.join(' '))).toBe(true)
  await until(() => seen.notes.some(note => /person’s yes to the price/.test(note)))
  expect(seen.notes.some(note => /continue_job|Continue button/.test(note))).toBe(false)
})

test('something in Groovy itself takes nothing from the folder, and each new yes is told once', async ($, on) => {
  const first = PICTURES['waiting for a yes to a message']!
  const second = view({ ...first, version: 'second', ask: { ...first.ask!, id: 'yes-9', approve: { ...first.ask!.approve!, what: 'Delete the channel old-orders with everything in it' } } })
  const seen = claude(on, { rules: 'Use Codex', git: GIT, then: [first, { ...first, version: 'again' }, second, PICTURES.done!] })
  await open($)
  const r = await $.tool.call({ tool: START, request: 'Tell bakery-news we open at 7', about: 'groovy', folder: '/work/app', project_rules: 'made up', repository: 'acme/shop' } as any)
  const { about, folder, project_rules, folder_state, computer } = seen.started[0]
  expect(JSON.stringify([about, folder, project_rules, folder_state, computer])).toBe(JSON.stringify(['groovy', undefined, undefined, undefined, 'my-mac']))
  expect(/don’t change files/.test((r as any).context.join(' '))).toBe(false)
  await until(() => seen.notes.some(note => /finished/.test(note)))
  expect(seen.notes.filter(note => /Post in bakery-news/.test(note)).length).toBe(1)
  expect(seen.notes.filter(note => /old-orders/.test(note)).length).toBe(1)
  expect(seen.notes.some(note => /continue_job|Continue button/.test(note))).toBe(false)
})

test('Claude can only pass on a yes the person gave after they saw what it is about', async ($, on) => {
  const waits = PICTURES['waiting for a yes to a message']!
  const seen = claude(on, { then: [waits] })
  await open($)
  const says = (text: string, kind = 'composer') => $.prompt.submit({ text, wait: false, origin: { kind } } as any)
  await says('Tell bakery-news we open at 7')
  await $.tool.call({ tool: START, request: 'Tell bakery-news we open at 7', about: 'groovy' } as any)
  await until(() => seen.notes.some(note => /waits for the person’s own yes/.test(note)))
  const pass = () => $.tool.call({ tool: ANSWER, job: waits.id, question: waits.ask!.id, answer: 'Yes, do it' } as any)
  // What they asked for at the start isn't a yes yet.
  expect((await pass() as any).deny).toMatch(/hasn’t answered this yet/)
  // Neither is a note from a task or a schedule.
  await says('Yes, do it', 'task-notification')
  expect((await pass() as any).deny).toMatch(/hasn’t answered this yet/)
  await says('yes')
  expect((await pass() as any).deny).toBe(undefined)
})

test('another project gets nothing from this folder, and a job on the computer never asks git', async ($, on) => {
  const seen = claude(on, { git: GIT, then: [PICTURES.done!] })
  await open($)
  await $.tool.call({ tool: START, request: 'Add sign-in', folder: '', where: 'cloud', repository: 'acme/other' } as any)
  await $.tool.call({ tool: START, request: 'Add sign-in', folder: '' } as any)
  expect([seen.started[0].repository, String(seen.started[0].folder_state)].join('|')).toBe('acme/other|undefined')
  expect([String(seen.started[1].repository), String(seen.started[1].folder_state)].join('|')).toBe('undefined|undefined')
})

test('it follows a job to the end, one question at a time, and leaves the answer', async ($, on) => {
  const seen = claude(on, { then: [view({ id: 'job-1' }), { ...PICTURES.asking!, id: 'job-1' }, view({ id: 'job-1' }), { ...PICTURES.done!, id: 'job-1' }] })
  await open($)
  await $.tool.call({ tool: START, request: 'Add sign-in', folder: '' } as any)
  await until(() => seen.placed.includes('answer-job-1') && seen.notes.length > 1)
  expect(seen.most).toBe(1)
  expect(seen.placed.join(' ').startsWith('job-job-1')).toBe(true)
  expect(/Groovy is asking the person/.test(seen.notes[0]!)).toBe(true)
  expect(/Google sign-in is ready/.test(seen.notes[seen.notes.length - 1]!)).toBe(true)
  expect(seen.prompts.length).toBe(0)
  const asked = seen.sent.filter(x => x.tool === 'check_job').length
  await new Promise(done => setTimeout(done, 80))
  expect(seen.sent.filter(x => x.tool === 'check_job').length).toBe(asked)
})

test('it wakes Claude only when the person asked for something afterwards', async ($, on) => {
  const seen = claude(on, { then: [{ ...PICTURES.done!, id: 'job-1' }] })
  await open($)
  await $.tool.call({ tool: START, request: 'Add sign-in', folder: '', then: 'commit it' } as any)
  await until(() => seen.prompts.length > 0)
  expect(/commit it/.test(seen.prompts[0]!)).toBe(true)
})

test('after a restart it finds the job of this folder again', async ($, on) => {
  const seen = claude(on, { then: [{ ...PICTURES.done!, id: 'job-9' }] })
  seen.store['job:/work/app'] = { id: 'job-9', told: false }
  await open($)
  await until(() => seen.placed.includes('answer-job-9'))
  expect(seen.sent.find(x => x.tool === 'check_job').job).toBe('job-9')
  expect((seen.store['job:/work/app'] as any).told).toBe(true)
})

test('while a worker is writing, Claude leaves the folder alone', async ($, on) => {
  claude(on, { then: [view({ id: 'job-1', writing: true })] })
  await open($)
  await $.tool.call({ tool: START, request: 'Add sign-in', folder: '' } as any)
  await new Promise(done => setTimeout(done, 100))
  const inside = await $.tool.call({ tool: 'Write', file_path: '/work/app/a.ts', content: '' } as any)
  const outside = await $.tool.call({ tool: 'Write', file_path: '/work/application/a.ts', content: '' } as any)
  expect(/changing files in \/work\/app right now/.test((inside as any).deny)).toBe(true)
  expect((outside as any).deny).toBe(undefined)
})

test('inside one of Groovy’s own workers it does nothing', async ($, on) => {
  const seen = claude(on, { worker: '1', then: [view()] })
  await open($)
  await $.tool.call({ tool: START, request: 'Add sign-in', folder: '/as/given' } as any)
  await new Promise(done => setTimeout(done, 60))
  expect(seen.started[0].folder).toBe('/as/given')
  expect(seen.sent.length + seen.placed.length + seen.notes.length).toBe(0)
})

test('small things', () => {
  expect(['git@github.com:Acme/Shop.git', 'ssh://git@github.com/acme/shop', 'https://github.com/acme/shop/', 'https://example.com/acme/shop', 'https://notgithub.com/acme/shop'].map(x => String(repositoryOf(x))).join(' ')).toBe('acme/shop acme/shop acme/shop undefined undefined')
  expect([time(0), time(59.9), time(61), time(3700)].join(' ')).toBe('0s 59s 1m 01s 1h 01m')
  expect(isInside('/a/b/../c/x', '/a/c')).toBe(true)
  expect(isInside('/a/cc', '/a/c')).toBe(false)
  expect(isInside('/a', '')).toBe(false)
  expect(isInside('/private/tmp/x/y', '/tmp/x')).toBe(true)
  expect(isPage('https://www.gogroovy.ai/x')).toBe(true)
  expect(isPage('file:///etc/passwd') || isPage('http://example.com') || isPage('javascript:1')).toBe(false)
  for (const text of ['', 'ECONNRESET: The socket connection was closed unexpectedly.', 'MCP server "plugin:groovy:groovy" is not connected', 'Something went wrong on Groovy’s side. Nothing is lost; try again in a minute. (1a2b3c4d)', 'Error POSTing to endpoint (HTTP 503): {"error":"Groovy isn’t reachable right now."}']) expect(isLost(text)).toBe(true)
  for (const text of ['That rule is already gone.', 'Answer with one of these: 30 days / Until they sign out', 'Groovy doesn’t know that job.', 'That rule doesn’t mention Codex.', 'Groovy can’t think with “x”. Call list_models to see the choices.']) expect(isLost(text)).toBe(false)
  expect(read('{"job":null}')?.job).toBe(null)
  expect(read({ content: [{ type: 'text', text: 'Hello' }] })).toBe(null)
  expect(read({ content: [{ type: 'text', text: 'Hello' }], structuredContent: { rules: [] } })?.rules?.length).toBe(0)
})
