import { BiliSelectors } from "../constants";
import { $, $$, $H, append, attrs, create, observe, on } from "../utils/dom";
import { isEnabled, isSettingsReady, onSettingsChanged, readWords, writeWords } from "../settings";
import { editWordsDialog } from "../ui/word_editor";

const ROW_CLASS = 'awsl-fast-barrage'
const OVERLAY_CLASS = 'awsl-fast-barrage-overlay'
const PANEL_OPEN_CLASS = 'awsl-fast-barrage-open'
const TRIGGER_CLASS = 'awsl-fast-barrage-trigger'
const FULLSCREEN_CLASS = 'awsl-fast-barrage-fullscreen'
const STYLE_ID = 'awsl-fast-barrage-style'

const ButtonStyle = {
  'height': '28px',
  'line-height': '28px',
  'border-radius': '9999px',
  'border': 'none',
  'font-size': '13px',
  'padding': '0 12px',
  'box-sizing': 'border-box',
  'transition': 'all .3s',
  'display': 'inline-flex',
  '-ms-flex-align': 'center',
  'align-items': 'center',
  'cursor': 'pointer',
  'color': '#ffffff',
}

// MutationObserver 的回调是异步的：await 读取词条期间页面可能继续变动，
// 没有这个标记的话同一块发送区会被并发注入多行按钮。
let injecting = false
let layoutTimer: number | undefined

// 全屏下快捷弹幕改为“按需展开”：默认不占布局，点右下角小按钮才弹出面板。
let panelOpen = false
let trigger: HTMLElement | null = null
let outsideHandler: ((event: Event) => void) | null = null
let pointerMoveHandler: ((event: Event) => void) | null = null
let closeTimer: number | undefined

const getPlayer = (): HTMLElement | null => $<HTMLElement>(document, BiliSelectors.player)
const getContainer = (): HTMLElement | null => $<HTMLElement>(document, BiliSelectors.playerContainer)
const getPlayerWrap = (): HTMLElement | null => $<HTMLElement>(document, BiliSelectors.playerWrap)
const getRow = (): HTMLElement | null => $<HTMLElement>(document, `.${ROW_CLASS}`)

// 宽屏时播放器横跨右栏，增高会把右栏顶部（弹幕列表面板）盖住；
// 把右栏这个模块按同样的高度下移，让它重新落在播放器下方。
// 普通模式下播放器不跨栏，不需要位移，因此 delta 传 0 即可还原。
const shiftRightColumn = (delta: number): void => {
  const above = $<HTMLElement>(document, BiliSelectors.rightColumn)
  if (!above) return

  if (delta > 0) {
    if (!('awslBaseMargin' in above.dataset)) {
      above.dataset.awslBaseMargin = above.style.marginTop
    }
    above.style.marginTop = `${delta}px`
    return
  }

  if ('awslBaseMargin' in above.dataset) {
    above.style.marginTop = above.dataset.awslBaseMargin ?? ''
    delete above.dataset.awslBaseMargin
  }
}

const ensureOverlayStyle = (): void => {
  if (document.getElementById(STYLE_ID)) return

  const style = document.createElement('style')
  style.id = STYLE_ID
  style.textContent = `
.awsl-fast-barrage-active .bpx-player-video-wrap {
  border-width: 0 !important;
}

.${TRIGGER_CLASS} {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 24px;
  height: 24px;
  margin: 0 8px 0 0;
  padding: 0;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: rgba(255, 255, 255, .9);
  box-sizing: border-box;
  cursor: pointer;
  transition: background .2s;
}

.${TRIGGER_CLASS}:hover {
  background: rgba(255, 255, 255, .12);
}

.${TRIGGER_CLASS} svg {
  display: block;
}

.${OVERLAY_CLASS} {
  display: none !important;
  position: absolute !important;
  left: 12px;
  right: 12px;
  bottom: 0;
  z-index: 72;
  box-sizing: border-box;
  background: transparent !important;
  padding: 8px 12px !important;
  border-radius: 8px;
  max-height: 40vh;
  overflow-y: auto;
  pointer-events: none;
}

.${OVERLAY_CLASS}.${PANEL_OPEN_CLASS} {
  display: flex !important;
  pointer-events: auto;
}

.${OVERLAY_CLASS} > * {
  pointer-events: auto;
}

/* 面板出现时占位：整条控件层上移，进度条跟着往上顶 */
.awsl-fast-barrage-panel-open .bpx-player-control-wrap {
  top: auto !important;
  bottom: var(--awsl-control-lift, 0px) !important;
}

`
  document.head.append(style)
}

const removeTrigger = (): void => {
  trigger?.remove()
  trigger = null
}

const clearCloseTimer = (): void => {
  if (closeTimer !== undefined) {
    window.clearTimeout(closeTimer)
    closeTimer = undefined
  }
}

// 面板、按钮以及两者之间的竖直过渡带都算“面板区域”，
// 这样鼠标从按钮移到面板时经过进度条不会误关。
const pointerInPanelZone = (event: MouseEvent): boolean => {
  const row = getRow()
  if (!row) return false

  const panel = row.getBoundingClientRect()
  const triggerRect = trigger?.getBoundingClientRect()
  const left = Math.min(panel.left, triggerRect?.left ?? panel.left)
  const right = Math.max(panel.right, triggerRect?.right ?? panel.right)
  const top = Math.min(panel.top, triggerRect?.top ?? panel.top)
  const bottom = Math.max(panel.bottom, triggerRect?.bottom ?? panel.bottom)

  return event.clientX >= left && event.clientX <= right && event.clientY >= top && event.clientY <= bottom
}

const closePanel = (): void => {
  panelOpen = false
  getRow()?.classList.remove(PANEL_OPEN_CLASS)
  clearCloseTimer()

  const container = getContainer()
  if (container) {
    if (container.classList.contains('awsl-fast-barrage-panel-open')) {
      container.classList.remove('awsl-fast-barrage-panel-open')
    }
    container.style.removeProperty('--awsl-control-lift')
  }

  if (outsideHandler) {
    document.removeEventListener('pointerdown', outsideHandler, true)
    outsideHandler = null
  }
  if (pointerMoveHandler) {
    document.removeEventListener('pointermove', pointerMoveHandler, true)
    pointerMoveHandler = null
  }
}

const openPanel = (): void => {
  const row = getRow()
  if (!row) return

  panelOpen = true
  row.classList.add(PANEL_OPEN_CLASS)

  outsideHandler = (event: Event) => {
    const target = event.target as Node | null
    if (!target) return
    if (row.contains(target)) return
    if (trigger?.contains(target)) return
    closePanel()
  }
  document.addEventListener('pointerdown', outsideHandler, true)

  pointerMoveHandler = (event: Event) => {
    if (pointerInPanelZone(event as MouseEvent)) {
      clearCloseTimer()
      return
    }
    if (closeTimer !== undefined) return
    closeTimer = window.setTimeout(() => {
      closeTimer = undefined
      closePanel()
    }, 350)
  }
  document.addEventListener('pointermove', pointerMoveHandler, true)

  scheduleLayout()
}

const togglePanel = (): void => {
  if (panelOpen) {
    closePanel()
    return
  }
  openPanel()
}

const ensureTrigger = (): void => {
  // 优先放在弹幕开关/设置图标左侧（1 号位），伪装成原生图标按钮
  const root = $<HTMLElement>(document, BiliSelectors.dmRoot)
    ?? $<HTMLElement>(document, BiliSelectors.controlRight)
  if (!root) return

  if (trigger && trigger.isConnected && trigger.parentElement === root) return

  trigger?.remove()
  trigger = create('button', [TRIGGER_CLASS], {
    attrs: { type: 'button', title: '快捷弹幕', 'aria-label': '快捷弹幕' },
  })
  trigger.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M13 2 3 14h7l-1 8 10-12h-7l1-8z"/></svg>'
  on(trigger, 'click', (event) => {
    event.stopPropagation()
    togglePanel()
  })
  root.insertBefore(trigger, root.firstChild)
}

// 面板出现时占据底部空间：控件层整体上移，进度条跟着往上顶。
const updatePanelLift = (container: HTMLElement): void => {
  const row = getRow()
  if (!row || !panelOpen) {
    if (container.classList.contains('awsl-fast-barrage-panel-open')) {
      container.classList.remove('awsl-fast-barrage-panel-open')
    }
    container.style.removeProperty('--awsl-control-lift')
    return
  }

  const height = Math.round(row.getBoundingClientRect().height)
  const lift = `${height + 8}px`
  if (container.style.getPropertyValue('--awsl-control-lift') !== lift) {
    container.style.setProperty('--awsl-control-lift', lift)
  }
  if (!container.classList.contains('awsl-fast-barrage-panel-open')) {
    container.classList.add('awsl-fast-barrage-panel-open')
  }
}

// 播放器高度要同步给它的容器：普通视频页是 #playerWrap，
// 电影/纪录片/剧集（bangumi）则是绝对定位的父级 + .plp-player。
// 只改 #bilibili-player 会溢出容器，盖住下面的点赞/投币/转发工具栏。
const getHeightTargets = (player: HTMLElement): HTMLElement[] => {
  const targets: HTMLElement[] = [player]
  const wrap = getPlayerWrap()
  if (wrap && !targets.includes(wrap)) targets.push(wrap)

  const parent = player.parentElement
  if (
    parent &&
    (parent.id === 'playerWrap' || (typeof parent.className === 'string' && /player/i.test(parent.className))) &&
    !targets.includes(parent)
  ) {
    targets.push(parent)
  }

  const plp = player.closest('.plp-player') as HTMLElement | null
  if (plp && !targets.includes(plp)) targets.push(plp)

  return targets
}

const clearPlayerHeights = (player: HTMLElement): void => {
  for (const el of getHeightTargets(player)) el.style.removeProperty('height')
}

const setPlayerHeights = (player: HTMLElement, height: number): void => {
  for (const el of getHeightTargets(player)) el.style.height = `${height}px`
}

// 播放器本身在清除高度后会按 4:3 老片源的固有比例扩张；布局基准应取
// B 站负责占位的外层容器（bangumi 的 .plp-player / 普通页的 #playerWrap）。
const getLayoutBaseHeight = (player: HTMLElement): number => {
  const anchor = getPlayerWrap()
    ?? player.closest('.plp-player') as HTMLElement | null
    ?? player.parentElement
    ?? player
  return Math.round(anchor.getBoundingClientRect().height)
}

// 普通/宽屏下按 B 站外层容器的基础高度加快捷行高度，避免播放器自身
// 按 4:3 片源比例扩张后把整个 bangumi 布局撑高。
// 全屏（full/web）保持 B 站原生控件与字幕关系，快捷弹幕改为按需弹出面板。
const applyLayout = (): void => {
  const player = getPlayer()
  if (!player) return

  const row = getRow()
  const container = getContainer()

  if (container) {
    container.classList.toggle('awsl-fast-barrage-active', !!row)
  }

  // 先撤掉上一轮设置的高度，再从外层占位容器读取未加快捷行时的基准高度。
  clearPlayerHeights(player)

  if (!row) {
    closePanel()
    removeTrigger()
    if (container) {
      // 只在类存在时移除：某些 DOM 实现里 remove 不存在的类也会触发 mutation，
      // 会被容器的 class observer 再次调度，形成无限循环。
      if (container.classList.contains(FULLSCREEN_CLASS)) {
        container.classList.remove(FULLSCREEN_CLASS)
      }
    }
    shiftRightColumn(0)
    return
  }

  const screen = container?.getAttribute('data-screen') ?? 'normal'
  const overlay = screen === 'full' || screen === 'web'
  row.classList.toggle(OVERLAY_CLASS, overlay)
  container?.classList.toggle(FULLSCREEN_CLASS, overlay)

  if (overlay) {
    shiftRightColumn(0)
    ensureTrigger()
    row.classList.toggle(PANEL_OPEN_CLASS, panelOpen)
    if (container) {
      updatePanelLift(container)
    }
    return
  }

  closePanel()
  removeTrigger()

  const base = getLayoutBaseHeight(player)
  const rowHeight = Math.round(row.getBoundingClientRect().height)
  if (rowHeight <= 0) return

  setPlayerHeights(player, base + rowHeight)

  // 仅对接近 16:9 的片源消除整数像素取整造成的细窄侧边；4:3 等片源
  // 保持播放器的 16:9 外框与 B 站原有的左右留黑边行为。
  let extra = 0
  const video = player.querySelector('video') as HTMLVideoElement | null
  if (video && video.videoWidth > 0 && video.videoHeight > 0 && video.videoWidth / video.videoHeight > 1.7) {
    const rect = video.getBoundingClientRect()
    const neededHeight = rect.width / (video.videoWidth / video.videoHeight)
    const delta = neededHeight - rect.height
    if (delta > 0.5) extra = Math.ceil(delta + 0.5)
  }

  if (extra > 0) {
    setPlayerHeights(player, base + rowHeight + extra)
  }

  shiftRightColumn(screen === 'wide' ? rowHeight + extra : 0)
}

const scheduleLayout = (): void => {
  if (layoutTimer !== undefined) return
  layoutTimer = window.setTimeout(() => {
    layoutTimer = undefined
    applyLayout()
  }, 0)
}

let rowObserver: ResizeObserver | null = null
let playerObserver: ResizeObserver | null = null
let observedPlayer: HTMLElement | null = null
let lastPlayerWidth = 0
let containerObserver: MutationObserver | null = null
let observedContainer: HTMLElement | null = null

const watchRow = (row: HTMLElement): void => {
  if (typeof ResizeObserver === 'undefined') return
  rowObserver?.disconnect()
  rowObserver = new ResizeObserver(() => scheduleLayout())
  rowObserver.observe(row)
}

const watchPlayer = (player: HTMLElement): void => {
  if (typeof ResizeObserver === 'undefined' || observedPlayer === player) return
  playerObserver?.disconnect()
  observedPlayer = player
  lastPlayerWidth = Math.round(player.getBoundingClientRect().width)
  playerObserver = new ResizeObserver(() => {
    const width = Math.round(player.getBoundingClientRect().width)
    if (width === lastPlayerWidth) return
    lastPlayerWidth = width
    scheduleLayout()
  })
  playerObserver.observe(player)
}

const watchContainer = (container: HTMLElement): void => {
  if (observedContainer === container) return
  containerObserver?.disconnect()
  observedContainer = container
  containerObserver = new MutationObserver(() => scheduleLayout())
  containerObserver.observe(container, { attributes: true, attributeFilter: ['class', 'data-screen'] })
}

const removeInjected = (): void => {
  closePanel()
  removeTrigger()

  rowObserver?.disconnect()
  rowObserver = null

  $$(document, `.${ROW_CLASS}`).forEach((row) => row.remove())
  $$(document, `${BiliSelectors.barrageSendingArea}[awsl="yes"]`).forEach((composer) => {
    attrs(composer as HTMLElement, { awsl: null })
  })

  scheduleLayout()
}

const sync = async (): Promise<void> => {
  if(!isSettingsReady() || !isEnabled('fastBarrage')) return
  if(injecting) return

  const player = getPlayer()
  if(!player) return

  const composer = $(document, `${BiliSelectors.barrageSendingArea}:not([awsl="yes"])`) as HTMLElement | null
  if(!composer) return

  injecting = true
  try {
    const words = (await readWords()).split(';').filter(t => !!t)

    const success = injectButtons(composer, words)
    if(success) {
      attrs(composer, {'awsl': 'yes'})
      ensureOverlayStyle()

      const container = getContainer()
      if (container) watchContainer(container)
      watchPlayer(player)

      const row = getRow()
      if (row) watchRow(row)
      scheduleLayout()
    }
  } catch (error) {
    console.error('[bili-awsl] failed to inject barrage buttons', error)
  } finally {
    injecting = false
  }
}

// 开关或词条变化后整行重建，保证按钮和当前设置一致
const rebuild = async (): Promise<void> => {
  removeInjected()
  await sync()
}

observe(document.body, () => {
  void sync()
  const screen = getContainer()?.getAttribute('data-screen')
  // B 站重渲染控件栏时可能把按钮删掉，补回来
  if ((screen === 'full' || screen === 'web') && !trigger?.isConnected) {
    scheduleLayout()
  }
})

onSettingsChanged(() => {
  if(!isSettingsReady() || !isEnabled('fastBarrage')) {
    removeInjected()
    return
  }
  void rebuild()
})

window.addEventListener('resize', scheduleLayout)

interface IComposeBar {
  textarea: HTMLInputElement;
  submit: HTMLElement;
}

const injectButtons = (container: HTMLElement, words: string[]): boolean => {
  const ctx = $H<IComposeBar>(container, {
    textarea: BiliSelectors.barrageInput,
    submit: BiliSelectors.barrageSendButton,
  });
  if(!ctx) {
    return false
  }

  const FastBarrageWords = append(container, () => create('div', [ROW_CLASS], {
    style: {
      'display': 'flex',
      'flex-wrap': 'wrap',
      'align-items': 'center',
      'gap': '12px',
      'padding': '12px',
      'background': '#ffffff',
    }
  }))

  append(FastBarrageWords, () => createConfigButton())

  for(const word of words) {
    const button = append(FastBarrageWords, () => createButton(word))
    on(button, 'click', () => {
      ctx.textarea.value = word + ctx.textarea.value;
      ctx.textarea.dispatchEvent(new Event('input'));
      setTimeout(() => {
        ctx.submit.click();
      }, 200);
      closePanel()
    })
  }

  return true
}

const createButton = (text: string): HTMLElement => {
  const button = create('button', [
    'bui-button-blue'
  ], {
    style: {
      ...ButtonStyle,
      'background': 'var(--bpx-fn-color,#00a1d6)',
    }
  });

  append(button, () => {
    const inner = create('span', ['woo-button-content'], { html: text })
    return inner;
  });

  return button;
}

const createConfigButton = () => {
  const button = create('button', [], {
    style: {
    ...ButtonStyle,
    'background': 'var(--brand_pink, #FF6699)',
  }})

  append(button, () => {
    const inner = create('span', ['woo-button-content'], { html: '自定义/Customize' })
    return inner;
  });

  on(button, 'click', async () => {
    const defaultValue = await readWords()
    const words = await editWordsDialog(defaultValue)
    if(words !== null) {
      // 保存后由 settings 广播触发重建，不需要刷新页面
      await writeWords(words)
    }
  })

  return button
}
