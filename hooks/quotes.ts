// Clawd's quotes: the user-editable file's format and its parser.

import { SECTION_NAMES, STRINGS } from './i18n'
import type { Lang } from './i18n'
import { DEFAULT_SETTINGS, applySetting } from './settings'
import type { SettingProblem, Settings } from './settings'

export type Quotes = { idle: string[]; happy: string[]; sad: string[]; night: string[]; morning: string[] }

// Why a file did not parse, in neither language yet: describe() words it
export type Problem =
  | { code: 'unknown'; name: string }
  | { code: 'before' }
  | { code: 'long' }
  | { code: 'missing'; section: keyof Quotes }
  | { code: 'empty'; section: keyof Quotes }
  | { code: 'unreadable' }
  | { code: 'setting'; setting: SettingProblem }

export type Parsed = { ok: true; quotes: Quotes; settings: Settings } | { ok: false; line: number; problem: Problem }

export const MAX = 60 // the bubble cuts anything longer

const REQUIRED = ['idle', 'happy', 'sad'] as const

// Section headers in either language; Turkish ones also without diacritics
const SECTIONS: Record<string, keyof Quotes> = {}
for (const lang of ['en', 'tr'] as const) {
  for (const [key, name] of Object.entries(SECTION_NAMES[lang])) SECTIONS[name] = key as keyof Quotes
}
Object.assign(SECTIONS, { bosta: 'idle', uzgun: 'sad' })

// The settings section, named apart from the quote sections
const SETTINGS_NAMES = ['settings', 'ayarlar']

export function parse(text: string): Parsed {
  const quotes: Quotes = { idle: [], happy: [], sad: [], night: [], morning: [] }
  const settings: Settings = { ...DEFAULT_SETTINGS }
  const seen = new Set<keyof Quotes>()
  let section: keyof Quotes | 'settings' | null = null
  const lines = text.replace(/^﻿/, '').split(/\r?\n/)

  for (let i = 0; i < lines.length; i++) {
    const n = i + 1
    const line = lines[i]!.trim()
    if (line === '' || line.startsWith('#')) continue

    const head = /^\[(.*)\]$/.exec(line)
    if (head) {
      const raw = head[1]!.trim()
      if (SETTINGS_NAMES.includes(raw.toLocaleLowerCase('tr'))) { section = 'settings'; continue }
      const key = SECTIONS[raw.toLocaleLowerCase('tr')] ?? SECTIONS[raw.toLowerCase()]
      if (!key) return { ok: false, line: n, problem: { code: 'unknown', name: head[1]! } }
      section = key
      seen.add(key)
      continue
    }
    if (section === null) return { ok: false, line: n, problem: { code: 'before' } }
    if (section === 'settings') {
      const problem = applySetting(line, settings)
      if (problem) return { ok: false, line: n, problem: { code: 'setting', setting: problem } }
      continue
    }
    if ([...line].length > MAX) return { ok: false, line: n, problem: { code: 'long' } }
    quotes[section].push(line)
  }

  for (const key of REQUIRED) {
    if (!seen.has(key)) return { ok: false, line: 0, problem: { code: 'missing', section: key } }
    if (quotes[key].length === 0) return { ok: false, line: 0, problem: { code: 'empty', section: key } }
  }
  return { ok: true, quotes, settings }
}

// A parse result in words: what was read, or what is wrong and where
export function describe(p: Parsed, lang: Lang): string {
  const s = STRINGS[lang]
  if (p.ok) return s.summary(p.quotes)
  const pr = p.problem
  const why =
    pr.code === 'unknown' ? s.unknownSection(pr.name)
    : pr.code === 'before' ? s.beforeSection
    : pr.code === 'long' ? s.tooLong(MAX)
    : pr.code === 'missing' ? s.missingSection(SECTION_NAMES.en[pr.section], SECTION_NAMES.tr[pr.section])
    : pr.code === 'empty' ? s.emptySection(SECTION_NAMES.en[pr.section], SECTION_NAMES.tr[pr.section])
    : pr.code === 'setting' ? s.setting(pr.setting)
    : s.unreadable
  return p.line > 0 ? s.atLine(p.line, why) : why
}
