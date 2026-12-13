import { BiliSelectors } from "../constants";
import { append, attrs, create, observe } from "../utils/dom";
import { $ } from "../utils/dom";
import { isEnabled, isSettingsReady, onSettingsChanged } from "../settings";

// 下载按钮用隐藏而不是删除，这样关掉开关时可以原样恢复。
let hiddenDownload: HTMLElement | null = null
let injectedCinema: HTMLElement | null = null

const hideDownload = (leftEntry: HTMLElement): void => {
  const download = leftEntry.lastElementChild
  if(!download?.querySelector(BiliSelectors.downloadClientTrigger)) return

  hiddenDownload = download as HTMLElement
  hiddenDownload.style.setProperty('display', 'none')
}

const restoreDownload = (): void => {
  hiddenDownload?.style.removeProperty('display')
  hiddenDownload = null
}

const removeCinema = (): void => {
  injectedCinema?.remove()
  injectedCinema = null

  const leftEntry = $(document, `${BiliSelectors.leftEntry}[awsl="yes"]`)
  if(leftEntry) {
    attrs(leftEntry, { awsl: null })
  }
}

const enable = (): void => {
  const leftEntry = $(document, `${BiliSelectors.leftEntry}:not([awsl="yes"])`)
  if(!leftEntry) return

  hideDownload(leftEntry)

  const avatar = $(document, BiliSelectors.avatar)
  if(!avatar || avatar.tagName.toUpperCase() !== 'A') return

  const href = (avatar as HTMLLinkElement).href
  const id = href.split('/').pop()
  if(!id) return

  const cinemaButton = create('li', [
    'v-popover-wrap'
  ])
  append(cinemaButton, () => {
    const link = create('a', [
      'default-entry'
    ])
    attrs(link, {
      'href': `https://space.bilibili.com/${id}/cinema`,
      'target': '_blank'
    })
    const lang = document.documentElement.lang
    link.innerText = lang === 'zh-CN' ? '追剧' : 'Cinema'
    return link
  })

  leftEntry.appendChild(cinemaButton)
  injectedCinema = cinemaButton
  attrs(leftEntry, {'awsl': 'yes'})
}

const sync = () => {
  if(!isSettingsReady()) return

  if(isEnabled('cinemaEntry')) {
    enable()
    return
  }

  removeCinema()
  restoreDownload()
}

observe(document.body, sync)
onSettingsChanged(sync)
