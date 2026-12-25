import type { EngineInterface, Register } from 'claude-code'

import { draw } from './draw'
import { call, isInside, read as readAnswer, TOOL } from './groovy'
import type { Reply } from './groovy'
import { begun, bring, closed, computer, guide, heard, isOver, lastJob, PANE, personSpoke, picture, put, readByClaude, show, startTest, stop, tooSoon, wake } from './live'
import { onGithub } from './github'
import { time } from './look'
import type { SetupStatus } from '../types'

const MAX_RULES = 8000 // characters of GROOVY.md that travel with a job
const HEARD = 60_000 // the last picture is trusted this long when it says a worker is writing

// One of Groovy's own workers may be a Claude with this plugin. There it does nothing at all, or jobs would start jobs.
let worker: boolean | undefined
let isPersonHere = false
async function isWorker($: EngineInterface) { return (worker ??= !!(await $.env.get('GROOVY_WORKER').catch(() => undefined))) }
async function skip($: EngineInterface) { return !isPersonHere || (await isWorker($)) }
// Where the person's own messages come from. Notes from tasks, schedules, other sessions and plugins reach the conversation too.
const THEIRS = ['composer', 'bridge', 'sdk', 'slack-ping', 'unclassified']
const BESIDE = 110 // columns: from here on Claude Code puts a panel to the right of the conversation
/** Where the steps are, when they aren't on the right. */
const where = (at: { isFullscreen: boolean; columns: number } | undefined) => at?.isFullscreen && at.columns < BESIDE ? ' You see the steps above the prompt. Make this window wider and they move to the right.' : ''

// ── Answers to commands: a line for the person, which Claude doesn't read ──
const plain = (text: string, context?: string) => ({ text, isTextDisplayOnly: true as const, ...(context ? { context: [context] } : {}) })
async function sorry($: EngineInterface, r: Reply & { ok: false }) {
  if (r.why === 'sign_in') await guide($, true)
  return plain(r.why === 'sign_in' ? 'Sign in to Groovy first. Press Sign in above the prompt.' : r.text)
}
async function choose($: EngineInterface, model: string) {
  const r = await call($, 'choose_model', { model })
  if (!r.ok) return sorry($, r)
  return plain(`Groovy now thinks with ${r.data.models?.find(m => m.chosen)?.name ?? model}. It starts with your next job.`)
}
async function save($: EngineInterface, rule: string) {
  const r = await call($, 'save_rule', { rule })
  return r.ok ? plain(`Groovy will remember: ${rule}`) : sorry($, r)
}
const lines = (s: SetupStatus) => [
  ...s.steps.map(x => `${x.done ? '✓' : '○'} ${x.text}`),
  ...(s.workers.length ? [`Workers: ${s.workers.map(w => w.name).join(', ')}`] : []),
  `Groovy thinks with ${s.model.name}. Change it with /groovy:model.`,
].join('\n')

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const started = await next(e)
    if (await isWorker($)) return started
    isPersonHere = e.isInteractive
    await wake($, isPersonHere)
    return started
  })

  // ── Jobs Claude starts ───────────────────────────────────────────────────
  on('tool.call', { tool: `${TOOL}start_job` }, async ($, e, next) => {
    if (await isWorker($)) return next(e)
    const { project_rules: _rules, then, ...asked } = e as typeof e & { project_rules?: unknown; then?: unknown }
    const isCloud = (asked as { where?: unknown }).where === 'cloud'
    // Something in Groovy itself, such as a channel or a schedule. It needs no files, so the folder stays out of it.
    const isInGroovy = !isCloud && (asked as { about?: unknown }).about === 'groovy'
    const folder = await $.session.root()
    // Only this file travels with the request. Nothing else from the project or the conversation does.
    const rules = isInGroovy ? '' : await $.fs.read(`${folder.replace(/[/\\]$/, '')}/GROOVY.md`).then(t => String(t).trim().slice(0, MAX_RULES), () => '')
    const name = await computer($)
    const cloud = isCloud ? await onGithub($, folder, (asked as { repository?: unknown }).repository) : {}
    const { folder: _folder, ...inGroovy } = asked as typeof asked & { folder?: unknown }
    const result = await next({ ...(isInGroovy ? inGroovy : { ...asked, ...cloud, folder }), request_key: e.tool_use_id, ...(name ? { computer: name } : {}), ...(rules ? { project_rules: rules } : {}) } as typeof e)
    if (!isPersonHere || result.deny !== undefined) return result
    const job = result.isError ? null : readAnswer(result.text ?? result.result)?.job
    if (result.isError || !job) { void guide($).catch(() => {}); return result }
    await begun($, job, typeof then === 'string' && then.trim() ? then.trim().slice(0, 2000) : undefined)
    if (isCloud) return { ...result, context: [...(result.context ?? []), 'Nothing runs yet: this costs money, so the person has to say yes to its price on Groovy’s page. They see that above the prompt. '
      + 'Say in one short sentence that Groovy Cloud is waiting for their yes, then stop. Don’t call check_job or continue_job, and don’t say yes for them. The answer and the draft pull request come into this conversation by themselves.'] }
    return { ...result, context: [...(result.context ?? []), 'Groovy is on it, and the person sees every step and question live beside this conversation. '
      + `Say in one short sentence that Groovy has it, then stop. Don’t call check_job${isInGroovy ? ' and don’t do the work yourself' : ', don’t do the work yourself and don’t change files in this folder meanwhile'}. The answer comes into this conversation by itself.`] }
  })

  // Only the person's own yes sends, publishes or deletes something. Claude can't be faster than they are.
  on('prompt.submit', async ($, e, next) => {
    if (!e.isMeta && (!e.origin || THEIRS.includes(e.origin.kind))) personSpoke()
    return next(e)
  })
  on('tool.call', { tool: 'AskUserQuestion' }, async ($, e, next) => {
    const result = await next(e)
    if (result.deny === undefined && !result.isError) personSpoke()
    return result
  })
  on('tool.call', { tool: `${TOOL}check_job` }, async ($, e, next) => {
    const result = await next(e)
    if (next.origin.plugin !== 'groovy' && !result.isError) readByClaude(readAnswer(result.text ?? result.result)?.job)
    return result
  })
  on('tool.call', { tool: `${TOOL}answer_question` }, async ($, e, next) => {
    // The button above the prompt is the person themselves.
    if (next.origin.plugin === 'groovy' || !isPersonHere) return next(e)
    const wait = await tooSoon($, String((e as { question?: unknown }).question ?? ''))
    return wait ? { deny: wait } : next(e)
  })

  on('tool.call', { tool: [`${TOOL}answer_question`, `${TOOL}continue_job`, `${TOOL}stop_job`, `${TOOL}run_test`] }, async ($, e, next) => {
    const result = await next(e)
    // The plugin's own calls come through here too; it reads those itself.
    if (next.origin.plugin === 'groovy' || !isPersonHere || result.deny || result.isError || (await isWorker($))) return result
    const job = readAnswer(result.text ?? result.result)?.job
    if (!job) return result
    readByClaude(job)
    if (e.tool === `${TOOL}run_test`) await begun($, job)
    else heard($, job)
    return result
  })

  // ── Two pairs of hands in one folder ─────────────────────────────────────
  on('tool.call', { tool: ['Edit', 'Write', 'NotebookEdit'] }, async ($, e, next) => {
    const now = (await picture($)).seen
    if (!now?.job.writing || isOver(now.job) || Date.now() - now.at > HEARD) return next(e)
    const asked = e as { file_path?: unknown; notebook_path?: unknown }
    const path = String(asked.file_path ?? asked.notebook_path ?? '')
    const full = /^([/\\]|[a-zA-Z]:)/.test(path) ? path : `${await $.session.cwd()}/${path}`
    if (!isInside(full, now.job.folder)) return next(e)
    return { deny: `Groovy’s workers are changing files in ${now.job.folder} right now. Wait for the job to finish, or ask the person to stop it with /groovy:stop.` }
  })

  // ── Commands ─────────────────────────────────────────────────────────────
  on('command.run', { command: 'groovy:show' }, async ($, e, next) => {
    if (await skip($)) return next(e)
    const r = await lastJob($)
    if (!r.ok) {
      if ((await picture($)).seen) { await show($); return plain('This is the last picture Groovy sent. It can’t be reached right now.') }
      return sorry($, r)
    }
    const job = r.data.job
    if (!job) return plain('There is no job yet. Say what you want and add “use Groovy”.')
    await put($, job)
    await show($)
    if (isOver(job)) { await bring($, job); return plain(`Here is the last job, “${job.title}”.`) }
    return plain(`Groovy is still on “${job.title}”, ${time(job.seconds)} so far.${where(e.presentation)}`)
  })

  on('command.run', { command: 'groovy:test' }, async ($, e, next) => {
    if (await skip($)) return next(e)
    const r = await startTest($)
    if (!r.ok) return sorry($, r)
    return plain(`Groovy is running a first test. One worker writes a secret word and the others read it back.${where(e.presentation)}`, 'The person started Groovy’s first test. They see it live. There is nothing for you to do.')
  })

  on('command.run', { command: 'groovy:stop' }, async ($, e, next) => {
    if (await skip($)) return next(e)
    const r = await lastJob($)
    if (!r.ok) return sorry($, r)
    const job = r.data.job
    if (!job || isOver(job)) return plain('Groovy has nothing running.')
    const sure = await $.ui.ask(`Stop “${job.title}”?`, { header: 'Groovy', options: ['Yes, stop it', 'Keep going'] }).catch(() => '')
    if (sure !== 'Yes, stop it') return plain('Groovy keeps going.')
    const done = await stop($, job)
    return done.ok ? plain('Stopped. What the workers already changed stays in your folder.') : sorry($, done)
  })

  on('command.run', { command: 'groovy:model' }, async ($, e, next) => {
    if (await skip($)) return next(e)
    if (e.args.trim()) return choose($, e.args.trim())
    const r = await call($, 'list_models', {})
    if (!r.ok) return sorry($, r)
    const models = [...(r.data.models ?? [])].sort((a, b) => Number(b.chosen) - Number(a.chosen))
    const label = (m: (typeof models)[number]) => `${m.name}${m.chosen ? ' (now)' : ''}: ${m.note}`
    // Claude's own picker takes four at a time.
    for (let from = 0; from < models.length;) {
      const isLastPage = models.length - from <= 4
      const some = models.slice(from, from + (isLastPage ? 4 : 3))
      const said = await $.ui.ask('Which model should Groovy think with? Your workers keep their own.', { header: 'Groovy', options: [...some.map(label), ...(isLastPage ? (some.length < 2 ? ['Leave it'] : []) : ['Show more'])] }).catch(() => '')
      if (said === 'Show more') { from += 3; continue }
      const picked = some.find(m => label(m) === said)
      if (!said || said === 'Leave it' || picked?.chosen) return plain(`Groovy keeps thinking with ${models.find(m => m.chosen)?.name ?? 'the same model'}.`)
      return choose($, picked?.id ?? said)
    }
    return plain('There are no models to choose from.')
  })

  on('command.run', { command: 'groovy:rules' }, async ($, e, next) => {
    if (await skip($)) return next(e)
    if (e.args.trim()) return save($, e.args.trim())
    const r = await call($, 'list_rules', {})
    if (!r.ok) return sorry($, r)
    const rules = r.data.rules ?? []
    const list = rules.length ? `Your rules:\n${rules.map(x => `• ${x.text}`).join('\n')}` : 'You have no rules yet.'
    const how = 'Rules only for this project go in a file called GROOVY.md in the folder.'
    const what = await $.ui.ask(`${list}\n\nWhat do you want to do?`, { header: 'Groovy', options: ['Add a rule', ...(rules.length ? ['Remove a rule'] : []), 'Leave it'] }).catch(() => '')
    if (what === 'Add a rule') {
      const said = await $.ui.ask('What should Groovy remember? Pick one or write your own.', { header: 'New rule', options: ['Use Codex for tests', 'Use Grok to look things up', 'Always test before you finish'] }).catch(() => '')
      return said ? save($, said) : plain(`${list}\n${how}`)
    }
    if (what === 'Remove a rule') {
      for (let from = 0; from < rules.length;) {
        const isLastPage = rules.length - from <= 3
        const some = rules.slice(from, from + (isLastPage ? 3 : 2))
        const said = await $.ui.ask('Which rule should go?', { header: 'Groovy', options: [...some.map(x => x.text), ...(isLastPage ? ['None'] : ['Show more', 'None'])] }).catch(() => 'None')
        if (said === 'Show more') { from += 2; continue }
        const gone = some.find(x => x.text === said)
        if (!gone) break
        const done = await call($, 'remove_rule', { id: gone.id })
        return done.ok ? plain(`Removed: ${gone.text}`) : sorry($, done)
      }
      return plain(`${list}\n${how}`)
    }
    if (what && what !== 'Leave it') return save($, what)
    return plain(`${list}\n${how}`)
  })

  on('command.run', { command: 'groovy:setup' }, async ($, e, next) => {
    if (await skip($)) return next(e)
    const r = await guide($, true)
    if (!r) return next(e)
    if (!r.ok) return sorry($, r)
    const s = r.data.setup
    return plain(s ? `${s.ready ? 'Groovy is ready.' : 'Groovy is almost ready.'}\n${lines(s)}` : r.text)
  })

  // ── The panel ────────────────────────────────────────────────────────────
  on('ui.close', { id: PANE }, async ($, e, next) => {
    const gone = await next(e)
    await closed($)
    return gone
  })
  draw(on)
}
