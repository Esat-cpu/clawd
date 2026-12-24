import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Bubble, Mood } from '../types'
import { BROKEN, DEFAULT_FILE, FILE_NAME, STRINGS, detectLang } from './i18n'
import type { Lang } from './i18n'
import { MAX, describe, parse } from './quotes'
import type { Parsed, Quotes } from './quotes'
import { DEFAULT_SETTINGS, clockAt, inRange } from './settings'
import type { Settings } from './settings'

const mood = atom({ plugin: 'clawd', key: 'mood' } as const, { mode: 'idle', tools: 0 } as Mood, { shape: 'mood-1' })
const tick = atom({ plugin: 'clawd', key: 'tick' } as const, 0, { shape: 'tick-1' })
const bubble = atom({ plugin: 'clawd', key: 'bubble' } as const, null as Bubble | null, { shape: 'bubble-1' })
const hidden = atom({ plugin: 'clawd', key: 'hidden' } as const, false, { shape: 'hidden-1' })
const muted = atom({ plugin: 'clawd', key: 'muted' } as const, false, { shape: 'muted-1' })
const panel = atom({ plugin: 'clawd', key: 'panel' } as const, false, { shape: 'panel-1' })

const PANE = 'clawd'
const PANE_OPEN = { id: PANE, title: 'Clawd', columns: 24, rows: 7 }

const TICK_MS = 500
const MIN_POSE_MS = 2000 // a tool's pose shows at least this long, even for a tool that ends at once
const FADE = 6 // a bubble dims for its last ~3 s
const ZZZ = ['z  ', 'zZ ', 'zZz']

// The language Clawd speaks, from the system's locale (set at session start)
let lang: Lang = 'en'
const t$ = () => STRINGS[lang]

// The tick of the last activity. Kept in the module's own variables, not asked of
// the engine, because it runs on every key press and must not slow typing down.
let now = 0 // the clock's latest tick
let seen = 0
let dozing = false // asleep at the last tick

// The pose on screen: which tool call it belongs to (the turn's tool count when it started)
// and when its minimum time is up (clock milliseconds). Only the newest call's pose shows:
// an older call ending later never brings its pose back.
let poseEnd = 0
let turnSeq = 0 // counts main turns, so a delayed 'done' never lands on a newer turn

// The user's [settings] (defaults while the file is broken), and times in ticks
let settings: Settings = DEFAULT_SETTINGS
const ticks = (ms: number) => Math.max(1, Math.round(ms / TICK_MS))

// Idle and nothing has happened for a long time (never, with sleep = off)
const asleep = (m: Mood, t: number) => settings.sleepMs !== null && m.mode === 'idle' && t - seen >= ticks(settings.sleepMs)

// Typing, sending, or Claude working wakes Clawd up
function stir() {
  seen = now
}

// Happy and sad wear off by themselves
function settle(m: Mood, t: number): Mood {
  return (m.mode === 'happy' || m.mode === 'sad') && t >= (m.until ?? 0) ? { ...m, mode: 'idle' } : m
}

const pick = (list: string[]): string => list[Math.floor(Math.random() * list.length)] ?? ''

// Time of day, in the zone [settings] names: at night some idle quotes come from [night];
// in the morning the first one comes from [morning]
let greeted: unknown = null // the day Clawd last said good morning (a copy of the stored value)

async function idleLine($: any): Promise<string> {
  const { minutes, day } = clockAt(await $.clock.now(), settings.timeZone)
  if (settings.morning && inRange(settings.morning, minutes) && quotes.morning.length > 0 && greeted !== day) {
    // Once a day, across sessions too. The day is kept in $.store, but the copy in
    // memory is checked first, so the store is read at most once a session.
    const today = day
    greeted = await $.store.get('greeted').catch(() => today)
    if (greeted !== today) {
      greeted = today
      await $.store.set('greeted', today).catch(() => {})
      return pick(quotes.morning)
    }
  }
  if (settings.night && inRange(settings.night, minutes) && quotes.night.length > 0 && Math.random() < settings.nightShare) return pick(quotes.night)
  return pick(quotes.idle)
}

// The quotes, read from ~/.claude/clawd-quotes.txt. Its first content follows the system's
// language; after that it is the user's, and only '/clawd lang-en' or '/clawd lang-tr' rewrites it.
let quotes: Quotes = BROKEN.en
let status: Parsed | null = null
let file = ''

async function quotesFile($: any): Promise<string> {
  if (file) return file
  // Windows usually has no HOME; the home folder is USERPROFILE there
  const none = () => undefined
  const home = ((await $.env.get('HOME').catch(none)) ?? '').trim()
    || ((await $.env.get('USERPROFILE').catch(none)) ?? '').trim()
  file = `${home.replace(/[\\/]+$/, '')}/.claude/${FILE_NAME}`
  return file
}

// Puts one language's default quotes in the file, after copying the current file to .bak.
// If the current file exists but cannot be backed up, it is left alone.
async function resetQuotes($: any, which: Lang): Promise<string> {
  const path = await quotesFile($)
  const backup = `${path}.bak`
  let old: string | null = null
  try { old = await $.fs.read(path) } catch {
    if (await $.fs.exists(path).catch(() => true)) return t$().langFailed(path)
  }
  if (old !== null) {
    try { await $.fs.write(backup, old) } catch { return t$().langFailed(path) }
  }
  await $.fs.write(path, DEFAULT_FILE[which](MAX))
  await loadQuotes($, false)
  return t$().langWritten(path, which, old !== null ? backup : null)
}

// Reads the file; writes the default one if there is none. A broken file means spare quotes.
// Runs only at session start and on '/clawd quotes': nothing watches the file in between.
async function loadQuotes($: any, warn: boolean) {
  const path = await quotesFile($)
  let text: string | null = null
  try { text = await $.fs.read(path) } catch {
    // Missing: create it. There but unreadable: leave it alone.
    if (!(await $.fs.exists(path).catch(() => true))) {
      text = DEFAULT_FILE[lang](MAX)
      await $.fs.write(path, text).catch(() => {})
    }
  }
  status = text === null ? { ok: false, line: 0, problem: { code: 'unreadable' } } : parse(text)
  quotes = status.ok ? status.quotes : BROKEN[lang]
  settings = status.ok ? status.settings : DEFAULT_SETTINGS
  if (warn && !status.ok) await $.ui.toast(t$().toastBroken(describe(status, lang))).catch(() => {})
}

async function say($: any, text: string) {
  if (await read($, muted)) return
  const now = await read($, tick)
  await update($, bubble, () => ({ text, until: now + ticks(settings.bubbleMs) })).catch(() => {})
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    lang = await detectLang($)
    file = ''
    await $.command.register({ name: 'clawd', description: t$().command })
    await loadQuotes($, true).catch(() => {})
    // '/clawd shutup' lasts across sessions, until '/clawd talk'
    const quiet = (await $.store.get('muted').catch(() => false)) === true
    await update($, muted, () => quiet)
    now = await read($, tick)
    stir() // a new session starts awake
    if (await read($, panel)) void $.ui.open(PANE_OPEN)
    $.clock.every(TICK_MS, async () => {
      const t = await update($, tick, n => n + 1)
      now = t
      const m = settle(await read($, mood), await read($, tick))
      const b = await read($, bubble)
      const sleeping = asleep(m, t)
      const woke = dozing && !sleeping
      dozing = sleeping
      if (sleeping) return // no quotes while asleep
      if (await read($, muted)) return // told to shut up
      if (woke) { await update($, bubble, () => null); return } // start fresh instead of zZz
      // Idle: a new quote idle-every after the last one started (it shows for bubble)
      if (m.mode === 'idle' && (b === null || t >= b.until - ticks(settings.bubbleMs) + ticks(settings.idleEveryMs))) await say($, await idleLine($))
    })
    return next(e)
  })

  on('command.run', { command: 'clawd' }, async ($, e) => {
    const arg = e.args.trim()
    if (arg === 'lang-tr' || arg === 'lang-en') {
      const text = await resetQuotes($, arg === 'lang-tr' ? 'tr' : 'en').catch(async () => t$().langFailed(await quotesFile($)))
      return { text }
    }
    if (arg === 'shutup' || arg === 'talk') {
      const quiet = arg === 'shutup'
      await update($, muted, () => quiet)
      await update($, bubble, () => null)
      await $.store.set('muted', quiet).catch(() => {})
      return { text: quiet ? t$().muted : t$().talking }
    }
    if (arg === 'quotes' || arg === 'laflar') {
      await loadQuotes($, false).catch(() => {})
      const path = await quotesFile($)
      const summary = status ? describe(status, lang) : t$().unreadable
      return { text: status?.ok ? t$().quotesOk(path, summary) : t$().quotesBroken(path, summary) }
    }
    if (arg === 'panel') {
      if (await read($, panel)) {
        await $.ui.close({ id: PANE })
        await update($, panel, () => false)
        return { text: t$().paneClosed }
      }
      await update($, panel, () => true)
      await $.ui.open(PANE_OPEN)
      return { text: t$().paneOpen }
    }
    const nowHidden = await update($, hidden, h => !h)
    return { text: nowHidden ? t$().hidden : t$().shown }
  })

  // A pane closed by hand (Ctrl+X X) puts Clawd back beside the prompt
  on('ui.close', async ($, e, next) => {
    if (e.id === PANE) await update($, panel, () => false).catch(() => {})
    return next(e)
  })

  // Every key in the prompt box: wakes Clawd without waiting, so typing stays fast
  on('prompt.edit', async ($, e, next) => {
    stir()
    return next(e)
  })

  // Changes without a key: history recall, paste and the like
  on('prompt.change', async ($, e, next) => {
    stir()
    return next(e)
  })

  on('turn.start', async ($, e, next) => {
    stir()
    if (e.agentId === undefined) {
      turnSeq++
      await update($, mood, (): Mood => ({ mode: 'thinking', tools: 0 })).catch(() => {})
    }
    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    const main = (e as any).agentId === undefined
    let n = -1 // this call's place in the turn; -1: not shown
    if (main) {
      const started = await $.clock.now().catch(() => 0)
      const m = await update($, mood, (m): Mood => ({ ...m, mode: 'working', tool: e.tool, tools: m.tools + 1 })).catch(() => null)
      if (m) { n = m.tools; poseEnd = started + MIN_POSE_MS }
    }
    const ran = await next(e)
    if (n >= 0) {
      // The pose stays until its minimum time is up (tools like Edit end in milliseconds),
      // and goes only if it is still this call's: a newer tool's pose is left alone.
      const left = Math.max(0, poseEnd - (await $.clock.now().catch(() => poseEnd)))
      $.clock.after(left, () => update($, mood, (m): Mood => (m.mode === 'working' && m.tools === n ? { ...m, mode: 'thinking', tool: undefined } : m)).catch(() => {}))
    }
    return ran
  }).catch(($, e, next) => next(e)) // if the mascot fails, the tool still runs

  on('turn.complete', async ($, e, next) => {
    if (e.agentId === undefined) {
      stir()
      const ok = e.reason === 'answer'
      const seq = turnSeq
      const done = async () => {
        if (seq !== turnSeq) return // a new turn has started meanwhile
        const now = await read($, tick)
        await update($, mood, (m): Mood => ({ ...m, mode: ok ? 'happy' : 'sad', tool: undefined, until: now + ticks(settings.bubbleMs) })).catch(() => {})
        await say($, pick(ok ? quotes.happy : quotes.sad))
      }
      // A pose still inside its minimum time finishes first; then Clawd is happy or sad
      const left = poseEnd - (await $.clock.now().catch(() => poseEnd))
      if (left > 0 && (await read($, mood)).mode === 'working') $.clock.after(left, () => done().catch(() => {}))
      else await done()
    }
    return next(e)
  })

  // Beside the prompt box (where /buddy used to sit)
  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    if ((await read($, hidden)) || (await read($, panel)) || e.props.maxColumns < 9) return next(e)
    const { Box, Text, Client } = $.ui.resolve(e) as any
    const t = await read($, tick)
    const m = settle(await read($, mood), t)
    const b = await read($, bubble)
    const sleeping = !e.props.isWorking && asleep(m, t)
    const busy = e.props.isWorking || m.mode === 'working' || m.mode === 'thinking'
    const quiet = await read($, muted)
    const text = quiet ? null : sleeping ? ZZZ[Math.floor(t / 2) % ZZZ.length]! : m.mode === 'working' && m.tool ? `${m.tool}...` : b && t < b.until ? b.text : null
    const fading = sleeping || (m.mode !== 'working' && b !== null && b.until - t <= FADE)

    return (
      <Box width={9} height={3}>
        {/* floats one row up */}
        <Box position="absolute" bottom={1} right={0}>
          <Client key="clawd" module="./sprite.tsx" props={{ mode: sleeping ? 'sleep' : m.mode, busy, tool: settings.poses ? m.tool ?? '' : '' }} />
        </Box>
        {text !== null && (
          <Box position="absolute" anchor="above" right={0} width={Math.min(text.length, 30) + 4} borderStyle="round" borderDimColor paddingX={1}>
            <Text dimColor={fading}>{text.slice(0, MAX)}</Text>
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
    const quiet = await read($, muted)
    const text = quiet ? null : sleeping ? ZZZ[Math.floor(t / 2) % ZZZ.length]! : m.mode === 'working' && m.tool ? `${m.tool}...` : b && t < b.until ? b.text : null
    const fading = sleeping || (m.mode !== 'working' && b !== null && b.until - t <= FADE)

    return (
      <Box flexDirection="column" alignItems="center" paddingTop={1}>
        <Client key="clawd-pane" module="./sprite.tsx" props={{ mode: sleeping ? 'sleep' : m.mode, busy, tool: settings.poses ? m.tool ?? '' : '' }} />
        {!quiet && <Box marginTop={1}>
          <Text dimColor={text === null || fading}>{text ?? quotes.idle[Math.floor(t / 16) % quotes.idle.length]}</Text>
        </Box>}
        {!quiet && m.tools > 0 && <Text dimColor>{t$().toolsThisTurn(m.tools)}</Text>}
      </Box>
    )
  })
}
