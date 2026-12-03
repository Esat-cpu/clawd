import type { ClientModule } from 'claude-code'

// Ekranın kendi saatiyle çalışır: Claude cevap vermiyorken de kıpırdar.
type Props = { mode: string; busy: boolean }

const EYES = { open: '▐▛███▜▌', blink: '▐█████▌', left: '▐▜██▛█▌', right: '▐█▜██▛▌', happy: '▐▀███▀▌', sad: '▐▄███▄▌' }
const BODY = '▝▜█████▛▘'
const LEGS = ['▘▘ ▝▝', '▝▘ ▘▝']
// boşta dizisi: -1 göz kırpma, 2 sola bakış, 3 sağa bakış, 0 normal
const IDLE_SEQ = [0, 0, 0, 0, 2, 2, 0, 0, -1, 0, 0, 3, 3, 0, 0, 0]

const Sprite: ClientModule<Props, number> = (p, surface) => {
  if (surface.state === undefined) {
    let n = 0
    surface.every(500, () => {
      if (!surface.isMotionReduced) surface.setState(++n)
    })
  }
  const t = surface.state ?? 0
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
