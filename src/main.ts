import './mods/auto_wide'
import './mods/fast_barrage'
import './mods/remove_adblock_tip'
import './mods/cinema_entry'
import { loadSettings } from './settings'
import { setupMenu } from './ui/menu'

const boot = async (): Promise<void> => {
  await loadSettings()
  setupMenu()
}

void boot()
