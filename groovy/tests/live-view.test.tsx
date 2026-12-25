import { expect, test } from 'claude-code/testing'

import type { JobView } from '../types'
import { PICTURES, view } from './pictures'

const SURFACES = ['terminal', 'desktop', 'vscode', 'mobile'] as const
const pane = (placement: 'dock' | 'inline', bodyRows = 34, bodyColumns = 62) => ({
  plugin: 'groovy', component: 'Pane', requestId: 'groovy',
  props: { title: 'Groovy', isFocused: false, bodyColumns, placement, scroll: { offset: 0, bodyRows }, view: {} },
}) as const
const above = { plugin: 'groovy', component: 'AbovePrompt', props: { hasSurvey: false, bodyColumns: 80 } } as const

type Fake = { job: JobView | null; line?: string; hint?: unknown; isOpen?: boolean; isStopping?: boolean }
const holding = (on: any, now: () => Fake) => on('state.get', (_: unknown, e: { key: string }) => {
  const { job, line = 'ok', hint = null, isOpen = true, isStopping = false } = now()
  const all: Record<string, unknown> = {
    seen: { shape: 'seen-1', value: job && { job, at: Date.now() } }, rows: { shape: 'rows-1', value: job ? { [job.id]: job } : {} },
    hint: { shape: 'hint-1', value: hint }, line, isOpen, isStopping, sending: '',
  }
  return { value: { value: all[e.key], version: 1 } }
})

for (const [name, job] of Object.entries(PICTURES)) {
  test(`“${name}” draws everywhere, in every size`, async ($, on) => {
    let line = 'ok'
    holding(on, () => ({ job, line, isOpen: false }))
    for (line of ['ok', 'lost', 'sign_in']) for (const surface of SURFACES) {
      for (const [placement, rows, columns] of [['dock', 45, 86], ['dock', 18, 40], ['inline', 9, 78], ['inline', 14, 40]] as const) {
        const ui = await $.ui.mount({ ...pane(placement, rows, columns), surface })
        expect((await ui.find({ type: 'Text', text: /^Groovy$/ }))?.text).toBe('Groovy')
        await ui.unmount()
      }
      const row = await $.ui.mount({ ...above, surface } as any)
      await row.unmount()
      for (const id of [`job-${job.id}`, `answer-${job.id}`, 'job-gone']) {
        const kept = await $.ui.mount({ plugin: 'groovy', component: 'Placed', requestId: id, props: { id, plugin: 'groovy' }, surface } as any)
        await kept.unmount()
      }
    }
  })
}

test('a question shows its choices above the prompt, and says who is asking', async ($, on) => {
  holding(on, () => ({ job: PICTURES.asking! }))
  for (const surface of SURFACES) {
    const ui = await $.ui.mount({ ...above, surface } as any)
    expect((await ui.find({ type: 'Text', text: /How long should phones/ }))?.text).toBe('How long should phones stay signed in?')
    expect((await ui.find({ type: 'Text', text: /^Codex is asking$/ }))?.text).toBe('Codex is asking')
    expect(!!(await ui.find({ key: 'choice-0' }))).toBe(true)
    expect(!!(await ui.find({ key: 'choice-1' }))).toBe(true)
    await ui.unmount()
  }
})

test('a pause says why, and offers to continue', async ($, on) => {
  holding(on, () => ({ job: PICTURES.paused! }))
  const ui = await $.ui.mount({ ...above, surface: 'terminal' } as any)
  expect(!!(await ui.find({ key: 'open' }))).toBe(true)
  expect(!!(await ui.find({ key: 'continue' }))).toBe(true)
  await ui.unmount()
})

test('a job in the cloud waits for a yes on Groovy’s page, and nothing here can give it', async ($, on) => {
  holding(on, () => ({ job: PICTURES['waiting for a yes to the price']! }))
  for (const surface of SURFACES) {
    const ui = await $.ui.mount({ ...above, surface } as any)
    expect((await ui.find({ type: 'Text', text: /can cost up to/ }))?.text).toMatch(/can cost up to \$1\.00/)
    // A button in the terminal, a link everywhere else.
    expect(!!(await ui.find(surface === 'terminal' ? { key: 'open' } : { type: 'Link' }))).toBe(true)
    expect(!!(await ui.find({ key: 'no' }))).toBe(true)
    expect(!!(await ui.find({ key: 'continue' }))).toBe(false)
    await ui.unmount()
  }
})

test('what Groovy wants to send is shown word for word, with a yes and a no right there', async ($, on) => {
  let job = PICTURES['waiting for a yes to a message']!
  holding(on, () => ({ job }))
  for (const surface of SURFACES) {
    job = PICTURES['waiting for a yes to a message']!
    const ui = await $.ui.mount({ ...above, surface } as any)
    expect((await ui.find({ type: 'Text', text: /^Post in bakery-news$/ }))?.text).toBe('Post in bakery-news')
    expect((await ui.find({ type: 'Text', text: /^We open at 7/ }))?.text).toBe('We open at 7 on Monday.')
    expect(JSON.stringify([await ui.find({ key: 'choice-0' }), await ui.find({ key: 'choice-1' })])).toMatch(/Yes, do it.*"No"/)
    expect(!!(await ui.find({ key: 'all' }))).toBe(false)
    await ui.unmount()
    // Something long is cut, says so, and all of it is one press away.
    job = PICTURES['waiting for a yes to a long email']!
    const long = await $.ui.mount({ ...above, surface } as any)
    expect((await long.find({ type: 'Text', text: /^To: ben@example/ }))?.text).toMatch(/Subject: The order[\s\S]*…$/)
    expect((await long.find({ type: 'Text', text: /needs your yes/ }))?.text).toMatch(/2 more after this/)
    expect(!!(await long.find(surface === 'terminal' ? { key: 'all' } : { type: 'Link' }))).toBe(true)
    await long.unmount()
  }
})

test('an account is connected on Groovy’s page', async ($, on) => {
  const job = PICTURES['waiting for an account']!
  holding(on, () => ({ job }))
  for (const surface of SURFACES) {
    const ui = await $.ui.mount({ ...above, surface } as any)
    expect(!!(await ui.find({ type: 'Text', text: job.pause!.text }))).toBe(true)
    expect(JSON.stringify(await ui.find(surface === 'terminal' ? { key: 'open' } : { type: 'Link' })).includes('Connect it')).toBe(true)
    expect(!!(await ui.find({ key: 'continue' }))).toBe(false)
    await ui.unmount()
  }
})

test('Open in Groovy is a button where a link can’t be clicked, also while a job waits', async ($, on) => {
  const full = { columns: 101, rows: 38, isFullscreen: true }
  let job = PICTURES.working!
  holding(on, () => ({ job }))
  for (const [name, one] of Object.entries(PICTURES)) {
    job = one
    for (const rows of [3, 5, 9, 20]) {
      const ui = await $.ui.mount({ ...pane('inline', rows, 99), surface: 'terminal', viewport: full } as any)
      if (!(await ui.find({ key: 'groovy' }))) throw new Error(`no way to open “${name}” in ${rows} rows`)
      await ui.unmount()
    }
    const row = await $.ui.mount({ plugin: 'groovy', component: 'Placed', requestId: `job-${job.id}`, props: { id: `job-${job.id}`, plugin: 'groovy' }, surface: 'terminal', viewport: full } as any)
    expect(!!(await row.find({ key: 'groovy' }))).toBe(true)
    await row.unmount()
  }
})

test('with the panel closed, one row says what is happening and brings it back', async ($, on) => {
  let isOpen = false
  holding(on, () => ({ job: view(), isOpen }))
  on('ui.render', ($: any, e: any) => { const { Text } = $.ui.resolve(e); return <Text>nothing of ours</Text> })
  const ui = await $.ui.mount({ ...above, surface: 'terminal' } as any)
  expect(!!(await ui.find({ key: 'show' }))).toBe(true)
  await ui.unmount()
  isOpen = true
  const none = await $.ui.mount({ ...above, surface: 'terminal' } as any)
  expect(!!(await none.find({ key: 'show' }))).toBe(false)
  await none.unmount()
})

test('stopping asks first', async ($, on) => {
  let isStopping = false
  holding(on, () => ({ job: view(), isStopping }))
  const ui = await $.ui.mount({ ...pane('dock'), surface: 'desktop' })
  expect(!!(await ui.find({ key: 'stop' }))).toBe(true)
  expect(!!(await ui.find({ key: 'stop-yes' }))).toBe(false)
  await ui.unmount()
  isStopping = true
  const sure = await $.ui.mount({ ...pane('dock'), surface: 'desktop' })
  expect(!!(await sure.find({ key: 'stop-yes' }))).toBe(true)
  await sure.unmount()
})

test('getting started: sign in, the next step, the first test', async ($, on) => {
  let hint: unknown = { kind: 'sign_in' }
  holding(on, () => ({ job: null, hint }))
  const has = async (key: string) => { const ui = await $.ui.mount({ ...above, surface: 'terminal' } as any); const is = !!(await ui.find({ key })); await ui.unmount(); return is }
  expect(await has('sign-in')).toBe(true)
  hint = { kind: 'next', text: 'Get the Groovy app for this Mac', link: 'https://www.gogroovy.ai/connect/claude/app' }
  expect(await has('open')).toBe(true)
  hint = { kind: 'test' }
  expect(await has('test')).toBe(true)
})

test('a question never hides the sign-in', async ($, on) => {
  let line = 'ok'
  holding(on, () => ({ job: PICTURES.asking!, line }))
  const has = async (key: string) => { const ui = await $.ui.mount({ ...above, surface: 'terminal' } as any); const is = !!(await ui.find({ key })); await ui.unmount(); return is }
  expect(await has('sign-in')).toBe(false)
  line = 'sign_in'
  expect(await has('sign-in')).toBe(true)
  line = 'ok'
  expect(await has('choice-0')).toBe(true)
})

test('a step that failed says so, also when the job is over', async ($, on) => {
  holding(on, () => ({ job: PICTURES['done with a failed step']! }))
  const ui = await $.ui.mount({ ...pane('dock'), surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: /^The computer stopped answering$/ }))?.text).toBe('The computer stopped answering')
  expect((await ui.find({ type: 'Text', text: /^didn’t finish$/ }))?.text).toBe('didn’t finish')
  await ui.unmount()
})
