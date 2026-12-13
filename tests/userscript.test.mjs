// 针对构建产物 dist/bili-awsl.user.js 的集成测试：
// 在 jsdom 中还原 B 站播放页与顶栏 DOM，并模拟 GM 菜单/存储/跨标签事件。
// 依赖 `pnpm build` 先行产物，`pnpm test` 会自动构建。
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { JSDOM, VirtualConsole } from 'jsdom'

const root = fileURLToPath(new URL('..', import.meta.url))
const bundle = readFileSync(`${root}dist/bili-awsl.user.js`, 'utf8')
const pkg = JSON.parse(readFileSync(`${root}package.json`, 'utf8'))

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const FIXTURE = `
  <div class="bpx-player-container" data-screen="normal"></div>
  <div id="bilibili-player">
    <button class="bpx-player-ctrl-wide"></button>
    <div class="bpx-player-sending-area">
      <div class="bpx-player-dm-root"></div>
      <input class="bpx-player-dm-input" />
      <button class="bpx-player-dm-btn-send">发送</button>
    </div>
  </div>
  <div class="bpx-player-control-bottom">
    <div class="bpx-player-control-bottom-right"></div>
  </div>
  <div class="bili-header">
    <ul class="left-entry">
      <li class="download-wrap"><a class="download-client-trigger" href="/download">下载客户端</a></li>
    </ul>
    <a class="header-entry-mini" href="https://space.bilibili.com/12345"></a>
  </div>`

const createPage = ({ gmDelay = 0, storedToggles } = {}) => {
  const virtualConsole = new VirtualConsole()
  virtualConsole.on('jsdomError', (error) => {
    // 旧实现保存词条后会 location.reload()，jsdom 不支持真实导航
    if (!/Not implemented: navigation/.test(error.message)) throw error
  })

  const dom = new JSDOM(`<!doctype html><html lang="zh-CN"><body>${FIXTURE}</body></html>`, {
    runScripts: 'outside-only',
    url: 'https://www.bilibili.com/video/BV1xx411c7mD',
    virtualConsole,
  })
  const { window } = dom
  const { document } = window

  let wideClicks = 0
  document.querySelector('.bpx-player-ctrl-wide').addEventListener('click', () => wideClicks++)

  const store = { words: 'awsl;草', toggles: storedToggles }
  const menuCommands = new Map()
  const menuIds = new Map()
  const changeListeners = []
  let menuSeq = 0

  window.GM = {
    getValue: (key, fallback) => new Promise((resolve) => {
      setTimeout(() => resolve(key in store && store[key] !== undefined ? store[key] : fallback), gmDelay)
    }),
    setValue: (key, value) => {
      store[key] = value
      return Promise.resolve()
    },
  }
  window.GM_registerMenuCommand = (caption, onClick) => {
    const id = `cmd-${++menuSeq}`
    menuCommands.set(caption, onClick)
    menuIds.set(id, caption)
    return id
  }
  window.GM_unregisterMenuCommand = (id) => {
    const caption = menuIds.get(id)
    if (!caption) return
    menuIds.delete(id)
    menuCommands.delete(caption)
  }
  window.GM_addValueChangeListener = (key, callback) => {
    changeListeners.push({ key, callback })
    return 'listener-1'
  }

  window.eval(bundle)

  const injectedRows = () => document.querySelectorAll('.bpx-player-sending-area > .awsl-fast-barrage')
  const customizeButtons = () => [...document.querySelectorAll('.bpx-player-sending-area button')]
    .filter((button) => button.textContent.includes('自定义'))
  const wordButtons = () => [...document.querySelectorAll('.bpx-player-sending-area button')]
    .map((button) => button.textContent.trim())
  const clickMenu = async (caption) => {
    const command = menuCommands.get(caption)
    assert.ok(command, `缺少菜单命令：${caption}`)
    command()
    await delay(60)
  }
  const submitWordEditor = async (value) => {
    await delay(30)
    const textarea = document.querySelector('.awsl-word-editor textarea')
    assert.ok(textarea, '自定义短语对话框应使用 textarea')
    textarea.value = value
    document.querySelector('.awsl-word-editor-confirm').click()
    await delay(60)
  }
  const remoteToggles = (toggles) => {
    const listener = changeListeners.find((item) => item.key === 'toggles')
    assert.ok(listener, '没有注册 toggles 的跨标签监听')
    listener.callback('toggles', undefined, toggles, true)
  }

  return {
    window,
    document,
    store,
    menuCommands,
    clickMenu,
    remoteToggles,
    injectedRows,
    customizeButtons,
    wordButtons,
    submitWordEditor,
    wideClicks: () => wideClicks,
  }
}

test('userscript 元数据声明了全部 GM API 并跟随 package 版本', () => {
  const version = /@version\s+(\S+)/.exec(bundle)?.[1]
  assert.equal(version, pkg.version)

  for (const grant of [
    'GM.getValue',
    'GM.setValue',
    'GM_registerMenuCommand',
    'GM_unregisterMenuCommand',
    'GM_addValueChangeListener',
  ]) {
    assert.match(bundle, new RegExp(`@grant\\s+${grant.replace('.', '\\.')}`), `缺少 grant：${grant}`)
  }
  assert.match(bundle, /@match\s+https:\/\/\*\.bilibili\.com\/\*/)
})

test('Tampermonkey 菜单暴露四个开关和自定义短语入口', async () => {
  const page = createPage()
  await delay(120)

  const captions = [...page.menuCommands.keys()]
  for (const label of ['自动宽屏', '快捷弹幕', '隐藏广告拦截提示', '追剧入口']) {
    assert.ok(captions.includes(`${label}：开`), `缺少 ${label} 开关：${captions.join(' / ')}`)
  }
  assert.ok(captions.includes('自定义弹幕短语…'))
})

test('MutationObserver 并发回调不会重复注入按钮', async () => {
  const page = createPage({ gmDelay: 60 })
  for (let i = 0; i < 6; i++) {
    const noise = page.document.createElement('div')
    page.document.body.append(noise)
    await delay(8)
  }
  await delay(250)

  assert.equal(page.injectedRows().length, 1)
  assert.equal(page.customizeButtons().length, 1)

  page.document.body.append(page.document.createElement('span'))
  await delay(50)
  assert.equal(page.injectedRows().length, 1, '注入完成后的页面变动不应再注入')
})

test('自动宽屏只点击一次，用户退出后不会被强行点回', async () => {
  const page = createPage()
  await delay(120)
  assert.equal(page.wideClicks(), 1)

  const button = page.document.querySelector('.bpx-player-ctrl-wide')
  button.className = 'bpx-player-ctrl-wide bpx-state-entered'
  await delay(20)
  button.className = 'bpx-player-ctrl-wide' // 用户手动退出宽屏

  for (let i = 0; i < 5; i++) {
    page.document.body.append(page.document.createElement('i'))
    await delay(10)
  }
  await delay(50)
  assert.equal(page.wideClicks(), 1)
})

test('关闭快捷弹幕会移除按钮，重新开启后恢复', async () => {
  const page = createPage()
  await delay(120)
  assert.equal(page.injectedRows().length, 1)

  await page.clickMenu('快捷弹幕：开')
  assert.equal(page.injectedRows().length, 0)
  assert.ok(page.menuCommands.has('快捷弹幕：关'))

  await page.clickMenu('快捷弹幕：关')
  assert.equal(page.injectedRows().length, 1)
  assert.ok(page.menuCommands.has('快捷弹幕：开'))
})

test('菜单修改短语会立即重建按钮且不刷新页面', async () => {
  const page = createPage()
  await delay(120)

  await page.clickMenu('自定义弹幕短语…')
  await page.submitWordEditor('aa;bb')

  assert.equal(page.injectedRows().length, 1)
  assert.ok(page.wordButtons().includes('aa'))
  assert.ok(page.wordButtons().includes('bb'))
  assert.ok(page.wordButtons().includes('自定义/Customize'))
})

test('页内自定义按钮同样即时生效', async () => {
  const page = createPage()
  await delay(120)

  page.customizeButtons()[0].click()
  await page.submitWordEditor('x;y')

  assert.ok(page.wordButtons().includes('x'))
  assert.ok(page.wordButtons().includes('y'))
})

test('自定义短语对话框提供多行输入并支持取消', async () => {
  const page = createPage()
  await delay(120)
  const before = page.store.words
  await page.clickMenu('自定义弹幕短语…')
  const textarea = page.document.querySelector('.awsl-word-editor textarea')
  assert.ok(textarea)
  assert.equal(textarea.value, before)
  page.document.querySelector('.awsl-word-editor-cancel').click()
  await delay(30)
  assert.equal(page.store.words, before)
  assert.equal(page.document.querySelector('.awsl-word-editor'), null)
})

test('关闭追剧入口会恢复下载按钮', async () => {
  const page = createPage()
  await delay(120)

  const downloadWrap = page.document.querySelector('.download-client-trigger').closest('li')
  const cinemaLink = () => page.document.querySelector('.left-entry a.default-entry')

  assert.equal(downloadWrap.style.display, 'none')
  assert.equal(cinemaLink()?.getAttribute('href'), 'https://space.bilibili.com/12345/cinema')

  await page.clickMenu('追剧入口：开')
  assert.equal(cinemaLink(), null)
  assert.equal(downloadWrap.style.display, '')

  await page.clickMenu('追剧入口：关')
  assert.equal(cinemaLink()?.getAttribute('href'), 'https://space.bilibili.com/12345/cinema')
  assert.equal(downloadWrap.style.display, 'none')
})

test('已保存的开关会被读取，自动宽屏关闭时不点击', async () => {
  const page = createPage({ storedToggles: { autoWide: false } })
  await delay(120)

  assert.equal(page.wideClicks(), 0)
  assert.equal(page.injectedRows().length, 1)
  assert.ok(page.menuCommands.has('自动宽屏：关'))
})

test('其他标签页修改设置会同步到当前页', async () => {
  const page = createPage()
  await delay(120)
  assert.equal(page.injectedRows().length, 1)

  page.remoteToggles({ autoWide: true, fastBarrage: false, hideAdBlockTip: true, cinemaEntry: true })
  await delay(100)

  assert.equal(page.injectedRows().length, 0)
  assert.ok(page.menuCommands.has('快捷弹幕：关'))
})

test('全屏下快捷弹幕改为按需展开，退出后恢复流内布局', async () => {
  const page = createPage()
  await delay(120)

  const doc = page.document
  const container = doc.querySelector('.bpx-player-container')
  const row = doc.querySelector('.awsl-fast-barrage')
  const style = doc.getElementById('awsl-fast-barrage-style')

  assert.ok(container)
  assert.ok(row)
  assert.ok(style, '没有注入浮层样式')
  assert.match(style.textContent, /awsl-fast-barrage-trigger/)
  assert.match(style.textContent, /border-width: 0/)
  assert.match(style.textContent, /pointer-events: none/)
  assert.ok(container.classList.contains('awsl-fast-barrage-active'))
  assert.ok(!row.classList.contains('awsl-fast-barrage-overlay'))

  container.setAttribute('data-screen', 'web')
  await delay(100)
  assert.ok(row.classList.contains('awsl-fast-barrage-overlay'))
  assert.ok(container.classList.contains('awsl-fast-barrage-fullscreen'))
  assert.ok(!row.classList.contains('awsl-fast-barrage-open'))

  const trigger = doc.querySelector('.awsl-fast-barrage-trigger')
  assert.ok(trigger, '没有创建触发按钮')
  assert.equal(trigger.parentElement.className, 'bpx-player-dm-root')

  trigger.click()
  await delay(80)
  assert.ok(row.classList.contains('awsl-fast-barrage-open'))
  assert.ok(container.classList.contains('awsl-fast-barrage-panel-open'))
  assert.equal(container.style.getPropertyValue('--awsl-control-lift'), '8px')

  // 点短语应发送并自动收起面板
  const wordButton = [...row.querySelectorAll('button')].find((button) => button.textContent.trim() === 'awsl')
  assert.ok(wordButton)
  wordButton.click()
  await delay(50)
  assert.ok(!row.classList.contains('awsl-fast-barrage-open'))
  assert.ok(!container.classList.contains('awsl-fast-barrage-panel-open'))
  assert.equal(container.style.getPropertyValue('--awsl-control-lift'), '')

  // 控件隐藏时面板保持打开（否则鼠标经过进度条会误关）
  trigger.click()
  await delay(50)
  assert.ok(row.classList.contains('awsl-fast-barrage-open'))
  container.classList.add('bpx-state-no-cursor')
  await delay(100)
  assert.ok(row.classList.contains('awsl-fast-barrage-open'))

  // 鼠标移出面板区域后自动关闭
  page.document.dispatchEvent(new page.window.MouseEvent('pointermove', { bubbles: true, clientX: 500, clientY: 500 }))
  await delay(450)
  assert.ok(!row.classList.contains('awsl-fast-barrage-open'))
  assert.ok(!container.classList.contains('awsl-fast-barrage-panel-open'))

  container.setAttribute('data-screen', 'wide')
  await delay(100)
  assert.ok(!row.classList.contains('awsl-fast-barrage-overlay'))
  assert.ok(!container.classList.contains('awsl-fast-barrage-fullscreen'))
})

test('宽屏按外层播放器基准加快捷行高度，右栏同步下移，普通模式还原', async () => {
  const page = createPage()
  await delay(120)

  const doc = page.document
  const container = doc.querySelector('.bpx-player-container')
  const player = doc.querySelector('#bilibili-player')
  const row = doc.querySelector('.awsl-fast-barrage')
  const wrap = doc.createElement('div')
  wrap.id = 'playerWrap'
  doc.body.append(wrap)
  const above = doc.createElement('div')
  above.className = 'video-pod-above-modules'
  doc.body.append(above)

  const size = (height, width = 1000) => ({ x: 0, y: 0, width, height, top: 0, left: 0, right: width, bottom: height })
  // #playerWrap 是 B 站布局占位容器，高度不随 4:3 视频元素膨胀。
  player.getBoundingClientRect = () => size(1033)
  wrap.getBoundingClientRect = () => size(800)
  row.getBoundingClientRect = () => size(52)

  container.setAttribute('data-screen', 'wide')
  page.window.dispatchEvent(new page.window.Event('resize'))
  await delay(80)
  assert.equal(player.style.height, '852px')
  assert.equal(wrap.style.height, '852px')
  assert.equal(above.style.marginTop, '52px')

  container.setAttribute('data-screen', 'normal')
  page.window.dispatchEvent(new page.window.Event('resize'))
  await delay(80)
  assert.equal(player.style.height, '852px')
  assert.equal(above.style.marginTop, '')
})
