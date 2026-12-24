import { expect, mock, test } from 'claude-code/testing'
import { BROKEN, DEFAULT_FILE } from './i18n'
import { MAX, describe, parse } from './quotes'
import { DEFAULT_SETTINGS, clockAt, inRange } from './settings'

const BESIDE = {
  plugin: 'clawd', component: 'BesidePrompt',
  props: { maxColumns: 20, floatRows: 10, floatColumns: 60, isWorking: false, view: {} },
} as const

const FILE = '/home/me/.claude/clawd-quotes.txt'
const BAK = '/home/me/.claude/clawd-quotes.txt.bak'

// A fake file system (path -> text) and environment
function disk(on: any, files: Record<string, string>, toasts: string[], env: Record<string, string>, deny: string[]) {
  mock.env(on, 'USERPROFILE' in env ? env : { HOME: '/home/me', ...env })
  on('fs.read', (_: any, e: any) => {
    if (!(e.path in files)) throw new Error('ENOENT')
    return { value: files[e.path] }
  })
  on('fs.write', (_: any, e: any) => {
    if (deny.includes(e.path)) throw new Error('EACCES')
    files[e.path] = e.text
    return { value: undefined }
  })
  on('fs.exists', (_: any, e: any) => ({ value: e.path in files }))
  on('ui.toast', (_: any, e: any) => { toasts.push(e.text); return { value: undefined } })
}

type Setup = { files?: Record<string, string>; toasts?: string[]; clock?: boolean; env?: Record<string, string>; deny?: string[] }

async function start($: any, on: any, { files = {}, toasts = [], clock = false, env = { LANG: 'en_US.UTF-8' }, deny = [] }: Setup = {}) {
  disk(on, files, toasts, env, deny)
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
  expect(describe(parse('[boşta]\na\n[mutlu]\nb'), 'tr')).toBe('[sad] (üzgün) bölümü yok')
  expect(describe(parse('[boşta]\na\n[mutlu]\nb'), 'en')).toBe('section [sad] is missing')
  expect(describe(parse('[bosta]\na\n[mutlu]\n[uzgun]\nc'), 'tr')).toBe('[happy] (mutlu) bölümü boş')
  expect(parse('[idle]\n' + 'x'.repeat(61) + '\n[happy]\nb\n[sad]\nc').ok).toBe(false)
})

test('section names work in either language, in any case, mixed', async () => {
  expect(parse('# comment\n\n[BOŞTA]\n  a  \n[Happy]\nb\n[üzgün]\nc')).toEqual({ ok: true, quotes: { idle: ['a'], happy: ['b'], sad: ['c'], night: [], morning: [] }, settings: DEFAULT_SETTINGS })
  // [night] and [morning] are optional and may be empty
  expect(parse('[idle]\na\n[happy]\nb\n[sad]\nc\n[gece]\nd\n[morning]')).toEqual({ ok: true, quotes: { idle: ['a'], happy: ['b'], sad: ['c'], night: ['d'], morning: [] }, settings: DEFAULT_SETTINGS })
})

test('English system: the one file starts with English quotes', async ($, on) => {
  const files: Record<string, string> = {}
  await start($, on, { files })
  expect(Object.keys(files)).toEqual([FILE])
  expect(files[FILE]).toBe(DEFAULT_FILE.en(MAX))
})

test('Turkish system: the same file starts with Turkish quotes', async ($, on) => {
  const files: Record<string, string> = {}
  await start($, on, { files, env: TR })
  expect(Object.keys(files)).toEqual([FILE])
  expect(files[FILE]).toBe(DEFAULT_FILE.tr(MAX))
})

test('LANGUAGE wins over LANG, and C means English', async ($, on) => {
  const files: Record<string, string> = {}
  await start($, on, { files, env: { LANGUAGE: 'tr:en', LANG: 'C.UTF-8' } })
  expect(files[FILE]).toBe(DEFAULT_FILE.tr(MAX))
})

test('an existing file is never rewritten at start, whatever the language', async ($, on) => {
  const mine = '[idle]\nmine\n[happy]\nb\n[sad]\nc'
  const files: Record<string, string> = { [FILE]: mine }
  await start($, on, { files, env: TR })
  expect(files[FILE]).toBe(mine)
})

test('default files: English headers, the Turkish name as a comment above each', async () => {
  for (const text of [DEFAULT_FILE.en(MAX), DEFAULT_FILE.tr(MAX)]) {
    const lines = text.split('\n')
    const headers = lines.filter(l => l.startsWith('['))
    expect(headers).toEqual(['[idle]', '[happy]', '[sad]', '[night]', '[morning]', '[settings]'])
    for (const [en, tr] of [['idle', 'boşta'], ['happy', 'mutlu'], ['sad', 'üzgün'], ['night', 'gece'], ['morning', 'sabah'], ['settings', 'ayarlar']]) {
      expect(lines[lines.indexOf(`[${en}]`) - 1]).toBe(`# [${tr}]`)
    }
  }
})

test('/clawd lang-tr writes the Turkish defaults whatever the system language, after a backup', async ($, on) => {
  const mine = '[idle]\nmine\n[happy]\nb\n[sad]\nc'
  const files: Record<string, string> = { [FILE]: mine }
  await start($, on, { files })
  const r: any = await $.command.run({ command: 'clawd', args: 'lang-tr' } as any)
  expect(files[FILE]).toBe(DEFAULT_FILE.tr(MAX))
  expect(files[BAK]).toBe(mine)
  expect(r.text).toContain('Reset to the default Turkish quotes.')
  expect(r.text).toContain(`The old file is saved as ${BAK}.`)
})

test('/clawd lang-en writes the English defaults on a Turkish system', async ($, on) => {
  const files: Record<string, string> = { [FILE]: DEFAULT_FILE.tr(MAX) }
  await start($, on, { files, env: TR })
  const r: any = await $.command.run({ command: 'clawd', args: 'lang-en' } as any)
  expect(files[FILE]).toBe(DEFAULT_FILE.en(MAX))
  expect(files[BAK]).toBe(DEFAULT_FILE.tr(MAX))
  expect(r.text).toContain('Varsayılan İngilizce laflar yazıldı.')
})

test('the new quotes are used at once after /clawd lang-tr', async ($, on) => {
  const files: Record<string, string> = { [FILE]: '[idle]\na\n[happy]\nb\n[sad]\nc' }
  await start($, on, { files })
  await $.command.run({ command: 'clawd', args: 'lang-tr' } as any)
  const r: any = await $.command.run({ command: 'clawd', args: 'quotes' } as any)
  expect(r.text).toContain('Reloaded: 17 idle, 7 happy, 9 sad, 1 night, 1 morning quotes.')
})

test('no backup possible: the file is left alone', async ($, on) => {
  const files: Record<string, string> = { [FILE]: '[idle]\na\n[happy]\nb\n[sad]\nc' }
  await start($, on, { files, deny: [BAK] })
  const r: any = await $.command.run({ command: 'clawd', args: 'lang-en' } as any)
  expect(r.text).toContain('Could not reset it')
  expect(files[FILE]).toBe('[idle]\na\n[happy]\nb\n[sad]\nc')
})

test('a broken file warns once and falls back to spare quotes', async ($, on) => {
  const toasts: string[] = []
  await start($, on, { files: { [FILE]: 'selam\n' }, toasts, env: TR })
  expect(toasts).toEqual(['Clawd: laf dosyası bozuk (1. satır: laf bir bölüm başlığından önce geliyor)'])
  const r: any = await $.command.run({ command: 'clawd', args: 'laflar' } as any)
  expect(r.text).toContain('Bozuk')
  expect(BROKEN.tr.idle).toContain("I wish the quotes file format wasn't broken.")
  expect(BROKEN.en.idle).toContain("I wish the quotes file format wasn't broken.")
})

test('the file is not watched; /clawd quotes rereads it', async ($, on) => {
  const files: Record<string, string> = { [FILE]: 'broken\n' }
  await start($, on, { files })
  files[FILE] = '[idle]\na\n[happy]\nb\n[sad]\nc'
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
  await start($, on, { files: { [FILE]: DEFAULT_FILE.en(MAX) }, clock: true })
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
  await start($, on, { files: { [FILE]: DEFAULT_FILE.en(MAX) }, clock: true })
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
  await start($, on, { files: { [FILE]: DEFAULT_FILE.tr(MAX) }, clock: true, env: TR })
  const said: string[] = []
  for (let i = 0; i < 20; i++) {
    await clock.advance(i === 0 ? 500 : 30 * 1000)
    said.push(await bubbleText($))
  }
  expect(said.some(x => /Yat artık la/.test(x))).toBe(true)
  expect(said.some(x => /Günaydın/.test(x))).toBe(false)
})

test('Windows: no HOME, the file goes under USERPROFILE', async ($, on) => {
  const files: Record<string, string> = {}
  await start($, on, { files, env: { USERPROFILE: 'C:\\Users\\me\\', LANG: 'en_US.UTF-8' } })
  // (tests run on Linux, where the engine reads a C:\\ path as relative and puts a folder before it)
  const written = Object.keys(files)
  expect(written.length).toBe(1)
  expect(written[0]!.endsWith('C:\\Users\\me/.claude/clawd-quotes.txt')).toBe(true)
})

// ---- [settings] ----

const Q = '[idle]\na\n[happy]\nb\n[sad]\nc\n'
const settingsOf = (block: string) => {
  const p = parse(Q + '[settings]\n' + block)
  if (!p.ok) throw new Error(describe(p, 'en'))
  return p.settings
}

test('both default files hold exactly the default settings', async () => {
  for (const text of [DEFAULT_FILE.en(MAX), DEFAULT_FILE.tr(MAX)]) {
    const p = parse(text)
    expect(p.ok && p.settings).toEqual(DEFAULT_SETTINGS)
  }
})

test('every setting is read, in either spelling', async () => {
  expect(settingsOf(`sleep = 1h
idle-every = 45s
bubble = 5sn
night = 22:30-05:00   # across midnight
morning = 7:00-24:00
night-share = %80
poses = kapalı
timezone = America/New_York`)).toEqual({
    sleepMs: 3_600_000,
    idleEveryMs: 45_000,
    bubbleMs: 5_000,
    night: { from: 22 * 60 + 30, to: 5 * 60 },
    morning: { from: 7 * 60, to: 0 },
    nightShare: 0.8,
    poses: false,
    timeZone: 'America/New_York',
  })
  expect(settingsOf('sleep = off\nnight = off\nmorning = OFF\nnight-share = 0%\ntimezone = system')).toEqual({
    ...DEFAULT_SETTINGS, sleepMs: null, night: null, morning: null, nightShare: 0, timeZone: null,
  })
  expect(settingsOf('[ayarlar]\nsleep = 2dk').sleepMs).toBe(120_000)
  expect(settingsOf('').sleepMs).toBe(DEFAULT_SETTINGS.sleepMs)
})

test('a bad setting is reported with its line, in both languages', async () => {
  const at = (block: string, lang: 'en' | 'tr') => describe(parse(Q + '[settings]\n' + block), lang)
  expect(at('sleep = soon', 'en')).toBe('line 8: "sleep" should be a time like 30s, 25m or 1h, or off')
  expect(at('sleep = soon', 'tr')).toBe('8. satır: "sleep" için 30s, 25m ya da 1h gibi bir süre ya da off yazılmalı')
  expect(at('bubble = 0s', 'en')).toBe('line 8: "bubble" should be a time like 30s, 25m or 1h')
  expect(at('night = 25:00-06:00', 'en')).toBe('line 8: "night" should be hours like 00:00-06:00, or off')
  expect(at('night = 06:00-06:00', 'en')).toBe('line 8: "night" should be hours like 00:00-06:00, or off')
  expect(at('night-share = 150%', 'en')).toBe('line 8: "night-share" should be a percentage like 50%')
  expect(at('poses = maybe', 'tr')).toBe('8. satır: "poses" için on ya da off yazılmalı')
  expect(at('timezone = Mars/Olympus', 'en')).toBe('line 8: "timezone" should be a time zone like Europe/Istanbul, or system')
  expect(at('colour = blue', 'en')).toBe('line 8: unknown setting "colour"')
  expect(at('sleep 25m', 'tr')).toBe('8. satır: ayar "ad = değer" biçiminde yazılır')
})

test('time ranges and time zones', async () => {
  expect(inRange({ from: 22 * 60, to: 6 * 60 }, 23 * 60)).toBe(true)
  expect(inRange({ from: 22 * 60, to: 6 * 60 }, 5 * 60)).toBe(true)
  expect(inRange({ from: 22 * 60, to: 6 * 60 }, 12 * 60)).toBe(false)
  expect(inRange({ from: 0, to: 6 * 60 }, 6 * 60)).toBe(false)
  // 2026-12-03 12:00 UTC is 07:00 in New York and 15:00 in Istanbul
  const noon = Date.UTC(2026, 11, 3, 12, 0)
  expect(clockAt(noon, 'America/New_York')).toEqual({ minutes: 7 * 60, day: '2026-12-3' })
  expect(clockAt(noon, 'Europe/Istanbul')).toEqual({ minutes: 15 * 60, day: '2026-12-3' })
})

const withSettings = (block: string) => DEFAULT_FILE.en(MAX).replace(/^\[settings\]$[\s\S]*$/m, '[settings]\n' + block + '\n')

test('sleep = off: never sleeps; sleep = 1m: sleeps after a minute', async ($, on) => {
  const clock = mock.clock(on)
  const files: Record<string, string> = { [FILE]: withSettings('sleep = off') }
  await start($, on, { files, clock: true })
  await clock.advance(30 * 60 * 1000) // past the default 25 min
  expect(await mode($)).toBe('idle')
  files[FILE] = withSettings('sleep = 1m')
  await $.command.run({ command: 'clawd', args: 'quotes' } as any)
  await clock.advance(500)
  expect(await mode($)).toBe('sleep')
})

test('idle-every and bubble set the rhythm of idle quotes', async ($, on) => {
  const clock = mock.clock(on)
  await start($, on, { files: { [FILE]: withSettings('idle-every = 10s\nbubble = 2s\nnight = off\nmorning = off') }, clock: true })
  await clock.advance(500)
  const first = await bubbleText($)
  expect(first).not.toBe('')
  await clock.advance(2500)
  expect(await bubbleText($)).not.toMatch(/Still here|Idle, but happy|What was I|going to say/)
  await clock.advance(8000)
  expect(await bubbleText($)).toMatch(/Still here|Idle, but happy|What was I|going to say/)
})

test('timezone moves night and morning with it', async ($, on) => {
  // 08:00 in Istanbul is 00:00 in New York: night there, not morning
  const clock = mock.clock(on, { now: Date.UTC(2026, 11, 3, 5, 0) })
  mock.store(on)
  await start($, on, { files: { [FILE]: withSettings('timezone = America/New_York\nnight-share = 100%') }, clock: true })
  await clock.advance(500)
  expect(await bubbleText($)).toMatch(/Go to bed already/)
})

async function toolAfterBash($: any, on: any, block: string) {
  // the tool ends at once; its pose lingers half a second, held by the mocked clock
  mock.clock(on)
  on('tool.call', () => ({ result: { stdout: 'ok' } }))
  await start($, on, { files: { [FILE]: withSettings(block) }, clock: true })
  await $.tool.call({ tool: 'Bash', command: 'true' } as any)
  const ui = await $.ui.mount({ ...BESIDE, surface: 'terminal' } as any)
  const c: any = await ui.find({ type: 'Client' } as any)
  await ui.unmount()
  return c?.props?.props?.tool ?? c?.props?.tool
}

test('poses = on: the sprite gets the tool', async ($, on) => {
  expect(await toolAfterBash($, on, 'poses = on')).toBe('Bash')
})

test('poses = off: the sprite gets no tool', async ($, on) => {
  expect(await toolAfterBash($, on, 'poses = off')).toBe('')
})

async function spriteTool($: any) {
  const ui = await $.ui.mount({ ...BESIDE, surface: 'terminal' } as any)
  const c: any = await ui.find({ type: 'Client' } as any)
  await ui.unmount()
  return c?.props?.props?.tool ?? c?.props?.tool
}

test('a pose shows at least 2 s, even for a tool that ends at once', async ($, on) => {
  const clock = mock.clock(on)
  on('tool.call', () => ({ result: { stdout: 'ok' } }))
  await start($, on, { files: { [FILE]: DEFAULT_FILE.en(MAX) }, clock: true })
  await $.tool.call({ tool: 'Read', file_path: '/x' } as any)
  await clock.advance(1900)
  expect(await spriteTool($)).toBe('Read')
  await clock.advance(200)
  expect(await spriteTool($)).toBe('')
})

test('a newer pose cuts the older one, which never comes back', async ($, on) => {
  const clock = mock.clock(on)
  on('tool.call', () => ({ result: { stdout: 'ok' } }))
  await start($, on, { files: { [FILE]: DEFAULT_FILE.en(MAX) }, clock: true })
  await $.tool.call({ tool: 'Bash', command: 'true' } as any)
  await clock.advance(1500)
  await $.tool.call({ tool: 'Read', file_path: '/x' } as any)
  expect(await spriteTool($)).toBe('Read')
  await clock.advance(600) // Bash's 2 s are up: Read stays
  expect(await spriteTool($)).toBe('Read')
  await clock.advance(1500) // Read's 2 s are up: back to plain, not to Bash
  expect(await spriteTool($)).toBe('')
})

test('/clawd shutup stops every bubble, /clawd talk brings them back', async ($, on) => {
  const clock = mock.clock(on)
  mock.store(on)
  on('tool.call', () => ({ result: { stdout: 'ok' } }))
  await start($, on, { files: { [FILE]: DEFAULT_FILE.en(MAX) }, clock: true })
  await clock.advance(500)
  expect(await bubbleText($)).not.toBe('')
  const off: any = await $.command.run({ command: 'clawd', args: 'shutup' } as any)
  expect(off.text).toMatch(/quiet now/)
  expect(await bubbleText($)).toBe('')
  await clock.advance(60 * 1000)
  expect(await bubbleText($)).toBe('')
  await $.tool.call({ tool: 'Bash', command: 'true' } as any)
  expect(await spriteTool($)).toBe('Bash') // still poses
  expect(await bubbleText($)).toBe('')
  await clock.advance(2100)
  const back: any = await $.command.run({ command: 'clawd', args: 'talk' } as any)
  expect(back.text).toMatch(/talking again/)
  await $.tool.call({ tool: 'Bash', command: 'true' } as any)
  expect(await bubbleText($)).toBe('Bash...')
})

test('/clawd shutup: no zZz while asleep, and it lasts into a new session', async ($, on) => {
  const clock = mock.clock(on)
  mock.store(on)
  await start($, on, { files: { [FILE]: DEFAULT_FILE.en(MAX) }, clock: true })
  await $.command.run({ command: 'clawd', args: 'shutup' } as any)
  await clock.advance(25 * 60 * 1000 + 500)
  expect(await mode($)).toBe('sleep')
  expect(await bubbleText($)).toBe('')
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true } as any)
  await clock.advance(1000)
  expect(await bubbleText($)).toBe('')
})
