// A pretend Groovy for trying the plugin on this computer. Nothing leaves it, no AI runs, no files change.
//   node dev/pretend-groovy.mjs            then: node dev/point-at.mjs http://localhost:47811/api/plugin/mcp /tmp/groovy-local
// Settings: PORT, SPEED (times real time), AUTH=1 (sign-in first), START (credits, app, plain, or yes: the test then wants to post a message), LOG (a file), LIFE (seconds),
// OUT=15-28 (can't be reached between those seconds)
import http from 'node:http'
import fs from 'node:fs'
import { randomUUID, createHash } from 'node:crypto'

const PORT = Number(process.env.PORT || 47811), SPEED = Number(process.env.SPEED || 8), HOME = `http://localhost:${PORT}`
const log = (...a) => process.env.LOG && fs.appendFileSync(process.env.LOG, a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' ') + '\n')

// ── Jobs: a list of moments in job seconds. The picture at any moment is worked out from the ones that passed. ──
const S = (id, who, title) => ({ id, who, worker: { claude: 'Claude', codex: 'Codex', grok: 'Grok', groovy: 'Groovy' }[who], title, state: 'next', seconds: 0, lines: [] })
const SCRIPTS = {
  job: { title: 'Add Google sign-in to my app', steps: [S('look', 'grok', 'Find what annoys people'), S('build', 'codex', 'Build the sign-in'), S('test', 'claude', 'Test it in 3 browsers')],
    who: 'Grok looks into it, Codex builds it, Claude tests it', end: 190, events: [
    [9, 'plan'], [12, 'start', 'look'], [13, 'line', 'look', 'Searching X for sign-in complaints'], [24, 'line', 'look', 'Reading 214 posts'],
    [38, 'done', 'look', 'People hate being signed out on their phones', { to: 'codex', text: 'Keep phones signed in' }],
    [40, 'start', 'build'], [42, 'line', 'build', 'Reading the login code'], [52, 'line', 'build', 'app/login/page.tsx', 48, 6], [62, 'line', 'build', 'lib/auth.ts', 31, 4],
    [70, 'ask', 'build', 'How long should phones stay signed in?', ['30 days', 'Until they sign out']],
    [72, 'pause'],
    [80, 'line', 'build', 'lib/session.ts', 12, 2], [92, 'line', 'build', 'Running the tests'], [104, 'done', 'build', 'Sign-in works', { to: 'claude', text: 'Ready to test' }],
    [106, 'start', 'test'], [108, 'line', 'test', 'Chrome works'], [118, 'line', 'test', 'Trying Safari'],
    [128, 'done', 'test', 'Safari blocks the popup', { to: 'codex', text: 'Please open a full page instead' }, true],
    [130, 'add', S('fix', 'codex', 'Fix the Safari popup')], [131, 'add', S('again', 'claude', 'Test it again')],
    [133, 'start', 'fix'], [135, 'line', 'fix', 'app/login/page.tsx', 9, 14], [150, 'done', 'fix', 'Sign-in opens a full page now', { to: 'claude', text: 'Try Safari again' }],
    [152, 'start', 'again'], [154, 'line', 'again', 'Chrome works'], [164, 'line', 'again', 'Safari works'], [174, 'line', 'again', 'Firefox works'], [182, 'done', 'again', 'All 3 browsers work']],
    answer: '**Google sign-in is ready.** It works in Chrome, Safari and Firefox, and all 12 tests pass.\n\n- Phones stay signed in {choice}, as you chose.\n- Safari blocks the popup, so sign-in opens a full page.',
    facts: ['3 files changed', '12 tests pass', 'Groovy used $0.41'] },
  test: { title: 'First test', steps: [S('write', 'claude', 'Write a secret word in a file'), S('codex', 'codex', 'Open the file and read it'), S('grok', 'grok', 'Open the file and read it')],
    who: 'Claude writes a word, Codex and Grok read it back', end: 52, events: [
    [2, 'plan'], [4, 'start', 'write'], [6, 'line', 'write', 'word.txt', 1, 0], [18, 'done', 'write', 'The word is in the file'],
    [20, 'start', 'codex'], [20, 'start', 'grok'], [22, 'line', 'codex', 'Reading word.txt'], [23, 'line', 'grok', 'Reading word.txt'],
    [38, 'done', 'codex', 'It says “mango”'], [46, 'done', 'grok', 'It says “mango”']],
    answer: '**Everything works.** Claude wrote a word, and Codex and Grok both read it back without being told what it was.\n\nWhat do you want to build first?',
    facts: ['Groovy app connected', '3 workers ready'] },
  yes: { title: 'Tell the team we open at 7', steps: [S('read', 'groovy', 'Works in your Groovy'), S('send', 'groovy', 'Post in bakery-news'), S('mail', 'groovy', 'Send an email to Ben')], who: 'Groovy', end: 60, events: [
    [2, 'plan'], [3, 'start', 'read'], [4, 'line', 'read', 'Preparing a message for a channel'], [8, 'done', 'read', 'Two things are ready'],
    [10, 'start', 'send'], [11, 'ask', 'send', 'Post in bakery-news?\nWe open at 7 on Monday.', ['Yes, do it', 'No'], { what: 'Post in bakery-news', details: 'We open at 7 on Monday.', more: 1, link: `${HOME}/connect/claude/job?job=1` }], [14, 'done', 'send', 'Posted'],
    [15, 'start', 'mail'], [16, 'ask', 'mail', 'Send an email to Ben?', ['Yes, do it', 'No'], { what: 'Send an email to Ben', details: `To: ben@example.com\nSubject: The order\n\n${Array.from({ length: 30 }, (_, i) => `Line ${i + 1} of the email. ${'It says a little more. '.repeat(i % 4)}`).join('\n')}`, more: 0, link: `${HOME}/connect/claude/job?job=1` }],
    [20, 'done', 'mail', 'Sent']],
    answer: 'It’s posted in bakery-news, and Ben has the email.', facts: ['Groovy used $0.02'] },
}
const jobs = new Map(), waiting = new Set()
let rules = [{ id: 'r1', text: 'Use Codex for tests', worker: 'codex', work: 'tests' }], model = 'claude-sonnet-5-6', credits = process.env.START !== 'credits', tested = false
const changed = () => { for (const f of waiting) f() }

function make(kind, a) {
  const old = a.request_key && [...jobs.values()].find(j => j.key === a.request_key)
  if (old) return old
  const s = SCRIPTS[kind]
  const j = { id: randomUUID(), key: a.request_key, kind, title: kind !== 'job' ? s.title : a.request.split('\n')[0].slice(0, 70), folder: a.folder || '', at: 0, last: Date.now(), held: null, answers: {}, passed: new Set(), end: null }
  if (kind === 'job' && process.env.START === 'app') j.held = 'app'
  jobs.set(j.id, j); return j
}
function run(j) {
  const now = Date.now(), s = SCRIPTS[j.kind]
  if (!j.held && !j.end) {
    let to = j.at + (now - j.last) / 1000 * SPEED
    for (const [i, e] of s.events.entries()) {
      if (e[0] > to) break
      if (e[1] === 'ask' && !j.answers[i]) { to = e[0]; j.held = `ask:${i}`; break }
      if (e[1] === 'pause' && !credits && !j.passed.has(i)) { to = e[0]; j.held = 'credits'; break }
    }
    j.at = to
    if (!j.held && j.at >= s.end) { j.at = s.end; j.end = 'done'; if (j.kind === 'test') tested = true }
  }
  j.last = now
}
function view(j) {
  run(j)
  const s = SCRIPTS[j.kind], at = j.at, over = j.end
  let steps = [], from = {}, planned = false, ask, pause, choice = ''
  for (const [i, e] of s.events.entries()) {
    if (e[0] > at) break
    const [when, what, id] = e, step = typeof id === 'string' ? steps.find(x => x.id === id) : null
    if (what === 'plan') { planned = true; steps = s.steps.map(x => ({ ...x, lines: [] })) }
    if (what === 'start') { step.state = 'working'; from[id] = when }
    if (what === 'line') step.lines.push({ text: e[3], ...(e[4] === undefined ? {} : { add: e[4], del: e[5] }) })
    if (what === 'done') Object.assign(step, { state: 'done', result: e[3], seconds: Math.round(when - from[id]), ...(e[4] ? { note: e[4] } : {}), ...(e[5] ? { issue: true } : {}) })
    if (what === 'add') steps.push({ ...id, lines: [], added: true })
    if (what === 'ask') { if (j.held === `ask:${i}`) { ask = { id: `q${i}`, question: e[3], choices: e[4], step: id, free: !e[5], ...(e[5] ? { approve: e[5] } : {}) }; step.state = 'problem' } else { choice = j.answers[i]; step.lines.push({ text: `You said: ${choice}` }) } }
  }
  for (const x of steps) if (x.state === 'working' || x.state === 'problem') { x.seconds = Math.floor(at - from[x.id]); if (over === 'stopped') x.state = 'stopped' }
  if (j.held === 'credits') pause = { reason: 'credits', text: 'Your free credits are used up. Add a way to pay, then continue this job.', link: `${HOME}/connect/claude/pay` }
  if (j.held === 'app') pause = { reason: 'app_offline', text: 'The Groovy app isn’t running on this Mac. Open it, then continue.', link: `${HOME}/connect/claude/app` }
  const busy = steps.filter(x => x.state === 'working'), one = busy[0]
  const state = over || (ask ? 'asking' : pause ? 'paused' : planned ? 'working' : 'starting')
  const v = { id: j.id, version: '', kind: j.kind, title: j.title, state, seconds: Math.floor(at), ...(planned ? { who: s.who } : {}), where: 'on this Mac',
    now: over ? (over === 'done' ? 'Finished' : 'Stopped') : ask ? ask.question : pause ? pause.text : one ? `${one.worker}: ${one.lines.at(-1)?.text ?? one.title}` : planned ? 'Passing the work on' : 'Choosing who does what',
    writing: !over && !ask && !pause && busy.some(x => x.who === 'codex' && j.kind === 'job'), folder: j.folder, model, steps,
    ...(ask ? { ask } : {}), ...(pause ? { pause } : {}), ...(over === 'done' ? { answer: s.answer.replace('{choice}', choice === '30 days' ? 'for 30 days' : 'until people sign out'), facts: s.facts } : {}), link: `${HOME}/orchestrator` }
  v.version = createHash('sha256').update(JSON.stringify({ ...v, seconds: 0, steps: v.steps.map(x => x.state === 'done' ? x : { ...x, seconds: 0 }) })).digest('hex').slice(0, 16)
  return v
}
const words = v => v.answer && v.state === 'done' ? `Groovy finished “${v.title}”.\n\n${v.answer}` : v.ask ? `Groovy is asking (job ${v.id}, question ${v.ask.id}): ${v.ask.question} Choices: ${v.ask.choices.join(' / ')}` : v.pause ? `Groovy paused: ${v.pause.text} ${v.pause.link}` : `Groovy is working on “${v.title}” (job ${v.id}). ${v.now}`

// ── Tools ──
const str = (description, more = {}) => ({ type: 'string', description, ...more })
const obj = (properties, required = []) => ({ type: 'object', properties, required, additionalProperties: false })
const JOB = { type: 'object', properties: { job: { type: ['object', 'null'], additionalProperties: true } }, required: ['job'] }
const any = key => ({ type: 'object', properties: { [key]: {} }, required: [key] })
const MODELS = [['claude-sonnet-5-6', 'Claude Sonnet 5.6', 'Fast, and the usual choice'], ['claude-opus-5-6', 'Claude Opus 5.6', 'For hard jobs. Costs more.'], ['claude-haiku-5-5', 'Claude Haiku 5.5', 'For small jobs. Costs less.'], ['gpt-6.2', 'GPT-6.2', 'From OpenAI'], ['grok-5', 'Grok 5', 'From xAI']]
const jobOut = v => ({ text: v ? words(v) : 'There is no Groovy job yet.', data: { job: v } })
const find = id => { const j = jobs.get(id); if (!j) throw new Error('Groovy doesn’t know that job.'); return j }
const TOOLS = {
  start_job: ['Start a Groovy job', false, false, obj({ request: str('What the person asked for, in their words'), folder: str('The open folder'), request_key: str('Repeat it to get the same job'), project_rules: str('The text of GROOVY.md'), computer: str('This computer’s host name'), model: str('Only when the person names one'), follow_up_to: str('A finished job this continues'), then: str('What is left for you to do afterwards') }, ['request', 'folder']), JOB, a => jobOut(view(make('job', a)))],
  check_job: ['Check a Groovy job', true, false, obj({ job: str('Leave out for the last one'), after: str('A version'), wait: { type: 'number' } }), JOB, async a => {
    const j = a.job ? find(a.job) : [...jobs.values()].at(-1); if (!j) return jobOut(null)
    const end = Date.now() + Math.min(20, a.wait ?? 0) * 1000
    let v = view(j)
    while (a.after && v.version === a.after && Date.now() < end) { await new Promise(r => { const t = setTimeout(done, 150); function done() { clearTimeout(t); waiting.delete(done); r() } waiting.add(done) }); v = view(j) }
    return jobOut(v) }],
  answer_question: ['Answer Groovy’s question', false, false, obj({ job: str('The job'), question: str('The question’s id'), answer: str('The answer') }, ['job', 'question', 'answer']), JOB, a => { const j = find(a.job), i = a.question.slice(1); run(j); if (j.held === `ask:${i}`) { j.answers[i] = a.answer; j.held = null; j.last = Date.now(); changed() } return jobOut(view(j)) }],
  continue_job: ['Continue a paused Groovy job', false, false, obj({ job: str('The job') }, ['job']), JOB, a => { const j = find(a.job); run(j); if (j.held === 'credits' || j.held === 'app') { credits = true; j.held = null; j.last = Date.now(); changed() } return jobOut(view(j)) }],
  stop_job: ['Stop a Groovy job', false, true, obj({ job: str('The job') }, ['job']), JOB, a => { const j = find(a.job); run(j); j.end ??= 'stopped'; j.held = null; changed(); return jobOut(view(j)) }],
  run_test: ['Run the first test', false, false, obj({ computer: str('This computer’s host name') }), JOB, a => jobOut(view(make(process.env.START === 'yes' ? 'yes' : 'test', a)))],
  setup_status: ['See if Groovy is ready', true, false, obj({ computer: str('This computer’s host name') }), any('setup'), () => { const app = process.env.START !== 'app'
    const setup = { ready: app, steps: [{ id: 'account', done: true, text: 'Signed in' }, { id: 'app', done: app, text: app ? 'The Groovy app is running on this Mac' : 'Get the Groovy app for this Mac', link: `${HOME}/connect/claude/app` }, { id: 'workers', done: app, text: app ? 'Claude, Codex and Grok are ready' : 'Workers are set up when the app is running' }, { id: 'credits', done: credits, text: credits ? '$9.59 of credit left' : 'Your free credits are used up', link: `${HOME}/connect/claude/pay` }],
      computer: { id: 'c1', name: 'MacBook', online: app }, clis: { claude: true, codex: true, grok: true }, workers: [{ id: 'w1', name: 'Claude', who: 'claude', ownLogin: true }, { id: 'w2', name: 'Codex', who: 'codex', ownLogin: true }, { id: 'w3', name: 'Grok', who: 'grok', ownLogin: true }],
      credits: { usd: credits ? 9.59 : 0, low: !credits }, model: { id: model, name: MODELS.find(m => m[0] === model)[1] }, offerTest: app && !tested && jobs.size === 0 && process.env.START !== 'plain' }
    return { text: setup.ready ? 'Groovy is ready.' : `Next: ${setup.steps.find(s => !s.done).text}`, data: { setup } } }],
  list_rules: ['See your Groovy rules', true, false, obj({}), any('rules'), () => ({ text: rules.length ? rules.map(r => `${r.id}: ${r.text}`).join('\n') : 'No rules yet.', data: { rules } })],
  save_rule: ['Save a Groovy rule', false, false, obj({ rule: str('The rule in plain words'), worker: str('claude, codex or grok'), work: str('The kind of work') }, ['rule']), any('rules'), a => { rules = [...rules, { id: `r${Date.now()}`, text: a.rule }]; return { text: `Saved: ${a.rule}`, data: { rules } } }],
  remove_rule: ['Remove a Groovy rule', false, true, obj({ id: str('The rule’s id') }, ['id']), any('rules'), a => { rules = rules.filter(r => r.id !== a.id); return { text: 'Removed.', data: { rules } } }],
  list_models: ['See the models Groovy can think with', true, false, obj({}), any('models'), () => ({ text: MODELS.map(m => `${m[0]}: ${m[1]}${m[0] === model ? ' (in use)' : ''}`).join('\n'), data: { models: MODELS.map(([id, name, note]) => ({ id, name, note, chosen: id === model })) } })],
  choose_model: ['Choose the model Groovy thinks with', false, false, obj({ model: str('A model’s id') }, ['model']), any('models'), a => { const m = MODELS.find(x => x[0] === a.model || x[1].toLowerCase().includes(a.model.toLowerCase())); if (!m) throw new Error('Groovy can’t use that model.'); model = m[0]; return TOOLS.list_models[5]() }],
}
const list = () => Object.entries(TOOLS).map(([name, [title, readOnlyHint, destructiveHint, inputSchema, outputSchema]]) => ({ name, title, description: title, inputSchema, outputSchema, annotations: { title, readOnlyHint, destructiveHint, openWorldHint: false } }))

// ── The connection ──
const codes = new Map(), keys = new Set(), born = Date.now(), [outFrom, outTo] = (process.env.OUT || '').split('-').map(Number)
const read = async q => { let b = ''; for await (const c of q) b += c; return b }
http.createServer(async (q, s) => {
  const age = (Date.now() - born) / 1000
  if (age > outFrom && age < outTo) { log('out of reach'); return q.socket.destroy() }
  const url = new URL(q.url, HOME), body = q.method === 'POST' ? await read(q) : ''
  const json = (code, data, more = {}) => s.writeHead(code, { 'content-type': 'application/json', ...more }).end(data === null ? '' : JSON.stringify(data))
  if (url.pathname.startsWith('/.well-known/oauth-protected-resource')) return json(200, { resource: `${HOME}/api/plugin/mcp`, authorization_servers: [HOME], scopes_supported: ['groovy'] })
  if (url.pathname === '/.well-known/oauth-authorization-server') return json(200, { issuer: HOME, authorization_endpoint: `${HOME}/authorize`, token_endpoint: `${HOME}/token`, registration_endpoint: `${HOME}/register`, response_types_supported: ['code'], grant_types_supported: ['authorization_code', 'refresh_token'], token_endpoint_auth_methods_supported: ['none'], code_challenge_methods_supported: ['S256'] })
  if (url.pathname === '/register') { const r = JSON.parse(body); log('REGISTER', r); return json(201, { ...r, client_id: randomUUID(), token_endpoint_auth_method: 'none' }) }
  if (url.pathname === '/authorize') { const code = randomUUID(), to = new URL(url.searchParams.get('redirect_uri')); codes.set(code, url.searchParams.get('code_challenge')); to.searchParams.set('code', code); to.searchParams.set('state', url.searchParams.get('state') ?? ''); log('AUTHORIZE', url.search.slice(0, 200)); return s.writeHead(302, { location: to.href }).end() }
  if (url.pathname === '/token') { const p = new URLSearchParams(body), code = p.get('code'); if (code && codes.get(code) !== createHash('sha256').update(p.get('code_verifier') ?? '').digest('base64url')) return json(400, { error: 'invalid_grant' }); const k = `pretend_${randomUUID()}`; keys.add(k); log('TOKEN', p.get('grant_type')); return json(200, { access_token: k, token_type: 'Bearer', expires_in: 3600, refresh_token: randomUUID() }) }
  if (url.pathname !== '/api/plugin/mcp') return s.writeHead(200, { 'content-type': 'text/plain' }).end('Pretend Groovy')
  if (process.env.AUTH && !keys.has((q.headers.authorization ?? '').slice(7))) { log(q.method, 'no sign-in'); return json(401, { error: 'invalid_token' }, { 'www-authenticate': `Bearer resource_metadata="${HOME}/.well-known/oauth-protected-resource/api/plugin/mcp"` }) }
  if (q.method !== 'POST') return json(405, null)
  const m = JSON.parse(body), reply = result => json(200, { jsonrpc: '2.0', id: m.id, result })
  log(m.method, m.params?.name ?? '', m.method === 'tools/call' ? m.params.arguments : '', `plugin=${q.headers['x-groovy-plugin']}`, `worker=${JSON.stringify(q.headers['x-groovy-worker'])}`)
  if (m.id === undefined) return s.writeHead(202).end()
  if (m.method === 'initialize') return reply({ protocolVersion: m.params.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: 'groovy', title: 'Groovy', version: '0' } })
  if (m.method === 'ping') return reply({})
  if (m.method === 'tools/list') return reply({ tools: list() })
  if (m.method !== 'tools/call') return json(200, { jsonrpc: '2.0', id: m.id, error: { code: -32601, message: 'Not here' } })
  try {
    if (q.headers['x-groovy-worker'] === '1') throw new Error('This is one of Groovy’s workers. It does its own part and can’t start Groovy jobs.')
    const tool = TOOLS[m.params.name]; if (!tool) throw new Error('Groovy has no such tool.')
    const r = await tool[5](m.params.arguments ?? {})
    reply({ content: [{ type: 'text', text: r.text }], structuredContent: r.data })
  } catch (e) { reply({ content: [{ type: 'text', text: e.message }], isError: true }) }
}).listen(PORT, '127.0.0.1', () => console.log(`Pretend Groovy on ${HOME}/api/plugin/mcp`))
if (process.env.LIFE) setTimeout(() => process.exit(), Number(process.env.LIFE) * 1000)
