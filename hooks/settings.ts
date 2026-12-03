// The optional [settings] section of the quotes file: one "name = value" per line.

// A time-of-day range in minutes since midnight; `from > to` wraps past midnight
export type Range = { from: number; to: number }

export type Settings = {
  sleepMs: number | null // null: never sleeps
  idleEveryMs: number // a new idle quote this long after the last one started
  bubbleMs: number // how long a bubble stays
  night: Range | null // null: no night quotes
  morning: Range | null // null: no good morning
  nightShare: number // 0 to 1: how many idle quotes come from [night] at night
  poses: boolean // keyboard and pen while tools run
  timeZone: string | null // null: the computer's own
}

export const DEFAULT_SETTINGS: Settings = {
  sleepMs: 25 * 60 * 1000,
  idleEveryMs: 30 * 1000,
  bubbleMs: 10 * 1000,
  night: { from: 0, to: 6 * 60 },
  morning: { from: 6 * 60, to: 12 * 60 },
  nightShare: 0.5,
  poses: true,
  timeZone: null,
}

// What a value should look like, for the error message (worded in i18n.ts)
export type Expected = 'duration' | 'durationOrOff' | 'range' | 'percent' | 'onOff' | 'timeZone'

export type SettingProblem =
  | { code: 'noEquals' }
  | { code: 'unknownSetting'; name: string }
  | { code: 'badValue'; name: string; expected: Expected }

const OFF = ['off', 'kapalı', 'kapali']
const ON = ['on', 'açık', 'acik']

// 30s, 25m, 1h (also sn, dk, sa); at least one second
function duration(v: string): number | null {
  const m = /^(\d+(?:\.\d+)?)\s*(s|sn|m|dk|h|sa)$/.exec(v)
  if (!m) return null
  const unit = { s: 1000, sn: 1000, m: 60_000, dk: 60_000, h: 3_600_000, sa: 3_600_000 }[m[2] as 's']
  const ms = Math.round(Number(m[1]) * unit)
  return ms >= 1000 ? ms : null
}

// 00:00-06:00, also 22:00-06:00 across midnight; 24:00 means midnight at the end
function range(v: string): Range | null {
  const m = /^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/.exec(v)
  if (!m) return null
  const [h1, m1, h2, m2] = [m[1], m[2], m[3], m[4]].map(Number) as [number, number, number, number]
  if (h1 > 23 || h2 > 24 || m1 > 59 || m2 > 59 || (h2 === 24 && m2 !== 0)) return null
  const from = h1 * 60 + m1
  const to = (h2 * 60 + m2) % (24 * 60)
  return from === to ? null : { from, to }
}

// 50% or %50
function percent(v: string): number | null {
  const m = /^(?:(\d+(?:\.\d+)?)\s*%|%\s*(\d+(?:\.\d+)?))$/.exec(v)
  if (!m) return null
  const n = Number(m[1] ?? m[2])
  return n <= 100 ? n / 100 : null
}

function timeZone(v: string): string | null {
  try {
    return new Intl.DateTimeFormat('en-US', { timeZone: v }).resolvedOptions().timeZone
  } catch {
    return null
  }
}

// Applies one "name = value" line to `s`; answers what is wrong with it, if anything
export function applySetting(line: string, s: Settings): SettingProblem | null {
  line = line.replace(/\s+#.*$/, '') // a comment may follow the value
  const eq = line.indexOf('=')
  if (eq < 0) return { code: 'noEquals' }
  const name = line.slice(0, eq).trim().toLowerCase()
  const raw = line.slice(eq + 1).trim()
  const v = raw.toLocaleLowerCase('tr')
  const bad = (expected: Expected): SettingProblem => ({ code: 'badValue', name, expected })
  const off = OFF.includes(v)

  switch (name) {
    case 'sleep': {
      const ms = off ? null : duration(v)
      if (!off && ms === null) return bad('durationOrOff')
      s.sleepMs = ms
      return null
    }
    case 'idle-every':
    case 'bubble': {
      const ms = duration(v)
      if (ms === null) return bad('duration')
      if (name === 'bubble') s.bubbleMs = ms
      else s.idleEveryMs = ms
      return null
    }
    case 'night':
    case 'morning': {
      const r = off ? null : range(v)
      if (!off && r === null) return bad('range')
      if (name === 'night') s.night = r
      else s.morning = r
      return null
    }
    case 'night-share': {
      const p = percent(v)
      if (p === null) return bad('percent')
      s.nightShare = p
      return null
    }
    case 'poses': {
      if (!off && !ON.includes(v)) return bad('onOff')
      s.poses = !off
      return null
    }
    case 'timezone': {
      if (v === 'system' || v === 'sistem') { s.timeZone = null; return null }
      const tz = timeZone(raw)
      if (tz === null) return bad('timeZone')
      s.timeZone = tz
      return null
    }
    default:
      return { code: 'unknownSetting', name }
  }
}

// Is a time of day (minutes since midnight) inside a range?
export function inRange(r: Range, minutes: number): boolean {
  return r.from < r.to ? minutes >= r.from && minutes < r.to : minutes >= r.from || minutes < r.to
}

// The time of day and the date of an instant, in a time zone (null: the computer's own)
export function clockAt(ms: number, tz: string | null): { minutes: number; day: string } {
  if (tz === null) {
    const d = new Date(ms)
    return { minutes: d.getHours() * 60 + d.getMinutes(), day: `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}` }
  }
  const parts: Record<string, string> = {}
  const f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' })
  for (const p of f.formatToParts(new Date(ms))) parts[p.type] = p.value
  return { minutes: Number(parts.hour) * 60 + Number(parts.minute), day: `${parts.year}-${parts.month}-${parts.day}` }
}
