import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Bubble, Mood } from '../types'

const mood = atom({ plugin: 'clawd', key: 'mood' } as const, { mode: 'idle', tools: 0 } as Mood, { shape: 'mood-1' })
const tick = atom({ plugin: 'clawd', key: 'tick' } as const, 0, { shape: 'tick-1' })
const bubble = atom({ plugin: 'clawd', key: 'bubble' } as const, null as Bubble | null, { shape: 'bubble-1' })
const hidden = atom({ plugin: 'clawd', key: 'hidden' } as const, false, { shape: 'hidden-1' })
const panel = atom({ plugin: 'clawd', key: 'panel' } as const, false, { shape: 'panel-1' })

const PANE = 'clawd'
const PANE_OPEN = { id: PANE, title: 'Clawd', columns: 24, rows: 7 }

const TICK_MS = 500
const SHOW = 20 // balon ~10 sn görünür
const FADE = 6 // son ~3 sn soluklaşır



// Mutlu/üzgün hal süresi dolunca kendiliğinden boşa döner
function settle(m: Mood, t: number): Mood {
  return (m.mode === 'happy' || m.mode === 'sad') && t >= (m.until ?? 0) ? { ...m, mode: 'idle' } : m
}

const pick = (list: string[]): string => list[Math.floor(Math.random() * list.length)] ?? ""
const IDLE = ['Özdevimsiz bekliyorum.', 'Sıkıldım biraz.', 'Hâlâ buradayım.', 'KiB mi KB mi...', "Ctrl+J'ye bastın mı hiç?", '1024 gram meyve alalım.', 'Durağanım ama mutluyum.', 'Hüseyin hoca bakmasın.', 'Goroutine olsam uyumazdım.', 'Elden Ring mi girsek?', 'Ben de bir sistemciyim.', 'Aklım başıma geeldi...', 'Benim PID kaç acaba?', 'Turuncuyum diye mi böyle?', 'helo', 'Bunu C ile de yapardım, Rust\'la yeniden yazardım.', 'Fade to Black açsana.', 'Ne düşünüyordum ben ya?', 'Bi şey diyecektim de neyse...']
const HAPPY = ['Taamamdır!', 'Bitti!', 'Ayıklayı eyledim.', 'İşbu iş bitmiştir.', 'Onarıldı, onulmaz değilmiş.', 'İki saniyede hallettim(!)', 'O kadar da mal değilmişim.']
const SAD = ['Onulmaz bir şey oldu...', 'Hmm, olmadı.', 'Bir dakika, toparlıyorum.', 'Haydaaaaaa...', 'Az önce çok emindim.', 'Amaan neyse ya.', 'Bu kadar da olmaz ama ya.', 'E ben nereden bileyim ya?', 'Yarabbi şükür dayı!']

async function say($: any, text: string) {
  const now = await read($, tick)
  await update($, bubble, () => ({ text, until: now + SHOW })).catch(() => {})
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'clawd', description: "Clawd'u gizle/göster; '/clawd panel' panel halini açar/kapatır" })
    if (await read($, panel)) void $.ui.open(PANE_OPEN)
    $.clock.every(TICK_MS, async () => {
      const t = await update($, tick, n => n + 1)
      const m = settle(await read($, mood), await read($, tick))
      const b = await read($, bubble)
      // Boştayken 30 saniyede bir laf atar (balon 10 sn görünür, 20 sn ara)
      if (m.mode === 'idle' && (b === null || t >= b.until + 40)) await say($, pick(IDLE))
    })
    return next(e)
  })

  on('command.run', { command: 'clawd' }, async ($, e) => {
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

  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) await update($, mood, (): Mood => ({ mode: 'thinking', tools: 0 })).catch(() => {})
    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    const main = (e as any).agentId === undefined
    if (main) await update($, mood, (m): Mood => ({ ...m, mode: 'working', tool: e.tool, tools: m.tools + 1 })).catch(() => {})
    const ran = await next(e)
    if (main) await update($, mood, (m): Mood => ({ ...m, mode: 'thinking', tool: undefined })).catch(() => {})
    return ran
  }).catch(($, e, next) => next(e)) // maskot hata verse de araç çalışmaya devam etsin

  on('turn.complete', async ($, e, next) => {
    if (e.agentId === undefined) {
      const ok = e.reason === 'answer'
      const now = await read($, tick)
      await update($, mood, (m): Mood => ({ ...m, mode: ok ? 'happy' : 'sad', tool: undefined, until: now + SHOW })).catch(() => {})
      await say($, pick(ok ? HAPPY : SAD))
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
    const busy = e.props.isWorking || m.mode === 'working' || m.mode === 'thinking'
    const text = m.mode === 'working' && m.tool ? `${m.tool}...` : b && t < b.until ? b.text : null
    const fading = m.mode !== 'working' && b !== null && b.until - t <= FADE

    return (
      <Box width={9} height={3}>
        {/* bir satır yukarıda süzülür */}
        <Box position="absolute" bottom={1} right={0}>
          <Client key="clawd" module="./sprite.tsx" props={{ mode: m.mode, busy }} />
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
    const busy = m.mode === 'working' || m.mode === 'thinking'
    const text = m.mode === 'working' && m.tool ? `${m.tool}...` : b && t < b.until ? b.text : null
    const fading = m.mode !== 'working' && b !== null && b.until - t <= FADE

    return (
      <Box flexDirection="column" alignItems="center" paddingTop={1}>
        <Client key="clawd-pane" module="./sprite.tsx" props={{ mode: m.mode, busy }} />
        <Box marginTop={1}>
          <Text dimColor={text === null || fading}>{text ?? IDLE[Math.floor(t / 16) % IDLE.length]}</Text>
        </Box>
        {m.tools > 0 && <Text dimColor>bu turda {m.tools} araç</Text>}
      </Box>
    )
  })
}
