import type { ClientModule } from 'claude-code'

// Runs on the surface's own clock: Clawd moves even while Claude is not answering.
type Props = { mode: string; busy: boolean; tool?: string }

const EYES = { open: '▐▛███▜▌', blink: '▐█████▌', left: '▐▜██▛█▌', right: '▐█▜██▛▌', happy: '▐▀███▀▌', sad: '▐▄███▄▌' }
const BODY = '▝▜█████▛▘'
const LEGS = ['▘▘ ▝▝', '▝▘ ▘▝']
// Edit/Write: right hand down, a pen moving back and forth on grey paper
const WRITING_BODY = '▝▜█████▛▖'
const PAPER = [' ▁▁▁▁▁▁', ' ▁▁▁▁▁'] // paper before the pen
const AFTER = ['', '▁'] // paper after the pen
const WRITING_TOOLS = ['Edit', 'Write']
const FINE_MS = 125
let posing = false
// A blink closes the eyes for the first 250 ms (2 fine ticks) of its 500 ms tick.
// `blinks` says which 500 ms ticks hold one, for the props drawn last.
const BLINK_FINE = 2
let blinks = (_t: number) => false
// Bash: a grey keyboard instead of legs, arms hitting the keys in turn
const TYPING_BODY = ['▗▜█████▛▘', '▝▜█████▛▖']
const KEYBOARD = '▀▀▀▀▀▀▀'
// Read: the eyes drop half a row, into the top of the body row, and sweep left to right
// like reading lines, over grey paper. Each eye keeps its size: a quadrant hole.
const READ_TOOLS = ['Read']
const READ_FACE = ' ▐█████▌ '
const READ_BODY = { left: '▝▜▟██▙█▛▘', center: '▝▜▙███▟▛▘', right: '▝▜█▟██▙▛▘' }
const READ_SEQ = ['left', 'center', 'right', 'right'] as const
const READ_PAPER = ' ▔▔▔▔▔▔▔ ' // right under the body, close to the eyes
// WebSearch/WebFetch: the eyes rise to the top half of the face row, the same size as
// usual, and look left and right (one look every 250 ms, a full turn in half a second)
const SEARCH_TOOLS = ['WebSearch', 'WebFetch']
const SEARCH_FACE = { left: ' ▐▟██▙█▌ ', right: ' ▐█▟██▙▌ ' }
const POSE_TOOLS = ['Bash', ...WRITING_TOOLS, ...READ_TOOLS, ...SEARCH_TOOLS]
// idle sequence: -1 blink, 2 look left, 3 look right, 0 normal
const IDLE_SEQ = [0, 0, 0, 0, 2, 2, 0, 0, -1, 0, 0, 3, 3, 0, 0, 0]

const Sprite: ClientModule<Props, number> = (p, surface) => {
  // The fine clock ticks every 125 ms. Usually it redraws only every 4th tick (500 ms);
  // during a tool pose it redraws on every tick so the animation fits in half a second.
  posing = p.mode === 'working' && POSE_TOOLS.includes(p.tool ?? '')
  if (surface.state === undefined) {
    let n = 0
    surface.every(FINE_MS, () => {
      n++
      // also redraw when a blink ends, so it lasts 250 ms rather than a whole 500 ms tick
      const blinkEnds = n % 4 === BLINK_FINE && blinks(Math.floor(n / 4))
      if (!surface.isMotionReduced && (posing || n % 4 === 0 || blinkEnds)) surface.setState(n)
    })
  }
  const f = surface.state ?? 0 // fine tick
  const t = Math.floor(f / 4) // 500 ms tick (blinking, legs)
  blinks = p.busy ? (x: number) => x % 11 === 0 : (x: number) => IDLE_SEQ[x % IDLE_SEQ.length] === -1
  const blinkOn = (x: number) => blinks(x) && f % 4 < BLINK_FINE
  const { Box, Text } = surface.elements

  let face = EYES.open
  let legs = LEGS[0]
  const sleeping = p.mode === 'sleep' // eyes closed, no fidgeting
  if (sleeping) face = EYES.blink
  else if (p.mode === 'happy') face = EYES.happy
  else if (p.mode === 'sad') face = EYES.sad
  else if (p.busy) {
    face = blinkOn(t) ? EYES.blink : EYES.open
    legs = LEGS[t % 2]
  } else {
    const step = IDLE_SEQ[t % IDLE_SEQ.length]
    face = step === -1 ? (blinkOn(t) ? EYES.blink : EYES.open) : step === 2 ? EYES.left : step === 3 ? EYES.right : EYES.open
    // idle: legs stay still, only the eyes move
  }

  const writing = p.mode === 'working' && p.tool !== undefined && WRITING_TOOLS.includes(p.tool)
  const tool = p.mode === 'working' ? p.tool ?? '' : ''

  if (READ_TOOLS.includes(tool)) {
    return (
      <Box flexDirection="column" width={9}>
        <Text color="claude">{READ_FACE}</Text>
        <Text color="claude">{READ_BODY[READ_SEQ[f % READ_SEQ.length]!]}</Text>
        <Text dimColor>{READ_PAPER}</Text>
      </Box>
    )
  }

  if (SEARCH_TOOLS.includes(tool)) {
    return (
      <Box flexDirection="column" width={9}>
        <Text color="claude">{SEARCH_FACE[Math.floor(f / 2) % 2 === 0 ? 'left' : 'right']}</Text>
        <Text color="claude">{BODY}</Text>
        <Text color="claude">{'  ' + LEGS[t % 2] + '  '}</Text>
      </Box>
    )
  }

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
    const k = f % 2 // the pen moves every 125 ms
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
        // closed eyes: a thin line in the background colour at the bottom of an orange cell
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
