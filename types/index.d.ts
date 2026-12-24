export type Mode = 'idle' | 'thinking' | 'working' | 'happy' | 'sad'
export type Mood = { mode: Mode; tool?: string; tools: number; until?: number }
export type Bubble = { text: string; until: number }

declare module 'claude-code' {
  interface PluginState {
    clawd: { mood: Shaped<Mood>; tick: Shaped<number>; bubble: Shaped<Bubble | null>; hidden: Shaped<boolean>; muted: Shaped<boolean>; panel: Shaped<boolean> }
  }
}
