import { expect, test } from 'claude-code/testing'

const BESIDE = {
  plugin: 'clawd', component: 'BesidePrompt',
  props: { maxColumns: 20, floatRows: 10, floatColumns: 60, isWorking: false, view: {} },
} as const

async function start($: any, on: any) {
  on('command.register', () => ({ value: { command: 'clawd' } }))
  on('session.start', (_: any, e: any) => ({ cwd: e.cwd }))
  on('clock.every', () => ({ value: undefined }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.close', () => ({ value: undefined }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
}

async function shows($: any) {
  const ui = await $.ui.mount({ ...BESIDE, surface: 'terminal' } as any)
  const found = await ui.find({ type: 'Client' } as any)
  await ui.unmount()
  return found !== undefined && found !== null
}

test('Clawd yazı kutusunun yanında durur', async ($, on) => {
  await start($, on)
  expect(await shows($)).toBe(true)
})

test('/clawd gizler, /clawd panel paneli açar ve yandakini saklar', async ($, on) => {
  await start($, on)
  await $.command.run({ command: 'clawd', args: '' } as any)
  expect(await shows($)).toBe(false)
  await $.command.run({ command: 'clawd', args: '' } as any)
  expect(await shows($)).toBe(true)
  await $.command.run({ command: 'clawd', args: 'panel' } as any)
  expect(await shows($)).toBe(false)
  await $.command.run({ command: 'clawd', args: 'panel' } as any)
  expect(await shows($)).toBe(true)
})
