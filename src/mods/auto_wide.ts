import { BiliSelectors } from "../constants";
import { $, observe } from "../utils/dom";
import { isEnabled, isSettingsReady, onSettingsChanged } from "../settings";

// 每个 player 元素只处理一次：用户手动退出宽屏后，页面变动不应再把它点回去。
// 用 WeakSet 而不是全局布尔值，是为了在 SPA 换页、player 元素被替换时仍能重新进入宽屏。
const handledPlayers = new WeakSet<Element>()

const tryEnterWide = () => {
  if(!isSettingsReady() || !isEnabled('autoWide')) return

  const player = $(document, BiliSelectors.player)
  if(!player || handledPlayers.has(player)) return

  const wideModeButton = $(player, BiliSelectors.wideModeButton)
  if(!wideModeButton) return

  handledPlayers.add(player)
  if(!wideModeButton.className.includes(BiliSelectors.wideModeButtonActivated)) {
    wideModeButton.click()
  }
}

observe(document.body, tryEnterWide)
onSettingsChanged(tryEnterWide)
