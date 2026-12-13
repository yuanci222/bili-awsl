import { BiliSelectors } from "../constants";
import { $, observe } from "../utils/dom";
import { isEnabled, isSettingsReady, onSettingsChanged } from "../settings";

const removeTip = () => {
  if(!isSettingsReady() || !isEnabled('hideAdBlockTip')) return

  const adBlockTip = $(document, BiliSelectors.adBlockTip)
  if(adBlockTip) {
    adBlockTip.remove()
  }
}

observe(document.body, removeTip)
onSettingsChanged(removeTip)
