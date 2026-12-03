// Clawd'un lafları: kullanıcının düzenlediği dosya, onun biçimi ve okuyucusu

export type Quotes = { idle: string[]; happy: string[]; sad: string[]; night: string[]; morning: string[] }
export type Parsed = { ok: true; quotes: Quotes } | { ok: false; line: number; why: string }

export const MAX = 60 // balon bundan uzununu kesiyor

// Bölüm adları (şapkalı ya da şapkasız yazılabilir)
const SECTIONS: Record<string, keyof Quotes> = {
  'boşta': 'idle', 'bosta': 'idle',
  'mutlu': 'happy',
  'üzgün': 'sad', 'uzgun': 'sad',
  'gece': 'night',
  'sabah': 'morning',
}

// Dosya bozuksa Clawd bunlarla idare eder
export const BROKEN: Quotes = {
  idle: ["I wish the quotes file format wasn't broken.", 'Laf dosyam bozulmuş...', 'Özdevimsiz bekliyorum.'],
  happy: ['Bitti!'],
  sad: ['Hmm, olmadı.'],
  night: [],
  morning: [],
}

export const DEFAULT_FILE = `# Clawd'un lafları
#
# Bu dosyayı istediğin gibi düzenleyebilirsin. Kaydettikten sonra Claude Code'da
# '/clawd laflar' yaz, Clawd yeni lafları okur (yeni oturumda kendiliğinden okur).
#
# Kurallar:
#   - '#' ile başlayan satırlar yorumdur, boş satırlar atlanır.
#   - Üç bölüm şart: [boşta], [mutlu], [üzgün]. Üçü de olmalı ve en az bir laf içermeli.
#   - İki bölüm isteğe bağlı: [gece], [sabah]. İstersen silebilir ya da boş bırakabilirsin.
#   - Bölüm başlığının altındaki her satır bir laftır, en fazla ${MAX} karakter.
#
# [boşta]: Clawd boşken 30 saniyede bir söyler.
# [mutlu]: Claude bir işi bitirince söyler.
# [üzgün]: bir şey ters gidince söyler.
# [gece]: gece 00:00 ile 06:00 arası boştayken arada bir söyler.
# [sabah]: sabah 06:00 ile 12:00 arası seni ilk gördüğünde, günde bir kez söyler.
#
# Biçim bozulursa Clawd birkaç yedek lafla idare eder ve sana nerede bozulduğunu söyler.
# Dosyayı silersen bir sonraki açılışta bu hali geri gelir.

[boşta]
Özdevimsiz bekliyorum.
Hâlâ buradayım.
KiB mi KB mi...
Ctrl+J'ye bastın mı hiç?
1024 gram meyve alalım.
Durağanım ama mutluyum.
Hüseyin hoca bakmasın.
Goroutine olsam uyumazdım.
Elden Ring mi girsek?
Ben de bir sistemciyim.
Aklım başıma geeldi...
Benim PID kaç acaba?
Turuncuyum diye mi böyle?
helo
Bunu C ile de yapardım, Rust'la yeniden yazardım.
Fade to Black açsana.
Ne düşünüyordum ben ya?
Bi şey diyecektim de neyse...

[mutlu]
Taamamdır!
Bitti!
Ayıklayı eyledim.
İşbu iş bitmiştir.
Onarıldı, onulmaz değilmiş.
İki saniyede hallettim(!)
O kadar da mal değilmişim.

[üzgün]
Onulmaz bir şey oldu...
Hmm, olmadı.
Bir dakika, toparlıyorum.
Haydaaaaaa...
Az önce çok emindim.
Amaan neyse ya.
Bu kadar da olmaz ama ya.
E ben nereden bileyim ya?
Yarabbi şükür dayı!

[gece]
Yat artık la.

[sabah]
Günaydın!
`

export function parse(text: string): Parsed {
  const quotes: Quotes = { idle: [], happy: [], sad: [], night: [], morning: [] }
  const seen = new Set<keyof Quotes>()
  let section: keyof Quotes | null = null
  const lines = text.replace(/^﻿/, '').split(/\r?\n/)

  for (let i = 0; i < lines.length; i++) {
    const n = i + 1
    const line = lines[i]!.trim()
    if (line === '' || line.startsWith('#')) continue

    const head = /^\[(.*)\]$/.exec(line)
    if (head) {
      const name = head[1]!.trim().toLocaleLowerCase('tr')
      const key = SECTIONS[name]
      if (!key) return { ok: false, line: n, why: `bilinmeyen bölüm [${head[1]}]` }
      section = key
      seen.add(key)
      continue
    }
    if (section === null) return { ok: false, line: n, why: 'laf bir bölüm başlığından önce geliyor' }
    if ([...line].length > MAX) return { ok: false, line: n, why: `laf ${MAX} karakterden uzun` }
    quotes[section].push(line)
  }

  for (const [name, key] of [['boşta', 'idle'], ['mutlu', 'happy'], ['üzgün', 'sad']] as const) {
    if (!seen.has(key)) return { ok: false, line: 0, why: `[${name}] bölümü yok` }
    if (quotes[key].length === 0) return { ok: false, line: 0, why: `[${name}] bölümü boş` }
  }
  return { ok: true, quotes }
}

export function describe(p: Parsed): string {
  if (p.ok) return `${p.quotes.idle.length} boşta, ${p.quotes.happy.length} mutlu, ${p.quotes.sad.length} üzgün, ${p.quotes.night.length} gece, ${p.quotes.morning.length} sabah lafı`
  return p.line > 0 ? `${p.line}. satır: ${p.why}` : p.why
}
