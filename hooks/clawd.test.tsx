import { expect, mock, test } from 'claude-code/testing'
import { BROKEN, DEFAULT_FILE } from './i18n'
import { MAX, describe, parse } from './quotes'

const BESIDE = {
  plugin: 'clawd', component: 'BesidePrompt',
  props: { maxColumns: 20, floatRows: 10, floatColumns: 60, isWorking: false, view: {} },
} as const

const EN_FILE = '/home/me/.claude/clawd-quotes.txt'
const TR_FILE = '/home/me/.claude/clawd-laflar.txt'

// A fake file system (path -> text) and environment
function disk(on: any, files: Record<string, string>, toasts: string[], env: Record<string, string>) {
  mock.env(on, { HOME: '/home/me', ...env })
  on('fs.read', (_: any, e: any) => {
    if (!(e.path in files)) throw new Error('ENOENT')
    return { value: files[e.path] }
  })
  on('fs.write', (_: any, e: any) => { files[e.path] = e.text; return { value: undefined } })
  on('fs.exists', (_: any, e: any) => ({ value: e.path in files }))
  on('ui.toast', (_: any, e: any) => { toasts.push(e.text); return { value: undefined } })
}

type Setup = { files?: Record<string, string>; toasts?: string[]; clock?: boolean; env?: Record<string, string> }

async function start($: any, on: any, { files = {}, toasts = [], clock = false, env = { LANG: 'en_US.UTF-8' } }: Setup = {}) {
  disk(on, files, toasts, env)
  on('command.register', () => ({ value: { command: 'clawd' } }))
  on('session.start', (_: any, e: any) => ({ cwd: e.cwd }))
  if (!clock) on('clock.every', () => ({ value: undefined }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.close', () => ({ value: undefined }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
}

const TR = { LANG: 'tr_TR.UTF-8' }

async function shows($: any) {
  const ui = await $.ui.mount({ ...BESIDE, surface: 'terminal' } as any)
  const found = await ui.find({ type: 'Client' } as any)
  await ui.unmount()
  return found !== undefined && found !== null
}

test('Clawd sits beside the prompt', async ($, on) => {
  await start($, on)
  expect(await shows($)).toBe(true)
})

test('/clawd hides him, /clawd panel moves him to the pane', async ($, on) => {
  await start($, on)
  await $.command.run({ command: 'clawd', args: '' } as any)
  expect(await shows($)).toBe(false)
  await $.command.run({ command: 'clawd', args: '' } as any)
  expect(await shows($)).toBe(true)
  await $.command.run({ command: 'clawd', args: 'panel' } as any)
  expect(await shows($)).toBe(false)
  await $.command.run({ command: 'clawd', args: 'panel' } as any)
  expect(await shows($)).toBe(true)
})

test('both default files parse', async () => {
  const en = parse(DEFAULT_FILE.en(MAX))
  const tr = parse(DEFAULT_FILE.tr(MAX))
  expect(en.ok && tr.ok).toBe(true)
  if (en.ok) expect(en.quotes.morning).toEqual(['Good morning!'])
  if (tr.ok) expect(tr.quotes.sad).toContain('Yarabbi şükür dayı!')
})

test('broken formats are caught and described in both languages', async () => {
  const before = parse('quote\n[idle]\na\n[happy]\nb\n[sad]\nc')
  expect(describe(before, 'en')).toBe('line 1: a quote comes before any section header')
  expect(describe(before, 'tr')).toBe('1. satır: laf bir bölüm başlığından önce geliyor')
  expect(describe(parse('[idle]\na\n[cheerful]\nb'), 'en')).toBe('line 3: unknown section [cheerful]')
  expect(describe(parse('[boşta]\na\n[mutlu]\nb'), 'tr')).toBe('[üzgün] bölümü yok')
  expect(describe(parse('[boşta]\na\n[mutlu]\nb'), 'en')).toBe('section [sad] is missing')
  expect(describe(parse('[bosta]\na\n[mutlu]\n[uzgun]\nc'), 'tr')).toBe('[mutlu] bölümü boş')
  expect(parse('[idle]\n' + 'x'.repeat(61) + '\n[happy]\nb\n[sad]\nc').ok).toBe(false)
})

test('section names work in either language, in any case, mixed', async () => {
  expect(parse('# comment\n\n[BOŞTA]\n  a  \n[Happy]\nb\n[üzgün]\nc')).toEqual({ ok: true, quotes: { idle: ['a'], happy: ['b'], sad: ['c'], night: [], morning: [] } })
  // [night] and [morning] are optional and may be empty
  expect(parse('[idle]\na\n[happy]\nb\n[sad]\nc\n[gece]\nd\n[morning]')).toEqual({ ok: true, quotes: { idle: ['a'], happy: ['b'], sad: ['c'], night: ['d'], morning: [] } })
})

test('English system: writes clawd-quotes.txt in English', async ($, on) => {
  const files: Record<string, string> = {}
  await start($, on, { files })
  expect(files[EN_FILE]).toBe(DEFAULT_FILE.en(MAX))
  expect(files[TR_FILE]).toBe(undefined)
})

test('Turkish system: writes clawd-laflar.txt in Turkish', async ($, on) => {
  const files: Record<string, string> = {}
  await start($, on, { files, env: TR })
  expect(files[TR_FILE]).toBe(DEFAULT_FILE.tr(MAX))
  expect(files[EN_FILE]).toBe(undefined)
})

test('LANGUAGE wins over LANG, and C means English', async ($, on) => {
  const files: Record<string, string> = {}
  await start($, on, { files, env: { LANGUAGE: 'tr:en', LANG: 'C.UTF-8' } })
  expect(files[TR_FILE]).toBe(DEFAULT_FILE.tr(MAX))
})

test("the other language's file is used when it is the only one", async ($, on) => {
  const files: Record<string, string> = { [TR_FILE]: '[boşta]\na\n[mutlu]\nb\n[üzgün]\nc' }
  await start($, on, { files })
  const r: any = await $.command.run({ command: 'clawd', args: 'quotes' } as any)
  expect(r.text).toContain(TR_FILE)
  expect(r.text).toContain('Reloaded: 1 idle, 1 happy, 1 sad, 0 night, 0 morning quotes.')
  expect(files[EN_FILE]).toBe(undefined)
})

test('a broken file warns once and falls back to spare quotes', async ($, on) => {
  const toasts: string[] = []
  await start($, on, { files: { [TR_FILE]: 'selam\n' }, toasts, env: TR })
  expect(toasts).toEqual(['Clawd: laf dosyası bozuk (1. satır: laf bir bölüm başlığından önce geliyor)'])
  const r: any = await $.command.run({ command: 'clawd', args: 'laflar' } as any)
  expect(r.text).toContain('Bozuk')
  expect(BROKEN.tr.idle).toContain("I wish the quotes file format wasn't broken.")
  expect(BROKEN.en.idle).toContain("I wish the quotes file format wasn't broken.")
})

test('the file is not watched; /clawd quotes rereads it', async ($, on) => {
  const files: Record<string, string> = { [EN_FILE]: 'broken\n' }
  await start($, on, { files })
  files[EN_FILE] = '[idle]\na\n[happy]\nb\n[sad]\nc'
  const r: any = await $.command.run({ command: 'clawd', args: 'quotes' } as any)
  expect(r.text).toContain('Reloaded: 1 idle, 1 happy, 1 sad, 0 night, 0 morning quotes.')
})

async function mode($: any) {
  const ui = await $.ui.mount({ ...BESIDE, surface: 'terminal' } as any)
  const c: any = await ui.find({ type: 'Client' } as any)
  await ui.unmount()
  return c?.props?.props?.mode ?? c?.props?.mode
}

test('asleep after 25 min without activity, a key wakes him', async ($, on) => {
  const clock = mock.clock(on)
  on('prompt.change', (_: any, e: any) => ({ text: e.text }))
  on('prompt.edit', (_: any, e: any) => ({ text: e.text, cursor: e.cursor }))
  await start($, on, { files: { [EN_FILE]: DEFAULT_FILE.en(MAX) }, clock: true })
  await clock.advance(24 * 60 * 1000)
  expect(await mode($)).toBe('idle')
  await clock.advance(60 * 1000 + 500)
  expect(await mode($)).toBe('sleep')
  await $.prompt.change({ text: 'h', cursor: 1, origin: { kind: 'typed' } } as any)
  await clock.advance(500)
  expect(await mode($)).toBe('idle')
  // a single key wakes him too, without Enter
  await clock.advance(25 * 60 * 1000 + 500)
  expect(await mode($)).toBe('sleep')
  await $.prompt.edit({ origin: { kind: 'composer' }, key: { key: 'h' }, text: '', cursor: 0, start: 0, end: 0, inputText: 'h' } as any)
  await clock.advance(500)
  expect(await mode($)).toBe('idle')
})

async function bubbleText($: any) {
  const ui = await $.ui.mount({ ...BESIDE, surface: 'terminal' } as any)
  const texts = await ui.findAll({ type: 'Text' } as any)
  await ui.unmount()
  return texts.map((x: any) => x.text).join(' | ')
}

test('in the morning the first quote is good morning, once a day', async ($, on) => {
  const clock = mock.clock(on, { now: new Date(2026, 11, 3, 8, 0).getTime() })
  mock.store(on)
  await start($, on, { files: { [EN_FILE]: DEFAULT_FILE.en(MAX) }, clock: true })
  await clock.advance(500)
  expect(await bubbleText($)).toMatch(/Good morning/)
  for (let i = 0; i < 5; i++) {
    await clock.advance(30 * 1000)
    expect(await bubbleText($)).not.toMatch(/Good morning/)
  }
})

test('at night [night] quotes come now and then', async ($, on) => {
  const clock = mock.clock(on, { now: new Date(2026, 11, 3, 2, 0).getTime() })
  mock.store(on)
  await start($, on, { files: { [TR_FILE]: DEFAULT_FILE.tr(MAX) }, clock: true, env: TR })
  const said: string[] = []
  for (let i = 0; i < 20; i++) {
    await clock.advance(i === 0 ? 500 : 30 * 1000)
    said.push(await bubbleText($))
  }
  expect(said.some(x => /Yat artık la/.test(x))).toBe(true)
  expect(said.some(x => /Günaydın/.test(x))).toBe(false)
})
