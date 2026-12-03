// Every string Clawd shows, in English and Turkish, and how the language is picked.

import type { Quotes } from './quotes'

export type Lang = 'en' | 'tr'

// The language the system's locale asks for: Turkish when it starts with "tr", else English.
// Same order as gettext: LANGUAGE, LC_ALL, LC_MESSAGES, LANG.
// (The engine wants each variable named literally, so it can list what a mod reads.)
export async function detectLang($: any): Promise<Lang> {
  const none = () => undefined
  const values: (string | undefined)[] = [
    await $.env.get('LANGUAGE').catch(none),
    await $.env.get('LC_ALL').catch(none),
    await $.env.get('LC_MESSAGES').catch(none),
    await $.env.get('LANG').catch(none),
  ]
  const value = values.map(v => (v ?? '').trim()).find(v => v !== '')
  if (value === undefined) return 'en'
  return value.split(':')[0]!.toLowerCase().startsWith('tr') ? 'tr' : 'en'
}

// Where the quotes file lives, by language (the other one is read too if it is the only one there)
export const FILE_NAME: Record<Lang, string> = { en: 'clawd-quotes.txt', tr: 'clawd-laflar.txt' }

// Section names in the quotes file, in the language they are written in
export const SECTION_NAMES: Record<Lang, Record<keyof Quotes, string>> = {
  en: { idle: 'idle', happy: 'happy', sad: 'sad', night: 'night', morning: 'morning' },
  tr: { idle: 'boşta', happy: 'mutlu', sad: 'üzgün', night: 'gece', morning: 'sabah' },
}

export type Strings = {
  command: string
  hidden: string
  shown: string
  paneOpen: string
  paneClosed: string
  quotesOk: (path: string, summary: string) => string
  quotesBroken: (path: string, why: string) => string
  toastBroken: (why: string) => string
  unreadable: string
  summary: (q: Quotes) => string
  atLine: (line: number, why: string) => string
  unknownSection: (name: string) => string
  beforeSection: string
  tooLong: (max: number) => string
  missingSection: (name: string) => string
  emptySection: (name: string) => string
  toolsThisTurn: (n: number) => string
}

export const STRINGS: Record<Lang, Strings> = {
  en: {
    command: "Hide or show Clawd; '/clawd panel' opens or closes the side pane; '/clawd quotes' reloads the quotes file",
    hidden: 'Clawd is hiding. Type /clawd to bring him back.',
    shown: 'Clawd is back.',
    paneOpen: 'Clawd is in the side pane. Type /clawd panel again to close it.',
    paneClosed: 'Pane closed, Clawd is back beside the prompt.',
    quotesOk: (path, summary) => `Quotes file: ${path}\nReloaded: ${summary}.`,
    quotesBroken: (path, why) => `Quotes file: ${path}\nBroken: ${why}. Clawd is making do with a few spare quotes. Fix it and type /clawd quotes again.`,
    toastBroken: why => `Clawd: the quotes file is broken (${why})`,
    unreadable: 'the file could not be read',
    summary: q => `${q.idle.length} idle, ${q.happy.length} happy, ${q.sad.length} sad, ${q.night.length} night, ${q.morning.length} morning quotes`,
    atLine: (line, why) => `line ${line}: ${why}`,
    unknownSection: name => `unknown section [${name}]`,
    beforeSection: 'a quote comes before any section header',
    tooLong: max => `quote is longer than ${max} characters`,
    missingSection: name => `section [${name}] is missing`,
    emptySection: name => `section [${name}] is empty`,
    toolsThisTurn: n => `${n} tool${n === 1 ? '' : 's'} this turn`,
  },
  tr: {
    command: "Clawd'u gizle/göster; '/clawd panel' panel halini açar/kapatır; '/clawd laflar' laf dosyasını yeniden okur",
    hidden: 'Clawd saklandı. Geri getirmek için /clawd',
    shown: 'Clawd geri geldi.',
    paneOpen: 'Clawd panel halinde. Kapatmak için tekrar /clawd panel',
    paneClosed: 'Panel kapandı, Clawd yazı kutusunun yanına döndü.',
    quotesOk: (path, summary) => `Laf dosyası: ${path}\nLaflar yeniden okundu: ${summary}.`,
    quotesBroken: (path, why) => `Laf dosyası: ${path}\nBozuk: ${why}. Clawd şimdilik yedek laflarla idare ediyor. Düzeltince tekrar /clawd laflar yaz.`,
    toastBroken: why => `Clawd: laf dosyası bozuk (${why})`,
    unreadable: 'dosya okunamadı',
    summary: q => `${q.idle.length} boşta, ${q.happy.length} mutlu, ${q.sad.length} üzgün, ${q.night.length} gece, ${q.morning.length} sabah lafı`,
    atLine: (line, why) => `${line}. satır: ${why}`,
    unknownSection: name => `bilinmeyen bölüm [${name}]`,
    beforeSection: 'laf bir bölüm başlığından önce geliyor',
    tooLong: max => `laf ${max} karakterden uzun`,
    missingSection: name => `[${name}] bölümü yok`,
    emptySection: name => `[${name}] bölümü boş`,
    toolsThisTurn: n => `bu turda ${n} araç`,
  },
}

// What Clawd says while the quotes file is broken
export const BROKEN: Record<Lang, Quotes> = {
  en: {
    idle: ["I wish the quotes file format wasn't broken.", 'My quotes file is broken...', 'Still here.'],
    happy: ['Done!'],
    sad: ["Hmm, that didn't work."],
    night: [],
    morning: [],
  },
  tr: {
    idle: ["I wish the quotes file format wasn't broken.", 'Laf dosyam bozulmuş...', 'Özdevimsiz bekliyorum.'],
    happy: ['Bitti!'],
    sad: ['Hmm, olmadı.'],
    night: [],
    morning: [],
  },
}

// The quotes file written on first start, in the system's language
export const DEFAULT_FILE: Record<Lang, (max: number) => string> = {
  en: max => `# Clawd's quotes
#
# Edit this file however you like. After saving, type '/clawd quotes' in
# Claude Code and Clawd reads the new quotes (a new session reads them by itself).
#
# Rules:
#   - Lines starting with '#' are comments, empty lines are skipped.
#   - Three sections are required: [idle], [happy], [sad]. Each needs at least one quote.
#   - Two sections are optional: [night], [morning]. Delete them or leave them empty if you like.
#   - Every line under a section header is one quote, at most ${max} characters.
#
# [idle]: said every 30 seconds while Clawd has nothing to do.
# [happy]: said when Claude finishes a job.
# [sad]: said when something goes wrong.
# [night]: mixed in now and then while idle between 00:00 and 06:00.
# [morning]: said once a day, the first time Clawd sees you between 06:00 and 12:00.
#
# If the format breaks, Clawd tells you where and makes do with a few spare quotes.
# Delete this file and it comes back like this on the next start.
#
# These are only a few to start with. Make them yours: add your own jokes and lines.

[idle]
Still here.
Idle, but happy.
What was I thinking about?
I was going to say something... never mind.

[happy]
Done!
Ta-da!
That went well.

[sad]
Hmm, that didn't work.
Oh well.
I was so sure a second ago.

[night]
Go to bed already.

[morning]
Good morning!
`,
  tr: max => `# Clawd'un lafları
#
# Bu dosyayı istediğin gibi düzenleyebilirsin. Kaydettikten sonra Claude Code'da
# '/clawd laflar' yaz, Clawd yeni lafları okur (yeni oturumda kendiliğinden okur).
#
# Kurallar:
#   - '#' ile başlayan satırlar yorumdur, boş satırlar atlanır.
#   - Üç bölüm şart: [boşta], [mutlu], [üzgün]. Üçü de olmalı ve en az bir laf içermeli.
#   - İki bölüm isteğe bağlı: [gece], [sabah]. İstersen silebilir ya da boş bırakabilirsin.
#   - Bölüm başlığının altındaki her satır bir laftır, en fazla ${max} karakter.
#   - Bölüm adlarını İngilizce de yazabilirsin: [idle], [happy], [sad], [night], [morning].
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
`,
}
