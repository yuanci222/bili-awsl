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
  <div id="bilibili-player">
    <button class="bpx-player-ctrl-wide"></button>
    <div class="bpx-player-sending-area">
      <input class="bpx-player-dm-input" />
      <button class="bpx-player-dm-btn-send">发送</button>
    </div>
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

  const injectedRows = () => document.querySelectorAll('.bpx-player-sending-area > div')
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

  page.window.prompt = () => 'aa;bb'
  await page.clickMenu('自定义弹幕短语…')

  assert.equal(page.injectedRows().length, 1)
  assert.ok(page.wordButtons().includes('aa'))
  assert.ok(page.wordButtons().includes('bb'))
  assert.ok(page.wordButtons().includes('自定义/Customize'))
})

test('页内自定义按钮同样即时生效', async () => {
  const page = createPage()
  await delay(120)

  page.window.prompt = () => 'x;y'
  page.customizeButtons()[0].click()
  await delay(80)

  assert.ok(page.wordButtons().includes('x'))
  assert.ok(page.wordButtons().includes('y'))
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
