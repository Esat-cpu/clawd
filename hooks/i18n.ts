// Every string Clawd shows, in English and Turkish, and how the language is picked.

import type { Quotes } from './quotes'
import type { Expected, SettingProblem } from './settings'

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
  let value = values.map(v => (v ?? '').trim()).find(v => v !== '')
  if (value === undefined) {
    // Windows usually sets none of these; ask the runtime for the system's locale
    try { value = Intl.DateTimeFormat().resolvedOptions().locale } catch { return 'en' }
  }
  return value.split(':')[0]!.toLowerCase().startsWith('tr') ? 'tr' : 'en'
}

// The one quotes file, in ~/.claude, whatever the language
export const FILE_NAME = 'clawd-quotes.txt'

// Section names. The English ones are the headers in the files Clawd writes; the Turkish
// ones sit above them as comments, and are read as headers too.
export const SECTION_NAMES: Record<Lang, Record<keyof Quotes, string>> = {
  en: { idle: 'idle', happy: 'happy', sad: 'sad', night: 'night', morning: 'morning' },
  tr: { idle: 'boşta', happy: 'mutlu', sad: 'üzgün', night: 'gece', morning: 'sabah' },
}

export type Strings = {
  command: string
  hidden: string
  shown: string
  muted: string
  talking: string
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
  missingSection: (en: string, tr: string) => string
  emptySection: (en: string, tr: string) => string
  toolsThisTurn: (n: number) => string
  langWritten: (path: string, which: Lang, backup: string | null) => string
  langFailed: (path: string) => string
  setting: (p: SettingProblem) => string
}

const EXPECTED: Record<Lang, Record<Expected, string>> = {
  en: {
    duration: 'a time like 30s, 25m or 1h',
    durationOrOff: 'a time like 30s, 25m or 1h, or off',
    range: 'hours like 00:00-06:00, or off',
    percent: 'a percentage like 50%',
    onOff: 'on or off',
    timeZone: 'a time zone like Europe/Istanbul, or system',
  },
  tr: {
    duration: '30s, 25m ya da 1h gibi bir süre',
    durationOrOff: '30s, 25m ya da 1h gibi bir süre ya da off',
    range: '00:00-06:00 gibi bir saat aralığı ya da off',
    percent: '%50 gibi bir yüzde',
    onOff: 'on ya da off',
    timeZone: 'Europe/Istanbul gibi bir saat dilimi ya da system',
  },
}

export const STRINGS: Record<Lang, Strings> = {
  en: {
    command: "Hide or show Clawd; '/clawd panel': side pane; '/clawd shutup': no more speech bubbles; '/clawd talk': bubbles back; '/clawd quotes': reload the quotes file; '/clawd lang-en' or '/clawd lang-tr': reset it to English or Turkish quotes",
    hidden: 'Clawd is hiding. Type /clawd to bring him back.',
    shown: 'Clawd is back.',
    muted: 'Clawd is quiet now. Type /clawd talk to let him speak again.',
    talking: 'Clawd is talking again.',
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
    missingSection: en => `section [${en}] is missing`,
    emptySection: en => `section [${en}] is empty`,
    toolsThisTurn: n => `${n} tool${n === 1 ? '' : 's'} this turn`,
    langWritten: (path, which, backup) => `Quotes file: ${path}\nReset to the default ${which === 'tr' ? 'Turkish' : 'English'} quotes.${backup ? ` The old file is saved as ${backup}.` : ''}`,
    langFailed: path => `Quotes file: ${path}\nCould not reset it, so it was left as it is.`,
    setting: p =>
      p.code === 'noEquals' ? 'a setting is written as "name = value"'
      : p.code === 'unknownSetting' ? `unknown setting "${p.name}"`
      : `"${p.name}" should be ${EXPECTED.en[p.expected]}`,
  },
  tr: {
    command: "Clawd'u gizle/göster; '/clawd panel': yan panel; '/clawd shutup': balonları kapatır; '/clawd talk': balonları geri açar; '/clawd laflar': laf dosyasını yeniden okur; '/clawd lang-tr' ya da '/clawd lang-en': dosyayı Türkçe ya da İngilizce varsayılanlara döndürür",
    hidden: 'Clawd saklandı. Geri getirmek için /clawd',
    shown: 'Clawd geri geldi.',
    muted: 'Clawd sustu. Tekrar konuşturmak için /clawd talk',
    talking: 'Clawd yine konuşuyor.',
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
    missingSection: (en, tr) => `[${en}] (${tr}) bölümü yok`,
    emptySection: (en, tr) => `[${en}] (${tr}) bölümü boş`,
    toolsThisTurn: n => `bu turda ${n} araç`,
    langWritten: (path, which, backup) => `Laf dosyası: ${path}\nVarsayılan ${which === 'tr' ? 'Türkçe' : 'İngilizce'} laflar yazıldı.${backup ? ` Eski dosya ${backup} olarak saklandı.` : ''}`,
    langFailed: path => `Laf dosyası: ${path}\nSıfırlanamadı, o yüzden dosyaya dokunulmadı.`,
    setting: p =>
      p.code === 'noEquals' ? 'ayar "ad = değer" biçiminde yazılır'
      : p.code === 'unknownSetting' ? `bilinmeyen ayar "${p.name}"`
      : `"${p.name}" için ${EXPECTED.tr[p.expected]} yazılmalı`,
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
# '/clawd lang-en' or '/clawd lang-tr' puts back the English or Turkish defaults
# (the current file is kept as clawd-quotes.txt.bak first).
#
# Rules:
#   - Lines starting with '#' are comments, empty lines are skipped.
#   - Three sections are required: [idle], [happy], [sad]. Each needs at least one quote.
#   - Two sections are optional: [night], [morning]. Delete them or leave them empty if you like.
#   - Every line under a section header is one quote, at most ${max} characters.
#   - The comment above each header is its Turkish name, which works as a header too.
#
# [idle]: said every 30 seconds while Clawd has nothing to do (see [settings] at the end).
# [happy]: said when Claude finishes a job.
# [sad]: said when something goes wrong.
# [night]: mixed in now and then while idle at night (00:00-06:00 unless [settings] says otherwise).
# [morning]: said once a day, the first time Clawd sees you in the morning (06:00-12:00).
#
# If the format breaks, Clawd tells you where and makes do with a few spare quotes.
# Delete this file and it comes back like this on the next start.
#
# These are only a few to start with. Make them yours: add your own jokes and lines.

# [boşta]
[idle]
Still here.
Idle, but happy.
What was I thinking about?
I was going to say something... never mind.

# [mutlu]
[happy]
Done!
Ta-da!
That went well.

# [üzgün]
[sad]
Hmm, that didn't work.
Oh well.
I was so sure a second ago.

# [gece]
[night]
Go to bed already.

# [sabah]
[morning]
Good morning!

# [ayarlar]
[settings]
# How Clawd behaves. Delete a line to get its default back.
#
# Asleep after this long without you typing anything (30s, 25m, 1h), or off
sleep = 25m
# A new idle quote this often
idle-every = 30s
# How long a speech bubble stays
bubble = 10s
# When [night] quotes come (can cross midnight, like 22:00-06:00), or off
night = 00:00-06:00
# When the once-a-day [morning] quote comes, or off
morning = 06:00-12:00
# How many of the idle quotes come from [night] at night
night-share = 50%
# What Clawd does while Claude works (typing, writing, reading, searching): on or off
poses = on
# The clock Clawd goes by: system (this computer's), or a zone like America/New_York
timezone = system
`,
  tr: max => `# Clawd'un lafları
#
# Bu dosyayı istediğin gibi düzenleyebilirsin. Kaydettikten sonra Claude Code'da
# '/clawd laflar' yaz, Clawd yeni lafları okur (yeni oturumda kendiliğinden okur).
# '/clawd lang-tr' ya da '/clawd lang-en' Türkçe ya da İngilizce varsayılanları geri
# yazar (önce şu anki dosyayı clawd-quotes.txt.bak olarak saklar).
#
# Kurallar:
#   - '#' ile başlayan satırlar yorumdur, boş satırlar atlanır.
#   - Üç bölüm şart: [idle] (boşta), [happy] (mutlu), [sad] (üzgün). Üçü de olmalı
#     ve en az bir laf içermeli.
#   - İki bölüm isteğe bağlı: [night] (gece), [morning] (sabah). İstersen silebilir
#     ya da boş bırakabilirsin.
#   - Bölüm başlığının altındaki her satır bir laftır, en fazla ${max} karakter.
#   - Her başlığın üstündeki yorum onun Türkçe adı. Başlık olarak onu da yazabilirsin.
#
# [idle]: Clawd boşken 30 saniyede bir söyler (sondaki [settings] bölümüne bak).
# [happy]: Claude bir işi bitirince söyler.
# [sad]: bir şey ters gidince söyler.
# [night]: gece boştayken arada bir söyler ([settings] başka demedikçe 00:00-06:00).
# [morning]: sabah seni ilk gördüğünde, günde bir kez söyler (06:00-12:00).
#
# Biçim bozulursa Clawd birkaç yedek lafla idare eder ve sana nerede bozulduğunu söyler.
# Dosyayı silersen bir sonraki açılışta bu hali geri gelir.

# [boşta]
[idle]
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

# [mutlu]
[happy]
Taamamdır!
Bitti!
Ayıklayı eyledim.
İşbu iş bitmiştir.
Onarıldı, onulmaz değilmiş.
İki saniyede hallettim(!)
O kadar da mal değilmişim.

# [üzgün]
[sad]
Onulmaz bir şey oldu...
Hmm, olmadı.
Bir dakika, toparlıyorum.
Haydaaaaaa...
Az önce çok emindim.
Amaan neyse ya.
Bu kadar da olmaz ama ya.
E ben nereden bileyim ya?
Yarabbi şükür dayı!

# [gece]
[night]
Yat artık la.

# [sabah]
[morning]
Günaydın!

# [ayarlar]
[settings]
# Clawd'un davranışı. Bir satırı silersen o ayar varsayılanına döner.
#
# Bu kadar süre bir şey yazmazsan uyur (30s, 25m, 1h), ya da off
sleep = 25m
# Boştayken bu sıklıkla laf atar
idle-every = 30s
# Konuşma balonu bu kadar ekranda kalır
bubble = 10s
# [night] laflarının saatleri (22:00-06:00 gibi gece yarısını aşabilir), ya da off
night = 00:00-06:00
# Günde bir kezlik [morning] lafının saatleri, ya da off
morning = 06:00-12:00
# Gece saatlerinde boşta laflarının ne kadarı [night]'tan gelsin
night-share = 50%
# Claude çalışırken Clawd'un pozları (klavye, kalem, okuma, arama): on ya da off
poses = on
# Clawd'un baktığı saat: system (bu bilgisayarınki) ya da Europe/Istanbul gibi bir saat dilimi
timezone = system
`,
}
