import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Bubble, Mood } from '../types'
import { BROKEN, DEFAULT_FILE, describe, parse } from './quotes'
import type { Parsed, Quotes } from './quotes'

const mood = atom({ plugin: 'clawd', key: 'mood' } as const, { mode: 'idle', tools: 0 } as Mood, { shape: 'mood-1' })
const tick = atom({ plugin: 'clawd', key: 'tick' } as const, 0, { shape: 'tick-1' })
const bubble = atom({ plugin: 'clawd', key: 'bubble' } as const, null as Bubble | null, { shape: 'bubble-1' })
const hidden = atom({ plugin: 'clawd', key: 'hidden' } as const, false, { shape: 'hidden-1' })
const panel = atom({ plugin: 'clawd', key: 'panel' } as const, false, { shape: 'panel-1' })

const PANE = 'clawd'
const PANE_OPEN = { id: PANE, title: 'Clawd', columns: 24, rows: 7 }

const TICK_MS = 500
const LINGER_MS = 500 // araç pozu, araç bittikten sonra bu kadar kalır
const SHOW = 20 // balon ~10 sn görünür
const FADE = 6 // son ~3 sn soluklaşır
const SLEEP = (25 * 60 * 1000) / TICK_MS // 25 dk hareket olmazsa uyur
const ZZZ = ['z  ', 'zZ ', 'zZz']

// Son hareketin tick'i. Tuş başına çalıştığı için engine'e hiç sormadan,
// modülün kendi değişkenlerinde tutulur (yazmayı yavaşlatmasın).
let now = 0 // saatin son tick'i
let seen = 0
let dozing = false // son tick'te uyuyor muydu

// Boşta ve uzun süredir hareket yoksa uyuyor
const asleep = (m: Mood, t: number) => m.mode === 'idle' && t - seen >= SLEEP

// Yazmak, göndermek ya da Claude'un çalışması Clawd'u uyandırır
function stir() {
  seen = now
}



// Mutlu/üzgün hal süresi dolunca kendiliğinden boşa döner
function settle(m: Mood, t: number): Mood {
  return (m.mode === 'happy' || m.mode === 'sad') && t >= (m.until ?? 0) ? { ...m, mode: 'idle' } : m
}

const pick = (list: string[]): string => list[Math.floor(Math.random() * list.length)] ?? ""
// Saate göre laflar: gece boştayken yarı yarıya [gece]'den, sabah ilk lafı [sabah]'tan
const isNight = (h: number) => h < 6
const isMorning = (h: number) => h >= 6 && h < 12
const dayOf = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`

let greeted: unknown = null // selam verilen gün (depodaki değerin kopyası)

async function idleLine($: any): Promise<string> {
  const d = new Date(await $.clock.now())
  const h = d.getHours()
  if (isMorning(h) && quotes.morning.length > 0 && greeted !== dayOf(d)) {
    // Günde bir kez (oturumlar arasında da). Hangi gün selam verdiğini $.store'da tutar,
    // ama bellekteki kopyaya bakar: depoya oturumda en fazla bir kez okumaya gider.
    const today = dayOf(d)
    greeted = await $.store.get('greeted').catch(() => today)
    if (greeted !== today) {
      greeted = today
      await $.store.set('greeted', today).catch(() => {})
      return pick(quotes.morning)
    }
  }
  if (isNight(h) && quotes.night.length > 0 && Math.random() < 0.5) return pick(quotes.night)
  return pick(quotes.idle)
}

// Laflar ~/.claude/clawd-laflar.txt dosyasından okunur (biçimi quotes.ts'te)
let quotes: Quotes = BROKEN
let status: Parsed | null = null
let file = ''

async function quotesFile($: any): Promise<string> {
  if (!file) file = `${(await $.env.get('HOME')) ?? ''}/.claude/clawd-laflar.txt`
  return file
}

// Dosyayı okur; yoksa varsayılanla oluşturur. Bozuksa yedek laflara geçer.
// Yalnızca oturum açılışında ve '/clawd laflar' ile çalışır, arada diske bakmaz.
async function loadQuotes($: any, warn: boolean) {
  const path = await quotesFile($)
  let text: string | null = null
  try { text = await $.fs.read(path) } catch {
    // Yoksa oluştur; varsa ama okunamıyorsa üstüne yazma
    if (!(await $.fs.exists(path).catch(() => true))) {
      await $.fs.write(path, DEFAULT_FILE).catch(() => {})
      text = DEFAULT_FILE
    }
  }
  status = text === null ? { ok: false, line: 0, why: 'dosya okunamadı' } : parse(text)
  quotes = status.ok ? status.quotes : BROKEN
  if (warn && !status.ok) await $.ui.toast(`Clawd: laf dosyası bozuk (${describe(status)})`).catch(() => {})
}

async function say($: any, text: string) {
  const now = await read($, tick)
  await update($, bubble, () => ({ text, until: now + SHOW })).catch(() => {})
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'clawd', description: "Clawd'u gizle/göster; '/clawd panel' panel halini açar/kapatır; '/clawd laflar' laf dosyasını gösterir" })
    await loadQuotes($, true).catch(() => {})
    now = await read($, tick)
    stir() // yeni açılışta uyanık başlar
    if (await read($, panel)) void $.ui.open(PANE_OPEN)
    $.clock.every(TICK_MS, async () => {
      const t = await update($, tick, n => n + 1)
      now = t
      const m = settle(await read($, mood), await read($, tick))
      const b = await read($, bubble)
      const sleeping = asleep(m, t)
      const woke = dozing && !sleeping
      dozing = sleeping
      if (sleeping) return // uyurken laf atmaz
      if (woke) { await update($, bubble, () => null); return } // zZz yerine taze başlasın
      // Boştayken 30 saniyede bir laf atar (balon 10 sn görünür, 20 sn ara)
      if (m.mode === 'idle' && (b === null || t >= b.until + 40)) await say($, await idleLine($))
    })
    return next(e)
  })

  on('command.run', { command: 'clawd' }, async ($, e) => {
    if (e.args.trim() === 'laflar') {
      await loadQuotes($, false).catch(() => {})
      const path = await quotesFile($)
      return { text: status?.ok ? `Laf dosyası: ${path}\nLaflar yeniden okundu: ${describe(status)}.` : `Laf dosyası: ${path}\nBozuk: ${status ? describe(status) : 'okunamadı'}. Clawd şimdilik yedek laflarla idare ediyor. Düzeltince tekrar /clawd laflar yaz.` }
    }
    if (e.args.trim() === 'panel') {
      if (await read($, panel)) {
        await $.ui.close({ id: PANE })
        await update($, panel, () => false)
        return { text: 'Panel kapandı, Clawd yazı kutusunun üstüne döndü.' }
      }
      await update($, panel, () => true)
      await $.ui.open(PANE_OPEN)
      return { text: 'Clawd panel halinde. Kapatmak için tekrar /clawd panel' }
    }
    const now = await update($, hidden, h => !h)
    return { text: now ? 'Clawd saklandı. Geri getirmek için /clawd' : 'Clawd geri geldi.' }
  })

  // Panel elle kapatılırsa (Ctrl+X X) Clawd yazı kutusunun üstüne döner
  on('ui.close', async ($, e, next) => {
    if (e.id === PANE) await update($, panel, () => false).catch(() => {})
    return next(e)
  })

  // Yazı kutusuna her tuş: beklemeden uyandırır, yazmayı yavaşlatmaz
  on('prompt.edit', async ($, e, next) => {
    stir()
    return next(e)
  })

  // Geçmişten getirme, yapıştırma gibi tuşsuz değişiklikler
  on('prompt.change', async ($, e, next) => {
    stir()
    return next(e)
  })

  on('turn.start', async ($, e, next) => {
    stir()
    if (e.agentId === undefined) await update($, mood, (): Mood => ({ mode: 'thinking', tools: 0 })).catch(() => {})
    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    const main = (e as any).agentId === undefined
    if (main) await update($, mood, (m): Mood => ({ ...m, mode: 'working', tool: e.tool, tools: m.tools + 1 })).catch(() => {})
    const ran = await next(e)
    if (main) {
      // Poz araç bitince yarım saniye daha kalır (Edit gibi araçlar milisaniyede biter).
      // Bu arada yeni bir araç başladıysa ona dokunmaz.
      const n = (await read($, mood)).tools
      $.clock.after(LINGER_MS, () => update($, mood, (m): Mood => (m.mode === 'working' && m.tools === n ? { ...m, mode: 'thinking', tool: undefined } : m)).catch(() => {}))
    }
    return ran
  }).catch(($, e, next) => next(e)) // maskot hata verse de araç çalışmaya devam etsin

  on('turn.complete', async ($, e, next) => {
    if (e.agentId === undefined) {
      stir()
      const ok = e.reason === 'answer'
      const now = await read($, tick)
      await update($, mood, (m): Mood => ({ ...m, mode: ok ? 'happy' : 'sad', tool: undefined, until: now + SHOW })).catch(() => {})
      await say($, pick(ok ? quotes.happy : quotes.sad))
    }
    return next(e)
  })

  // Yazı kutusunun yanı (buddy'nin yeri)
  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    if ((await read($, hidden)) || (await read($, panel)) || e.props.maxColumns < 9) return next(e)
    const { Box, Text, Client } = $.ui.resolve(e) as any
    const t = await read($, tick)
    const m = settle(await read($, mood), t)
    const b = await read($, bubble)
    const sleeping = !e.props.isWorking && asleep(m, t)
    const busy = e.props.isWorking || m.mode === 'working' || m.mode === 'thinking'
    const text = sleeping ? ZZZ[Math.floor(t / 2) % ZZZ.length]! : m.mode === 'working' && m.tool ? `${m.tool}...` : b && t < b.until ? b.text : null
    const fading = sleeping || (m.mode !== 'working' && b !== null && b.until - t <= FADE)

    return (
      <Box width={9} height={3}>
        {/* bir satır yukarıda süzülür */}
        <Box position="absolute" bottom={1} right={0}>
          <Client key="clawd" module="./sprite.tsx" props={{ mode: sleeping ? 'sleep' : m.mode, busy, tool: m.tool ?? '' }} />
        </Box>
        {text !== null && (
          <Box position="absolute" anchor="above" right={0} width={Math.min(text.length, 30) + 4} borderStyle="round" borderDimColor paddingX={1}>
            <Text dimColor={fading}>{text.slice(0, 60)}</Text>
          </Box>
        )}
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Client } = $.ui.resolve(e) as any
    const t = await read($, tick)
    const m = settle(await read($, mood), t)
    const b = await read($, bubble)
    const sleeping = asleep(m, t)
    const busy = m.mode === 'working' || m.mode === 'thinking'
    const text = sleeping ? ZZZ[Math.floor(t / 2) % ZZZ.length]! : m.mode === 'working' && m.tool ? `${m.tool}...` : b && t < b.until ? b.text : null
    const fading = sleeping || (m.mode !== 'working' && b !== null && b.until - t <= FADE)

    return (
      <Box flexDirection="column" alignItems="center" paddingTop={1}>
        <Client key="clawd-pane" module="./sprite.tsx" props={{ mode: sleeping ? 'sleep' : m.mode, busy, tool: m.tool ?? '' }} />
        <Box marginTop={1}>
          <Text dimColor={text === null || fading}>{text ?? quotes.idle[Math.floor(t / 16) % quotes.idle.length]}</Text>
        </Box>
        {m.tools > 0 && <Text dimColor>bu turda {m.tools} araç</Text>}
      </Box>
    )
  })
}
