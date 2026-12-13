import { GM_registerMenuCommand, GM_unregisterMenuCommand } from '$'
import {
  TOGGLE_KEYS,
  TOGGLE_LABELS,
  isEnabled,
  onSettingsChanged,
  readWords,
  setToggle,
  writeWords,
} from '../settings'
import type { ToggleKey } from '../settings'

const registered: string[] = []

const unregisterAll = (): void => {
  for (const id of registered.splice(0)) {
    GM_unregisterMenuCommand(id)
  }
}

const register = (caption: string, onClick: () => void): void => {
  const id = GM_registerMenuCommand(caption, onClick)
  // 新版 Tampermonkey 返回命令 ID 用于注销；旧实现返回空值，退化为按标题注销
  registered.push(id ?? caption)
}

const captionFor = (key: ToggleKey): string => {
  return `${TOGGLE_LABELS[key]}：${isEnabled(key) ? '开' : '关'}`
}

const editWords = async (): Promise<void> => {
  const current = await readWords()
  const words = window.prompt('输入多个短语，以 ; 分隔\nEnter multiple phrases, separated by ";"', current)
  if (!words || words.trim() === '') return
  await writeWords(words)
}

const renderMenu = (): void => {
  unregisterAll()
  for (const key of TOGGLE_KEYS) {
    register(captionFor(key), () => {
      void setToggle(key, !isEnabled(key))
    })
  }
  register('自定义弹幕短语…', () => {
    void editWords()
  })
}

export const setupMenu = (): void => {
  // 在菜单项自己的点击回调里立刻重建菜单会丢掉当前菜单，延后一拍再重新注册
  onSettingsChanged(() => {
    setTimeout(renderMenu, 0)
  })
  renderMenu()
}
