import type { ClientModule } from 'claude-code'

// Ekranın kendi saatiyle çalışır: Claude cevap vermiyorken de kıpırdar.
type Props = { mode: string; busy: boolean; tool?: string }

const EYES = { open: '▐▛███▜▌', blink: '▐█████▌', left: '▐▜██▛█▌', right: '▐█▜██▛▌', happy: '▐▀███▀▌', sad: '▐▄███▄▌' }
const BODY = '▝▜█████▛▘'
const LEGS = ['▘▘ ▝▝', '▝▘ ▘▝']
// Edit/Write: sağ el aşağıda, kalem gri kâğıdın üstünde gidip gelir
const WRITING_BODY = '▝▜█████▛▖'
const PAPER = [' ▁▁▁▁▁▁', ' ▁▁▁▁▁'] // kalemden önceki kâğıt
const AFTER = ['', '▁'] // kalemden sonraki kâğıt
const WRITING_TOOLS = ['Edit', 'Write']
const FINE_MS = 125
let posing = false
// Bash: ayaklar yerine gri klavye, kollar sırayla tuşlara iner
const TYPING_BODY = ['▗▜█████▛▘', '▝▜█████▛▖']
const KEYBOARD = '▀▀▀▀▀▀▀'
// boşta dizisi: -1 göz kırpma, 2 sola bakış, 3 sağa bakış, 0 normal
const IDLE_SEQ = [0, 0, 0, 0, 2, 2, 0, 0, -1, 0, 0, 3, 3, 0, 0, 0]

const Sprite: ClientModule<Props, number> = (p, surface) => {
  // İnce saat 125 ms'de bir işler. Normalde yalnızca her 4 vuruşta bir (500 ms) yeniden
  // çizer; araç pozunda her vuruşta çizer ki animasyon yarım saniyeye sığsın.
  posing = p.mode === 'working' && (p.tool === 'Bash' || WRITING_TOOLS.includes(p.tool ?? ''))
  if (surface.state === undefined) {
    let n = 0
    surface.every(FINE_MS, () => {
      n++
      if (!surface.isMotionReduced && (posing || n % 4 === 0)) surface.setState(n)
    })
  }
  const f = surface.state ?? 0 // ince vuruş
  const t = Math.floor(f / 4) // 500 ms'lik vuruş (göz kırpma, ayaklar)
  const { Box, Text } = surface.elements

  let face = EYES.open
  let legs = LEGS[0]
  const sleeping = p.mode === 'sleep' // gözler kapalı, kıpırtı yok
  if (sleeping) face = EYES.blink
  else if (p.mode === 'happy') face = EYES.happy
  else if (p.mode === 'sad') face = EYES.sad
  else if (p.busy) {
    face = t % 11 === 0 ? EYES.blink : EYES.open
    legs = LEGS[t % 2]
  } else {
    const f = IDLE_SEQ[t % IDLE_SEQ.length]
    face = f === -1 ? EYES.blink : f === 2 ? EYES.left : f === 3 ? EYES.right : EYES.open
    // boştayken ayaklar durur, sadece gözler oynar
  }

  const writing = p.mode === 'working' && p.tool !== undefined && WRITING_TOOLS.includes(p.tool)
  if (p.mode === 'working' && p.tool === 'Bash') {
    return (
      <Box flexDirection="column" alignItems="center" width={9}>
        <Text color="claude">{face}</Text>
        <Text color="claude">{TYPING_BODY[Math.floor(f / 2) % 2]}</Text>
        <Text dimColor>{KEYBOARD}</Text>
      </Box>
    )
  }

  if (writing) {
    const k = f % 2 // kalem 125 ms'de bir gidip gelir
    return (
      <Box flexDirection="column" alignItems="center" width={9}>
        <Text color="claude">{face}</Text>
        <Text color="claude">{WRITING_BODY}</Text>
        <Text>
          <Text dimColor>{PAPER[k]}</Text>{'/'}<Text dimColor>{AFTER[k]}</Text>{' '.repeat(9 - 1 - PAPER[k]!.length - AFTER[k]!.length)}
        </Text>
      </Box>
    )
  }

  return (
    <Box flexDirection="column" alignItems="center" width={9}>
      {sleeping ? (
        // kapalı göz: turuncu hücrenin altında, arka plan renginde ince bir çizgi
        <Text color="claude">
          {'▐'}<Text color="claude" inverse>{'▁'}</Text>{'███'}<Text color="claude" inverse>{'▁'}</Text>{'▌'}
        </Text>
      ) : (
        <Text color="claude">{face}</Text>
      )}
      <Text color="claude">{BODY}</Text>
      <Text color="claude">{legs}</Text>
    </Box>
  )
}

export default Sprite
