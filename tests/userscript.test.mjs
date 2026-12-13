// 针对构建产物 dist/bili-awsl.user.js 的集成测试：
// 在 jsdom 中还原 B 站播放页的关键 DOM，验证元数据、按钮注入与宽屏行为。
// 依赖 `pnpm build` 先行产物，`pnpm test` 的 pretest 会自动构建。
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { JSDOM, VirtualConsole } from 'jsdom'

const root = fileURLToPath(new URL('..', import.meta.url))
const bundle = readFileSync(`${root}dist/bili-awsl.user.js`, 'utf8')
const pkg = JSON.parse(readFileSync(`${root}package.json`, 'utf8'))

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const createPage = ({ gmDelay = 0 } = {}) => {
  const virtualConsole = new VirtualConsole()
  virtualConsole.on('jsdomError', (error) => {
    // 自定义词保存后会调用 location.reload()，jsdom 不支持真实导航，忽略即可
    if (!/Not implemented: navigation/.test(error.message)) throw error
  })

  const dom = new JSDOM('<!doctype html><html lang="zh-CN"><body></body></html>', {
    runScripts: 'outside-only',
    url: 'https://www.bilibili.com/video/BV1xx411c7mD',
    virtualConsole,
  })
  const { window } = dom
  const { document } = window

  const player = document.createElement('div')
  player.id = 'bilibili-player'
  player.innerHTML = `
    <button class="bpx-player-ctrl-wide"></button>
    <div class="bpx-player-sending-area">
      <input class="bpx-player-dm-input" />
      <button class="bpx-player-dm-btn-send">发送</button>
    </div>`
  let wideClicks = 0
  player.querySelector('.bpx-player-ctrl-wide').addEventListener('click', () => wideClicks++)
  document.body.append(player)

  const store = { words: 'awsl;草' }
  window.GM = {
    getValue: (key, fallback) => new Promise((resolve) => {
      setTimeout(() => resolve(key in store ? store[key] : fallback), gmDelay)
    }),
    setValue: (key, value) => {
      store[key] = value
      return Promise.resolve()
    },
  }

  window.eval(bundle)

  const injectedRows = () => document.querySelectorAll('.bpx-player-sending-area > div')
  const customizeButtons = () => [...document.querySelectorAll('.bpx-player-sending-area button')]
    .filter((button) => button.textContent.includes('自定义'))
  const wordButtons = () => [...document.querySelectorAll('.bpx-player-sending-area button')]
    .map((button) => button.textContent.trim())

  return { window, document, store, injectedRows, customizeButtons, wordButtons, wideClicks: () => wideClicks }
}

test('userscript 元数据声明了两个 GM API 并跟随 package 版本', () => {
  const version = /@version\s+(\S+)/.exec(bundle)?.[1]
  assert.equal(version, pkg.version)
  assert.match(bundle, /@grant\s+GM\.getValue/)
  assert.match(bundle, /@grant\s+GM\.setValue/)
  assert.match(bundle, /@match\s+https:\/\/\*\.bilibili\.com\/\*/)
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
  page.document.body.append(page.document.createElement('b'))
  await delay(50)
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

test('自定义按钮通过 GM 读写短语并按分号拆分', async () => {
  const page = createPage()
  page.document.body.append(page.document.createElement('b'))
  await delay(80)

  assert.deepEqual(page.wordButtons().sort(), ['awsl', '发送', '草', '自定义/Customize'].sort())

  page.window.prompt = () => 'awsl;草;好耶'
  page.customizeButtons()[0].click()
  await delay(80)
  assert.equal(page.store.words, 'awsl;草;好耶')
})
