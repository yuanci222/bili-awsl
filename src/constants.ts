type Selectors = 'player' | 'playerContainer' | 'playerWrap' | 'controlRight' | 'dmRoot' | 'rightColumn' | 'wideModeButton' | 'wideModeButtonActivated' | 'barrageSendButton' | 'barrageInput' | 'barrageSendingArea' | 'adBlockTip' | 'avatar' | 'leftEntry' | 'downloadClientTrigger'

export const BiliSelectors: Record<Selectors, string> = {
  player: '#bilibili-player',
  playerContainer: '.bpx-player-container',
  playerWrap: '#playerWrap',
  controlRight: '.bpx-player-control-bottom-right',
  dmRoot: '.bpx-player-dm-root',
  rightColumn: '.video-pod-above-modules',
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
