type Selectors = 'player' | 'wideModeButton' | 'wideModeButtonActivated' | 'barrageSendButton' | 'barrageInput' | 'barrageSendingArea' | 'adBlockTip' | 'avatar' | 'leftEntry' | 'downloadClientTrigger'

export const BiliSelectors: Record<Selectors, string> = {
  player: '#bilibili-player',
  wideModeButton: '.bpx-player-ctrl-wide',
  wideModeButtonActivated: 'bpx-state-entered',
  barrageInput: '.bpx-player-dm-input',
  barrageSendButton: '.bpx-player-dm-btn-send',
  barrageSendingArea: '.bpx-player-sending-area',
  adBlockTip: '.adblock-tips',
  avatar: '.header-entry-mini',
  leftEntry: '.left-entry',
  downloadClientTrigger: '.download-client-trigger',
}
