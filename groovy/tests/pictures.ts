import type { JobStep, JobView } from '../types'

const step = (id: string, who: JobStep['who'], title: string, more: Partial<JobStep> = {}): JobStep =>
  ({ id, who, worker: { claude: 'Claude', codex: 'Codex', grok: 'Grok', groovy: 'Groovy' }[who], title, state: 'next', seconds: 0, lines: [], ...more })

const look = step('look', 'grok', 'Find what annoys people')
const build = step('build', 'codex', 'Build the sign-in')
const check = step('check', 'claude', 'Test it in 3 browsers')
const lookDone = { ...look, state: 'done' as const, seconds: 26, result: 'People hate being signed out', note: { to: 'codex' as const, text: 'Keep phones signed in' } }
const lines = [{ text: 'Reading the login code' }, { text: 'app/login/page.tsx', add: 48, del: 6 }, { text: 'lib/auth.ts', add: 31, del: 0 }]

const cloud = (work: JobStep['state'], pull: JobStep['state']) => [step('work', 'codex', 'Add Google sign-in', { state: work, lines, ...(work === 'done' ? { result: 'Sign-in works' } : {}) }), step('pull', 'groovy', 'Open a draft pull request', { state: pull, ...(pull === 'problem' ? { result: 'It needs your look first' } : {}) })]

let n = 0
export const view = (more: Partial<JobView> = {}): JobView => ({
  id: 'job-1', version: `v${++n}`, kind: 'job', title: 'Add Google sign-in', state: 'working', seconds: 40, where: 'on this Mac',
  now: 'Codex: lib/auth.ts', writing: false, folder: '/work/app', model: 'claude-sonnet-5-6', steps: [lookDone, { ...build, state: 'working', seconds: 12, lines }, check],
  link: 'https://www.gogroovy.ai/orchestrator', ...more,
})

/** Every kind of picture Groovy can send. */
export const PICTURES: Record<string, JobView> = {
  starting: view({ state: 'starting', seconds: 0, steps: [], now: 'Choosing who does what' }),
  working: view({ writing: true, who: 'Codex builds, Claude tests' }),
  'many at once': view({ steps: [lookDone, { ...build, state: 'working', lines: Array.from({ length: 40 }, (_, i) => ({ text: `file-${i}.ts`, add: i, del: i })) }, { ...check, state: 'working' }, step('more', 'groovy', 'Put it together', { state: 'queued' })] }),
  asking: view({ state: 'asking', steps: [lookDone, { ...build, state: 'problem', lines }, check], ask: { id: 'q1', question: 'How long should phones stay signed in?', choices: ['30 days', 'Until they sign out'], step: 'build', free: true } }),
  'asking in words': view({ state: 'asking', ask: { id: 'q2', question: 'What should the button say?', choices: [], free: true } }),
  'asking for one of a few': view({ state: 'asking', ask: { id: 'q3', question: 'May Groovy work in this folder?', choices: ['Yes, this folder, for this job and the next ones', 'Only for this job, and ask me again next time', 'No'], free: false } }),
  paused: view({ state: 'paused', pause: { reason: 'credits', text: 'Your free credits are used up.', link: 'https://www.gogroovy.ai/connect/claude/pay' } }),
  'paused before it began': view({ state: 'paused', steps: [], pause: { reason: 'app_offline', text: 'The Groovy app isn’t running.' } }),
  'waiting for a yes to the price': view({ kind: 'cloud', state: 'paused', where: 'in Groovy Cloud', now: 'Waiting for your yes to the price', steps: cloud('next', 'next'), pause: { reason: 'approve_cloud', text: 'This runs in Groovy Cloud and can cost up to $1.00. Say yes on Groovy’s page and Codex begins.', link: 'https://www.gogroovy.ai/connect/claude/cloud?job=job-1' } }),
  'waiting for a yes to a message': view({ title: 'Tell the team we open at 7', state: 'asking', where: 'in Groovy', folder: '', now: 'Waiting for your yes', steps: [step('groovy', 'groovy', 'Works in your Groovy', { state: 'done', seconds: 4, lines: [{ text: 'Reading a channel' }, { text: 'Preparing a message for a channel' }] }), step('ok-1', 'groovy', 'Post in bakery-news', { state: 'queued', result: 'Waits for your yes' })],
    ask: { id: 'yes-1', question: 'Post in bakery-news?\nWe open at 7 on Monday.', choices: ['Yes, do it', 'No'], step: 'ok-1', free: false, approve: { what: 'Post in bakery-news', details: 'We open at 7 on Monday.', more: 0, link: 'https://www.gogroovy.ai/connect/claude/job?job=job-1' } } }),
  'waiting for a yes to a long email': view({ title: 'Answer the supplier', state: 'asking', where: 'in Groovy', folder: '', now: 'Waiting for your yes', steps: [step('groovy', 'groovy', 'Works in your Groovy', { state: 'done' }), step('ok-2', 'groovy', 'Send an email to Ben', { state: 'queued', result: 'Waits for your yes' })],
    ask: { id: 'yes-2', question: 'Send an email to Ben?\nTo: ben@example.com…\nAll of it: https://www.gogroovy.ai/connect/claude/job?job=job-1', choices: ['Yes, do it', 'No'], step: 'ok-2', free: false,
      approve: { what: 'Send an email to Ben', details: ['To: ben@example.com', 'Subject: The order', '', ...Array.from({ length: 60 }, (_, i) => `Line ${i + 1} ${'of a long email '.repeat(i % 9)}`)].join('\n'), cut: true, more: 2, link: 'https://www.gogroovy.ai/connect/claude/job?job=job-1' } } }),
  'waiting for an account': view({ title: 'Read my email', state: 'paused', where: 'in Groovy', folder: '', now: 'Waiting for you to connect an account', steps: [], pause: { reason: 'connect_account', text: 'Connect your Gmail, so Groovy can go on.', link: 'https://www.gogroovy.ai/connect/claude/job?job=job-1' } }),
  'in the cloud': view({ kind: 'cloud', where: 'in Groovy Cloud', now: 'Codex is working in Groovy Cloud', steps: cloud('working', 'next') }),
  'a draft pull request': view({ kind: 'cloud', state: 'done', where: 'in Groovy Cloud', steps: cloud('done', 'done'), answer: 'Google sign-in is ready.', facts: ['3 files changed', 'Draft pull request #12', 'Groovy Cloud used $0.21'], pull: { ready: true, text: 'See the draft pull request', link: 'https://example.com/pull/12' } }),
  'changes to look at': view({ kind: 'cloud', state: 'done', where: 'in Groovy Cloud', steps: cloud('done', 'problem'), answer: 'Ready to look at.', pull: { ready: false, text: 'Look at the changes', link: 'https://www.gogroovy.ai/connect/claude/cloud?job=job-1' } }),
  added: view({ steps: [lookDone, { ...build, state: 'done', seconds: 64, issue: true, result: 'Safari blocks the popup' }, step('fix', 'codex', 'Fix it', { added: true })] }),
  done: view({ state: 'done', seconds: 190, steps: [lookDone, { ...build, state: 'done', seconds: 64, result: 'Sign-in works' }, { ...check, state: 'done', seconds: 30 }], answer: '**Google sign-in is ready.**', facts: ['3 files changed', 'Groovy used $0.41'] }),
  failed: view({ state: 'failed', steps: [lookDone, { ...build, state: 'stopped' }, check], answer: 'Codex could not finish.' }),
  'done with a failed step': view({ state: 'done', steps: [lookDone, { ...build, state: 'done', seconds: 64, result: 'Sign-in works' }, { ...check, state: 'problem', seconds: 30, result: 'The computer stopped answering' }], answer: 'It is built, but nobody has tested it yet.' }),
  stopped: view({ state: 'stopped', steps: [{ ...look, state: 'stopped' }, build, check] }),
  'long names': view({ title: 'A very long title '.repeat(12), steps: [step('a', 'claude', 'A long title for a step '.repeat(8), { worker: 'Front-end helper two', state: 'working', lines: [{ text: 'a/very/long/path/'.repeat(12), add: 1234, del: 987 }] })] }),
}
