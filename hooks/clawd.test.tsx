import { expect, mock, test } from 'claude-code/testing'
import { BROKEN, DEFAULT_FILE, parse } from './quotes'

const BESIDE = {
  plugin: 'clawd', component: 'BesidePrompt',
  props: { maxColumns: 20, floatRows: 10, floatColumns: 60, isWorking: false, view: {} },
} as const

// Sahte dosya sistemi: path -> içerik
function disk(on: any, files: Record<string, string>, toasts: string[] = []) {
  on('env.get', () => ({ value: '/ev' }))
  on('fs.stat', (_: any, e: any) => {
    if (!(e.path in files)) throw new Error('ENOENT')
    return { value: { kind: 'file', size: files[e.path]!.length, mtimeMs: 1, isLink: false } }
  })
  on('fs.read', (_: any, e: any) => {
    if (!(e.path in files)) throw new Error('ENOENT')
    return { value: files[e.path] }
  })
  on('fs.write', (_: any, e: any) => { files[e.path] = e.text; return { value: undefined } })
  on('fs.exists', (_: any, e: any) => ({ value: e.path in files }))
  on('ui.toast', (_: any, e: any) => { toasts.push(e.text); return { value: undefined } })
}

async function start($: any, on: any, files: Record<string, string> = {}, toasts: string[] = [], clock = false) {
  disk(on, files, toasts)
  on('command.register', () => ({ value: { command: 'clawd' } }))
  on('session.start', (_: any, e: any) => ({ cwd: e.cwd }))
  if (!clock) on('clock.every', () => ({ value: undefined }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.close', () => ({ value: undefined }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
}

async function shows($: any) {
  const ui = await $.ui.mount({ ...BESIDE, surface: 'terminal' } as any)
  const found = await ui.find({ type: 'Client' } as any)
  await ui.unmount()
  return found !== undefined && found !== null
}

test('Clawd yazı kutusunun yanında durur', async ($, on) => {
  await start($, on)
  expect(await shows($)).toBe(true)
})

test('/clawd gizler, /clawd panel paneli açar ve yandakini saklar', async ($, on) => {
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

test('varsayılan laf dosyası düzgün okunur', async () => {
  const p = parse(DEFAULT_FILE)
  expect(p.ok).toBe(true)
  if (p.ok) expect(p.quotes.sad).toContain('Yarabbi şükür dayı!')
})

test('bozuk biçimler yakalanır', async () => {
  expect(parse('laf\n[boşta]\na\n[mutlu]\nb\n[üzgün]\nc')).toEqual({ ok: false, line: 1, why: 'laf bir bölüm başlığından önce geliyor' })
  expect(parse('[boşta]\na\n[neşeli]\nb')).toEqual({ ok: false, line: 3, why: 'bilinmeyen bölüm [neşeli]' })
  expect(parse('[boşta]\na\n[mutlu]\nb')).toEqual({ ok: false, line: 0, why: '[üzgün] bölümü yok' })
  expect(parse('[bosta]\na\n[mutlu]\n[uzgun]\nc')).toEqual({ ok: false, line: 0, why: '[mutlu] bölümü boş' })
  expect(parse('[boşta]\n' + 'x'.repeat(61) + '\n[mutlu]\nb\n[üzgün]\nc').ok).toBe(false)
  expect(parse('# yorum\n\n[BOŞTA]\n  a  \n[Mutlu]\nb\n[üzgün]\nc')).toEqual({ ok: true, quotes: { idle: ['a'], happy: ['b'], sad: ['c'], night: [], morning: [] } })
  // [gece] ve [sabah] isteğe bağlı, boş da olabilir
  expect(parse('[boşta]\na\n[mutlu]\nb\n[üzgün]\nc\n[gece]\nd\n[sabah]')).toEqual({ ok: true, quotes: { idle: ['a'], happy: ['b'], sad: ['c'], night: ['d'], morning: [] } })
})

test('dosya yoksa varsayılanla oluşturulur', async ($, on) => {
  const files: Record<string, string> = {}
  await start($, on, files)
  expect(files['/ev/.claude/clawd-laflar.txt']).toBe(DEFAULT_FILE)
})

test('dosya bozuksa uyarır ve yedek laflarla devam eder', async ($, on) => {
  const toasts: string[] = []
  await start($, on, { '/ev/.claude/clawd-laflar.txt': 'selam\n' }, toasts)
  expect(toasts).toEqual(['Clawd: laf dosyası bozuk (1. satır: laf bir bölüm başlığından önce geliyor)'])
  const r: any = await $.command.run({ command: 'clawd', args: 'laflar' } as any)
  expect(r.text).toContain('Bozuk')
  expect(BROKEN.idle).toContain("I wish the quotes file format wasn't broken.")
})

async function mode($: any) {
  const ui = await $.ui.mount({ ...BESIDE, surface: 'terminal' } as any)
  const c: any = await ui.find({ type: 'Client' } as any)
  await ui.unmount()
  return c?.props?.props?.mode ?? c?.props?.mode
}

test('25 dk hareket olmazsa uyur, yazınca uyanır', async ($, on) => {
  const clock = mock.clock(on)
  on('prompt.change', (_: any, e: any) => ({ text: e.text }))
  on('prompt.edit', (_: any, e: any) => ({ text: e.text, cursor: e.cursor }))
  const toasts: string[] = []
  await start($, on, { '/ev/.claude/clawd-laflar.txt': DEFAULT_FILE }, toasts, true)
  await clock.advance(24 * 60 * 1000)
  expect(await mode($)).toBe('idle')
  await clock.advance(60 * 1000 + 500)
  expect(await mode($)).toBe('sleep')
  await $.prompt.change({ text: 'h', cursor: 1, origin: { kind: 'typed' } } as any)
  await clock.advance(500)
  expect(await mode($)).toBe('idle')
  // tek bir tuş da uyandırır (Enter'a basmadan)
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

test('sabah ilk lafı günaydın, günde bir kez', async ($, on) => {
  const clock = mock.clock(on, { now: new Date(2026, 11, 3, 8, 0).getTime() })
  mock.store(on)
  await start($, on, { '/ev/.claude/clawd-laflar.txt': DEFAULT_FILE }, [], true)
  await clock.advance(500)
  expect(await bubbleText($)).toMatch(/Günaydın/)
  for (let i = 0; i < 5; i++) {
    await clock.advance(30 * 1000)
    expect(await bubbleText($)).not.toMatch(/Günaydın/)
  }
})

test('gece arada bir [gece] lafı atar', async ($, on) => {
  const clock = mock.clock(on, { now: new Date(2026, 11, 3, 2, 0).getTime() })
  mock.store(on)
  await start($, on, { '/ev/.claude/clawd-laflar.txt': DEFAULT_FILE }, [], true)
  const said: string[] = []
  for (let i = 0; i < 20; i++) {
    await clock.advance(i === 0 ? 500 : 30 * 1000)
    said.push(await bubbleText($))
  }
  expect(said.some(x => /Yat artık la/.test(x) || /Saat kaç/.test(x) || /derse/.test(x))).toBe(true)
  expect(said.some(x => /Günaydın/.test(x))).toBe(false)
})

test('dosyayı kendisi izlemez, /clawd laflar ile yeniden okur', async ($, on) => {
  const files: Record<string, string> = { '/ev/.claude/clawd-laflar.txt': 'bozuk\n' }
  await start($, on, files)
  files['/ev/.claude/clawd-laflar.txt'] = '[boşta]\na\n[mutlu]\nb\n[üzgün]\nc'
  const r: any = await $.command.run({ command: 'clawd', args: 'laflar' } as any)
  expect(r.text).toContain('Laflar yeniden okundu: 1 boşta, 1 mutlu, 1 üzgün, 0 gece, 0 sabah lafı.')
})
