import { GM, GM_addValueChangeListener } from '$'

export type ToggleKey = 'autoWide' | 'fastBarrage' | 'hideAdBlockTip' | 'cinemaEntry'

export type Toggles = Record<ToggleKey, boolean>

export const TOGGLE_KEYS: readonly ToggleKey[] = ['autoWide', 'fastBarrage', 'hideAdBlockTip', 'cinemaEntry']

export const TOGGLE_LABELS: Record<ToggleKey, string> = {
  autoWide: '自动宽屏',
  fastBarrage: '快捷弹幕',
  hideAdBlockTip: '隐藏广告拦截提示',
  cinemaEntry: '追剧入口',
}

export const DEFAULT_WORDS = 'awsl;草'

const TOGGLES_KEY = 'toggles'
const WORDS_KEY = 'words'

const DEFAULTS: Toggles = {
  autoWide: true,
  fastBarrage: true,
  hideAdBlockTip: true,
  cinemaEntry: true,
}

let toggles: Toggles = { ...DEFAULTS }
let ready = false

const listeners = new Set<() => void>()

const notify = (): void => {
  listeners.forEach((listener) => listener())
}

const normalize = (value: unknown): Toggles => {
  const stored = typeof value === 'object' && value !== null ? (value as Partial<Toggles>) : {}
  return {
    autoWide: stored.autoWide !== false,
    fastBarrage: stored.fastBarrage !== false,
    hideAdBlockTip: stored.hideAdBlockTip !== false,
    cinemaEntry: stored.cinemaEntry !== false,
  }
}

export const onSettingsChanged = (listener: () => void): void => {
  listeners.add(listener)
}

export const isSettingsReady = (): boolean => ready

export const isEnabled = (key: ToggleKey): boolean => toggles[key]

export const applyStoredToggles = (value: unknown): void => {
  toggles = normalize(value)
  notify()
}

export const loadSettings = async (): Promise<void> => {
  try {
    const stored = await GM.getValue<unknown>(TOGGLES_KEY, {})
    toggles = normalize(stored)
  } catch (error) {
    console.error('[bili-awsl] failed to load settings', error)
    toggles = { ...DEFAULTS }
  }
  ready = true
  notify()
}

export const setToggle = async (key: ToggleKey, enabled: boolean): Promise<void> => {
  toggles = { ...toggles, [key]: enabled }
  notify()
  try {
    await GM.setValue(TOGGLES_KEY, toggles)
  } catch (error) {
    console.error('[bili-awsl] failed to save settings', error)
  }
}

export const readWords = async (): Promise<string> => {
  try {
    const stored = await GM.getValue<unknown>(WORDS_KEY, DEFAULT_WORDS)
    return typeof stored === 'string' && stored.trim() !== '' ? stored : DEFAULT_WORDS
  } catch (error) {
    console.error('[bili-awsl] failed to read words', error)
    return DEFAULT_WORDS
  }
}

export const writeWords = async (value: string): Promise<void> => {
  try {
    await GM.setValue(WORDS_KEY, value)
  } catch (error) {
    console.error('[bili-awsl] failed to save words', error)
  }
  notify()
}

// 其他标签页改了设置时同步到当前页（Tampermonkey 以 remote=true 回调）
GM_addValueChangeListener(TOGGLES_KEY, (_name, _oldValue, newValue, remote) => {
  if (remote === false) return
  applyStoredToggles(newValue)
})
